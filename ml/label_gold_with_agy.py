"""Label the gold sample with independent Gemini agents through the Antigravity CLI (agy), with checks.

Design (so the labellers cannot copy our pipeline's answers):
- Each agent runs in its own EMPTY folder outside the repo, with --sandbox and --mode plan (no edits), and receives
  only the article text plus the labelling guide in its prompt. It never sees the Codex extraction outputs.
- Two independent passes (A and B) label every article; pass A is the reference label, pass B measures agreement.
- Every answer is validated by code: each article exactly once, allowed values only, YYYY-MM-DD dates, and an
  evidence quote that appears verbatim in the article whenever is_crime = yes. A chunk that fails is re-asked once.
- Raw responses, conversation ids, turns, durations and validation results go to the audit file.

Usage: .venv\\Scripts\\python -m ml.label_gold_with_agy [--agents 5] [--model gemini-4-hydrogen-high]
Outputs: data/annotated/gold_gemini.csv, data/annotated/gold_gemini_audit.json
"""

from __future__ import annotations

import argparse
import csv
import json
import re
import subprocess
import time
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
GOLD_IN = ROOT / "data/annotated/gold_to_label.csv"
GOLD_OUT = ROOT / "data/annotated/gold_gemini.csv"
AUDIT_OUT = ROOT / "data/annotated/gold_gemini_audit.json"
GUIDE = ROOT / "docs/gold-labelling-guide.md"
AGY = Path.home() / ".gemini/bin/agy.exe"
WORK = Path.home() / "agy_gold"

CATEGORIES = [
    "Violent & bodily harm", "Sexual offences", "Domestic & dowry", "Property crime", "Economic, fraud & organised",
    "Cyber crime", "Narcotics & excise", "Public order & security", "Crimes against SC/ST", "Negligence & traffic",
    "Other / regulatory", "Unclassified",
]
FIELDS = ["is_crime", "in_telangana", "category", "locality", "district", "incident_date"]

PROMPT = """You are labelling news articles for a test set. Label each article independently, from its own text only.
You may open an article's URL if the title and summary are unclear. Do not use any other files or data.

LABELLING GUIDE
{guide}

ARTICLES (JSON lines)
{articles}

Return ONLY a JSON array, one object per article above, in the same order, with exactly these keys:
"article_id" (copy it), "is_crime" ("yes"|"no"), "in_telangana" ("yes"|"no"|""), "category" (one of the guide's
categories exactly, or "" when is_crime is "no"), "locality" (as written in the article, or ""), "district" (or ""),
"incident_date" ("YYYY-MM-DD" or ""), "evidence_quote" (when is_crime is "yes": a short span copied character for
character from the article's title, summary or full_text that shows the crime; otherwise ""), "reason" (at most 20 words).
No markdown fences, no commentary. Do not propose a plan or ask questions: decide edge cases yourself using the guide,
and answer now with the JSON array."""
PROMPT_NOTE = ("from the --retry-failed run at ~05:45 IST the prompt gained one line telling the agent to answer directly "
               "instead of proposing a plan or asking questions (plan mode made one agent ask questions); labels unchanged")


def norm(s: str) -> str:
    return re.sub(r"\s+", " ", (s or "")).strip().lower()


def load_articles() -> list[dict]:
    with open(GOLD_IN, encoding="utf-8-sig") as fh:
        return list(csv.DictReader(fh))


def extract_json_array(text: str):
    text = text.strip()
    text = re.sub(r"^```(?:json)?\s*|\s*```$", "", text)
    start, end = text.find("["), text.rfind("]")
    if start < 0 or end < 0:
        raise ValueError("no JSON array in response")
    return json.loads(text[start : end + 1])


def parse_cli_json(raw: str) -> dict:
    """The CLI prints one JSON object (possibly after log lines); take the last line that parses as an object."""
    for line in reversed(raw.strip().splitlines()):
        line = line.strip()
        if line.startswith("{"):
            try:
                return json.loads(line)
            except json.JSONDecodeError:
                continue
    dec = json.JSONDecoder()
    for i in [m.start() for m in re.finditer(r"\{", raw)]:
        try:
            obj, _ = dec.raw_decode(raw[i:])
            if isinstance(obj, dict) and "response" in obj:
                return obj
        except json.JSONDecodeError:
            continue
    raise ValueError("no CLI JSON object in stdout")


def validate(chunk: list[dict], answers) -> list[str]:
    errors: list[str] = []
    if not isinstance(answers, list):
        return ["response is not a list"]
    ids = [a.get("article_id") for a in answers if isinstance(a, dict)]
    want = [r["article_id"] for r in chunk]
    if sorted(ids) != sorted(want):
        errors.append(f"article ids differ: missing {sorted(set(want) - set(ids))}, extra {sorted(set(ids) - set(want))}")
    by_id = {r["article_id"]: r for r in chunk}
    for a in answers:
        if not isinstance(a, dict) or a.get("article_id") not in by_id:
            continue
        aid, art = a["article_id"], by_id[a["article_id"]]
        text = norm(" \n ".join([art["title"], art["summary"], art["full_text"]]))
        if a.get("is_crime") not in ("yes", "no"):
            errors.append(f"{aid}: is_crime={a.get('is_crime')!r}")
        if a.get("in_telangana") not in ("yes", "no", ""):
            errors.append(f"{aid}: in_telangana={a.get('in_telangana')!r}")
        if a.get("is_crime") == "yes":
            if a.get("category") not in CATEGORIES:
                errors.append(f"{aid}: category={a.get('category')!r}")
            q = norm(a.get("evidence_quote", ""))
            if not q or q not in text:
                errors.append(f"{aid}: evidence_quote not verbatim in article")
        d = a.get("incident_date", "")
        if d and not re.fullmatch(r"\d{4}-\d{2}-\d{2}", d):
            errors.append(f"{aid}: incident_date={d!r}")
    return errors


def run_agent(tag: str, chunk: list[dict], guide: str, model: str, timeout: int) -> dict:
    folder = WORK / tag
    folder.mkdir(parents=True, exist_ok=True)
    for old in folder.iterdir():  # keep the folder empty: the agent sees no files
        if old.is_file():
            old.unlink()
    arts = "\n".join(
        json.dumps({k: r[k] for k in ("article_id", "published_at", "title", "summary", "full_text", "url")}, ensure_ascii=False)
        for r in chunk
    )
    prompt = PROMPT.format(guide=guide, articles=arts)
    attempts = []
    for attempt in (1, 2):
        t0 = time.time()
        try:
            proc = subprocess.run(
                [str(AGY), "-p", prompt, "--model", model, "--output-format", "json", "--sandbox", "--mode", "plan"],
                stdin=subprocess.DEVNULL, capture_output=True, text=True, encoding="utf-8", cwd=folder, timeout=timeout,
            )
            raw, err = proc.stdout or "", proc.stderr or ""
            meta = parse_cli_json(raw)
            answers = extract_json_array(meta.get("response", ""))
            errors = validate(chunk, answers)
        except Exception as exc:  # timeout, bad JSON, CLI error: recorded, retried once
            meta, answers, errors = {}, None, [f"{type(exc).__name__}: {exc}"]
            meta["stdout_tail"] = (locals().get("raw") or "")[-1500:]
            meta["stderr_tail"] = (locals().get("err") or "")[-1500:]
        attempts.append({
            "stdout_tail": meta.get("stdout_tail"), "stderr_tail": meta.get("stderr_tail"),
            "attempt": attempt, "seconds": round(time.time() - t0, 1), "errors": errors,
            "conversation_id": meta.get("conversation_id"), "status": meta.get("status"),
            "num_turns": meta.get("num_turns"), "usage": meta.get("usage"), "raw_response": meta.get("response"),
        })
        if not errors:
            break
    return {"tag": tag, "article_ids": [r["article_id"] for r in chunk], "answers": answers if not errors else None,
            "attempts": attempts}


def kappa(a: list[str], b: list[str]) -> float | None:
    n = len(a)
    if not n:
        return None
    po = sum(x == y for x, y in zip(a, b)) / n
    labels = set(a) | set(b)
    pe = sum((a.count(lab) / n) * (b.count(lab) / n) for lab in labels)
    return None if pe == 1 else round((po - pe) / (1 - pe), 3)


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--agents", type=int, default=5, help="agents per pass")
    ap.add_argument("--model", default="gemini-4-hydrogen-high")
    ap.add_argument("--timeout", type=int, default=900)
    ap.add_argument("--retry-failed", action="store_true", help="re-run only agents that failed in the last audit")
    args = ap.parse_args()

    arts = load_articles()
    guide = GUIDE.read_text(encoding="utf-8")
    size = -(-len(arts) // args.agents)
    chunks = [arts[i : i + size] for i in range(0, len(arts), size)]
    jobs = [(f"pass{p}_agent{k + 1}", c) for p in ("A", "B") for k, c in enumerate(chunks)]
    started = datetime.now(timezone.utc).isoformat(timespec="seconds")
    kept: dict[str, dict] = {}
    if args.retry_failed and AUDIT_OUT.exists():
        prev = json.loads(AUDIT_OUT.read_text(encoding="utf-8"))
        started = prev.get("started_at", started)
        kept = {r["tag"]: r for r in prev["agents"] if r.get("answers")}
        jobs = [j for j in jobs if j[0] not in kept]
    print(f"launching {len(jobs)} agents with {args.model} (keeping {len(kept)} finished)")
    with ThreadPoolExecutor(max_workers=max(len(jobs), 1)) as pool:
        fresh = list(pool.map(lambda j: run_agent(j[0], j[1], guide, args.model, args.timeout), jobs))
    results = sorted(list(kept.values()) + fresh, key=lambda r: r["tag"])
    for r in results:
        print(f"{r['tag']}: {'ok' if r['answers'] else 'FAILED'} after {len(r['attempts'])} attempt(s), "
              f"turns={[a['num_turns'] for a in r['attempts']]}")

    passes: dict[str, dict[str, dict]] = {"A": {}, "B": {}}
    for r in results:
        for a in r["answers"] or []:
            passes[r["tag"][4]][a["article_id"]] = a

    both = [x["article_id"] for x in arts if x["article_id"] in passes["A"] and x["article_id"] in passes["B"]]
    agreement = {}
    for f in FIELDS:
        va = [norm(passes["A"][i].get(f, "")) for i in both]
        vb = [norm(passes["B"][i].get(f, "")) for i in both]
        agreement[f] = {"n": len(both), "agree": sum(x == y for x, y in zip(va, vb)),
                        "kappa": kappa(va, vb) if f in ("is_crime", "in_telangana", "category") else None}

    out_cols = list(arts[0].keys())
    with open(GOLD_OUT, "w", newline="", encoding="utf-8-sig") as fh:
        w = csv.DictWriter(fh, fieldnames=out_cols + ["evidence_quote", "pass_b_disagrees_on"])
        w.writeheader()
        for x in arts:
            row = dict(x)
            a = passes["A"].get(x["article_id"])
            if a:
                for f in FIELDS:
                    row[f] = a.get(f, "")
                row["labeller"] = f"{args.model} (pass A)"
                row["notes"] = a.get("reason", "")
                row["evidence_quote"] = a.get("evidence_quote", "")
                b = passes["B"].get(x["article_id"])
                row["pass_b_disagrees_on"] = ";".join(f for f in FIELDS if b and norm(a.get(f, "")) != norm(b.get(f, "")))
            else:
                row["evidence_quote"] = row["pass_b_disagrees_on"] = ""
            w.writerow(row)

    audit = {
        "model": args.model, "started_at": started,
        "finished_at": datetime.now(timezone.utc).isoformat(timespec="seconds"),
        "isolation": "each agent ran in an empty folder under ~/agy_gold with --sandbox --mode plan; prompt held only "
                     "the article text and docs/gold-labelling-guide.md; no pipeline outputs were provided",
        "prompt_note": PROMPT_NOTE,
        "labelled_pass_A": len(passes["A"]), "labelled_pass_B": len(passes["B"]), "n_articles": len(arts),
        "agreement_A_vs_B": agreement, "agents": results,
    }
    AUDIT_OUT.write_text(json.dumps(audit, indent=1, ensure_ascii=False), encoding="utf-8")
    print(f"pass A labelled {len(passes['A'])}/{len(arts)}, pass B {len(passes['B'])}/{len(arts)}")
    print("agreement A vs B:", json.dumps(agreement))
    print(f"wrote {GOLD_OUT.relative_to(ROOT)} and {AUDIT_OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
