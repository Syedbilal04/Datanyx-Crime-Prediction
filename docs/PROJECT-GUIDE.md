# Project guide: understand everything, from the problem to the last commit

This guide is for understanding: for presenting the demo, explaining it to a teammate, and answering judges. It tells the story, explains how each piece works, and teaches the concepts behind it.

**For any number or claim, `docs/PITCH.md` is the source of truth.** This guide quotes a few numbers to explain them. If they ever differ from PITCH.md, PITCH.md wins.

---

## Part 1. The problem in plain words
The problem sheet (1702, MJCET / IEEE SMC, UrbanTech) says some crimes **surge** instead of rising slowly. Telangana's organised crime went from 25 to 451 cases in three years, and Cyberabad narcotics rose 90.98%. A yearly police review only reports this after the fact, when the pattern has had years to grow.

The ask: **act as a data scientist working on language and location data.** Build a website that turns **news** into a **live safety map**. The system has to:
1. collect crime reports
2. pull out what happened, where and when
3. classify the incident type
4. remove duplicate stories about the same event
5. judge how reliable each report is (confirmed vs rumour)
6. place incidents on a map
7. compare the live picture with official figures over time
8. let users filter, follow zones and get alerts

It must stay **trustworthy and up to date, and never spread unverified claims**. The audiences are police leadership, municipal bodies and residents. It does **not** require training your own model; the result is what counts.

## Part 2. The system in one picture
```
 News sources ──► Collect ──► Extract (LLM + evidence check) ──► Classify ──► De-duplicate
 (outlet RSS,                                                                      │
  Google News,                                                                     ▼
  GDELT)          Official NCRB data ──► Compare      Map ◄── Geocode ◄── Reliability score
                                            │          │
                                            ▼          ▼
                                  Trends · Alerts · Watch zones · Model Lab (measured accuracy)
```
**Tech stack:** Python (FastAPI backend, SQLite database), React + Vite frontend, Leaflet maps with H3 hexagons. Codex and Gemini agents did the batch AI work. scikit-learn and XGBoost power the trained models.

**Folders:**
- `backend/ingestion`: collection
- `backend/nlp`: dedupe and reliability
- `backend/analytics`: geocoding, alerts, trends, comparison
- `backend/database`: models and the seed (which builds `data/app.db` from files)
- `backend/api`: routes
- `frontend/src`: the app
- `ml/`: models and evaluation
- `agents/news-extractor`: the extraction runbook and the Codex runner
- `scripts/`: data build and checks
- `data/`: raw, official, processed, annotated, reference
- `docs/`: plans, rules, ADRs (decision records)

## Part 3. Each stage, how it works, and why
### 3.1 Collect
Three source types: 5 outlet RSS feeds (The Hindu Hyderabad, TOI Hyderabad, New Indian Express Telangana, Telangana Today, Siasat), Google News search feeds (queries like "Hyderabad murder" or "ganja seized Telangana"), and GDELT (a global news index).
- A crime-term filter drops irrelevant articles.
- Google News redirect links are resolved to the real article, and the full text is fetched and cached.
- A **backfill** went back to Jan 2024 month by month, so we have history for trends and model training.

**Why:** without fresh, broad news there is no early warning. **Weak spot:** most items are stored under the Google News feed name rather than the outlet's name.

### 3.2 Extract: what, where, when
An LLM reads each article and fills a strict schema (`docs/extraction-schema.md`):
- whether it's a crime, and in Telangana
- category, a one-line summary, locality, district
- incident date, police action (arrested, FIR, seized…), rumour words
- **evidence quotes**

**The key trust rule:** every claimed field needs an `evidence` quote that appears **word for word** in the article. A script (`scripts/validate_extraction.py`) checks this, and a record that fails is rejected: retried once, then left out, never forced through. This is how we stop the AI from inventing details. "The AI proposes, code verifies."
- Articles go in batches of 25 (12 for long full-text ones). Up to 12 Codex agents ran in parallel (`agents/news-extractor/run_codex.ps1`).
- Accepted records are merged into `data/processed/extracted/incidents.jsonl`. Rejects go to `failed.jsonl`.

### 3.3 Classify
There are 12 categories aligned with the official NCRB ones: Violent, Sexual offences, Domestic & dowry, Property, Economic/fraud, Cyber, Narcotics, Public order, SC/ST, Negligence & traffic, Other, Unclassified. Aligning them makes news comparable with official counts.
- The LLM assigns the category during extraction.
- We also **trained our own live classifier** (`ml/train_live_classifier.py`): TF-IDF features plus logistic regression, trained on LLM labels from 2024–2025. It's cheap and instant, so it could screen new articles without paying for an LLM call. It's trained and measured but not yet wired into collection.

### 3.4 De-duplicate
Many outlets report the same event. Dedupe v1 (`backend/nlp/deduplication.py`, ADR 0008) groups articles whose titles are similar and whose place, date and category match into one **cluster**, which the app shows as one incident "reported by N outlets".
- **Known flaw:** linking is transitive (A matches B, B matches C, so all three merge), and broad places like "Hyderabad" count as a match. On the full corpus this glues unrelated cases into big clusters. PITCH.md limit 8 has the evidence. Cluster 2820 (the Secunderabad army weapons theft) is a clean example. The fix: require a specific locality and a tight date window, with no chaining.

### 3.5 Reliability: confirmed vs rumour
Reliability v1 (`backend/nlp/reliability.py`, ADR 0008) scores each incident from signals:
- police action reported (arrest, FIR, seizure)
- how many outlets reported it
- rumour words ("allegedly", "viral")
- the source, and whether it's in Telangana

The labels are **confirmed / likely / unverified**, and the badge shows its reasons. **Unverified reports are hidden by default.** That's the sheet's "avoid spreading unverified claims". It isn't yet measured against labels, and the outlet count is inflated where dedupe over-merges.

### 3.6 Geocode
The offline **gazetteer** (`data/reference/gazetteer.csv`) maps Telangana place names to coordinates, police units and districts. `backend/analytics/geocoding.py` tries locality first, then police unit, then district, and records the precision (`geo_precision`). Incidents placed only at district level appear as rings, not exact dots, so we never pretend to be more precise than we are.

### 3.7 Map, compare, alert (the app)
- **Live Map:** dots and rings, hotspot hexagons (H3), an official district layer, filters, and incident cards.
- **Trends:** news against official NCRB figures. The official data follows strict rules (`docs/data-rules.md`): never add a total to its own sub-totals, never add across overlapping NCRB tables, and missing years (2015, 2016, 2023) stay missing.
- **Alerts:** official year-on-year surges per police unit, and news-volume spikes (a district's last 7 days against its usual pace). Watch zones are district-level for now.
- **Model Lab:** the measured-accuracy table, and an older district-risk model shown honestly at chance level.
- **Methodology:** how each piece works.

### 3.8 Early warning
`ml/early_warning.py` predicts whether a district × crime group will **surge next month**: count above 1.5 × the trailing 3-month mean, and at least 3. It uses XGBoost and a Poisson GLM, compared with two simple rules (persistence, and a trailing-mean threshold). Train up to Jun 2025, validate Jul–Dec 2025, test all of 2026. **Result:** the simple trailing-mean rule wins. We report that and recommend using the rule for alerts, with the models kept as research. In the police-review check it caught Cyberabad and Warangal narcotics, and missed Adilabad and Nizamabad.

## Part 4. How we know how good it is (evaluation)
- **Test set:** 50 articles from 2026 (`ml/make_gold_sample.py`), never used in training, spread across the months.
- **Reference labels:** Gemini 4 Hydrogen (High) labelled them blind through the Antigravity CLI (`ml/label_gold_with_agy.py`).
  - Each agent ran in an empty sandboxed folder in read-only mode and got only the article text and `docs/gold-labelling-guide.md`, so it couldn't copy our pipeline's answers.
  - Two independent passes were run, and their agreement was measured with Cohen's κ.
  - Code checked every label. The audit log is `data/annotated/gold_gemini_audit.json`.
  - **These are model-made labels, not human ones.** Say so.
- **Baselines:** fixed in `docs/ml-core-plan.md` before any results, so they weren't picked to look weak:
  - the project's earlier keyword filter
  - a keyword → category map
  - "first district name in the headline"
  - "use the publish date"
  - persistence and trailing-mean rules for early warning
- **Scoring:** `ml/eval_extraction.py`, `ml/eval_location_date.py` and `ml/early_warning.py` write JSON to `ml/outputs/`. `ml/write_evaluation.py` turns that into `docs/evaluation.md`, so no number is typed by hand. The app reads the same JSON through `GET /api/models/claims`.
- **What came out** (details in PITCH.md section 5):
  - We **beat** the baselines on crime vs noise and on incident type.
  - We **lose** on district placement and incident date, for explainable reasons.
  - Re-extracting 1,034 articles with full text **did not raise any score**. District via geocoder even fell, because the more specific places don't match headline-based labels. We reported it rather than reverting.

## Part 5. The concepts, explained simply
| Concept | Plain meaning | Where it matters here |
|---|---|---|
| **LLM extraction** | Asking a language model to read text and fill structured fields | Turning articles into incidents |
| **Verbatim evidence** | The model must quote the exact source words; code checks the quote exists | Stops invented details; the core trust mechanism |
| **Baseline** | The simplest reasonable method, for comparison | Shows whether our method adds value |
| **Train / test split by time** | Learn on the past, test on the future, never mixed | Honest scores; trained on ≤2025, tested on 2026 |
| **Data leakage** | Test information sneaking into training, which inflates scores | Why test articles are excluded from training and why we never tuned on the test set |
| **Precision** | Of the items we flagged, how many were right | Crime filter, alerts |
| **Recall** | Of the true items, how many we found | Crime filter, alerts |
| **F1** | One number balancing precision and recall | Crime vs noise |
| **Accuracy vs macro-F1** | Accuracy counts every item equally; macro-F1 averages per category, so rare categories weigh as much as common ones | Category: we report both |
| **PR-AUC** | How well a model ranks the true surges above the rest, across all thresholds | Early warning |
| **Precision at top 10** | Of the 10 highest-risk alerts, how many were real surges | Early warning; the alerts a police team would act on |
| **Cohen's κ** | Agreement between two labellers, corrected for chance (1 = perfect, 0 = chance) | Gemini pass A vs pass B |
| **TF-IDF + logistic regression** | Turn text into word-importance features, then a simple linear classifier | Our live classifier |
| **XGBoost** | Gradient-boosted decision trees, strong on tabular data | Early warning, and the old risk model |
| **Poisson GLM** | A regression model for counts | Early warning |
| **Gazetteer / geocoding** | A place-name dictionary, and turning names into coordinates | Map placement |
| **H3 hexagons** | Uber's global hexagon grid for binning points into areas | Hotspot layer |
| **Clustering / transitive chaining** | Grouping similar items; chaining links A–C through B, which can over-merge | Dedupe and its flaw |
| **Agents** | AI workers that take a task, use tools and return output | Codex extraction fleet, Gemini labelling panel |
| **Sandboxing** | Running an agent where it can't see or change other files | Keeping the labelling blind |
| **ADR** | Architecture Decision Record: a short note on why a choice was made | `docs/adr/0001…0009` |

## Part 6. The story of how it was built (timeline, 28–29 Nov 2026)
1. **Foundations.** The repo, the team operating system (CLAUDE.md, plans, skills, rules), the app (6 pages), official NCRB data with the counting rules, a first risk model on yearly NCRB data (at chance, kept honestly), and news collection with a backfill.
2. **The lead session split into three.** A lead (planning and coordination), an app builder (frontend, backend, seeding the database, reliability in the UI) and an extraction worker (the schema, the validator, and the first 65 articles: 51 crimes). The lead added dedupe v1, reliability v1 and the ML core plan (`docs/ml-core-plan.md`).
3. **Scaling extraction.** The lead built the Codex runner, piloted it on 50 articles (2 errors found by hand, which led to two new prompt rules), and started the full corpus. The original account then hit its usage limit and the runner died at 52 of 200 batches.
4. **Recovery in a new session.** The runner was restarted, then sped up to 12 in parallel, with a re-check so several runners could share the queue. Batch 154 was retried after Codex refused to guess on input that had been cut off. All 200 batches finished: 4,891 records merged.
5. **The ML core.** The test sample and labelling guide, the live classifier, the evaluation scripts and the early-warning model (built with helper agents). Then the claims API and the Model Lab table, and the generated `docs/evaluation.md`.
6. **Blind labelling.** 10 Gemini agents in isolated sandboxes, two passes. Some failures were fixed: a CLI-output parsing bug in our script, and one agent that asked questions instead of answering. All 50 were labelled, with the agreement reported.
7. **Full-text re-extraction.** 1,034 articles across the whole corpus. No score went up. That was reported as is.
8. **Truth pass.** The database was rebuilt (3,723 crime incidents, 3,209 mapped). The map's 500-item cap was fixed. `docs/PITCH.md` became the protected source of truth. Corrections from the other sessions were verified and applied: the source counts, the 5 RSS feeds, and dedupe over-merging. A website redesign and a demo video were made in parallel sessions, taking their numbers from PITCH.md.

## Part 7. Demo flow (5 minutes)
See `docs/demo-script.md`:
1. Problem
2. Live Map (filters, an incident card with its evidence and reliability reasons)
3. Alerts
4. Trends against official figures
5. Model Lab (wins and losses against baselines)
6. Limits and next steps

Expected questions and answers are in PITCH.md section 13. The things never to claim are in PITCH.md section 14.

## Part 8. A prompt to study the project in another chat
Paste this into a new chat opened in this repo (Claude Code or any coding assistant with file access):

```text
You are my study partner for this repository: a hackathon project (problem 1702, MJCET / IEEE SMC) that turns
Telangana crime news into a live, evidence-checked safety map with alerts, official-data comparison and measured
accuracy. I need to understand it deeply enough to present it, demo it and answer any question about it, technical
or not.

How to work:
- Explore the repository yourself before explaining: code, data, docs, tests, scripts, notebooks, git history.
  Start wherever you judge best. Good anchors are CLAUDE.md, docs/PITCH.md (the protected source of truth for
  claims and numbers), docs/PROJECT-GUIDE.md, docs/evaluation.md and docs/adr/, but don't stop at the docs:
  check them against the actual code and outputs.
- Follow your curiosity across every direction that helps me understand: architecture, data flow, each pipeline
  stage, the models and their maths, evaluation design, data rules, the frontend, the agents used to build it,
  design decisions and their trade-offs, weaknesses, and what a strong next version would look like.
- Explain at whatever depth I ask, from a one-line intuition to the code and the equations. Use diagrams, examples
  from the real data, and analogies when they help.
- Ground every claim in a file, a line of code or a command output you actually looked at, and name it. If
  something is unclear or contradictory, say so and show me both sides. Never invent numbers, features or results.
  If PITCH.md and the code disagree, point it out.
- Separate clearly what is built and working, what is partial, and what is only an idea.
- When I'm ready, quiz me like a hackathon judge, including hard and skeptical questions, then tell me where my
  answers were weak and how to fix them.
- Don't edit files unless I ask. This is for understanding.

Begin by exploring and giving me a map of the project in your own words, then ask me where I want to go deeper.
```
