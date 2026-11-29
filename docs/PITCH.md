# Datanyx 1702 pitch: the single source of truth

> **Status: source of truth for the pitch, the demo, slides, the video and judge Q&A.** Last verified 2026-11-29 06:58 IST against commit `de3f83d` (branch `feature/app-dashboard`).
>
> **Editing rules (read before changing anything):**
> 1. Every number here was read from a file or command output on the date above. Change a number only after re-running the script that produces it (section 12), and update the "last verified" line.
> 2. Never round a losing result into a win, drop a row because it looks bad, or move an item from "roadmap" to "done" without the code existing and running.
> 3. Keep the three labels exact: **Done** (built, running, checked), **Partial** (built with a stated gap), **Roadmap** (not built; say "can be done").
> 4. No light or cosmetic rewording of claims or caveats. If a sentence is wrong, fix it with evidence and say what changed in the commit message.
> 5. When this file and another doc disagree, `docs/evaluation.md` (generated) wins for metrics. Fix this file to match it.

---

## 1. The pitch in one breath
Some crimes don't rise gradually; they surge. A yearly police review tells a city what already happened. **We turn Telangana crime news into a live, evidence-checked safety map**: every report is extracted, classified, de-duplicated, scored for reliability, placed on a map, compared with official NCRB figures, and watched for unusual spikes. **Every accuracy number we show is measured against a simple baseline on data the system never trained on, including the ones we lose.**

Problem 1702 (MJCET / IEEE SMC, UrbanTech). Users: police leadership and district units, municipal bodies and community safety groups, residents and local businesses.

## 2. What the judges see (the running app)
Run it with `.venv\Scripts\python -m backend.database.seed`, then `scripts/dev.ps1`, then open http://localhost:5173.

| Page | What it shows |
|---|---|
| Overview | KPIs, latest incidents, ingest indicator |
| Live Map | 3,209 placed crime incidents. Filters for district, category, period and reliability; unverified reports are hidden by default. Incident cards show a one-line summary, category, place, evidence quote, "reported by N outlets", and a reliability badge with its reasons. Hotspot grid and official district layer. |
| Alerts | 261 alerts: 254 official year-on-year surges and 7 news-volume spikes. Watch zones. |
| Trends | News against official NCRB figures over time, with the cited police-review numbers |
| Model Lab | Measured-accuracy table (our method vs baseline, n, test period), plus the older district-risk model with its honest verdict |
| Methodology | How each step works, with the ADRs |

## 3. The pipeline, stage by stage
| # | Stage | How | Status |
|---|---|---|---|
| 1 | **Collect** | Three source types: 5 outlet RSS feeds (The Hindu Hyderabad, Times of India Hyderabad, New Indian Express Telangana, Telangana Today, Siasat; `backend/ingestion/rss.py`), Google News search feeds, and GDELT. Crime-term filter, redirect resolution, full-text fetch (cached), backfill from Jan 2024 | **Done.** The scheduler appends to `raw_news.csv`, but new rows do not yet flow automatically to the map (Partial for "live") |
| 2 | **Extract** what, where, when | LLM extractor (Codex `gpt-6-luna`) to a strict schema (`docs/extraction-schema.md`). Every claimed field needs a **verbatim evidence quote**, checked by code (`scripts/validate_extraction.py`) | **Done** |
| 3 | **Classify** | 12 NCRB-aligned categories (LLM), plus our own **live classifier** (TF-IDF + logistic regression) for cheap screening | **Done.** The live classifier is trained and measured but not yet wired into ingestion |
| 4 | **De-duplicate** | Dedupe v1 on extracted fields: title similarity, place, date and category (ADR 0008) | **Partial.** Not measured on held-out data, and on the full corpus it **chains different events** in large clusters (see limit 8) |
| 5 | **Reliability** | Reliability v1: police action reported, outlet count, rumour words, source, in-Telangana check (ADR 0008). Labels: confirmed, likely, unverified | **Done**, not measured against labels |
| 6 | **Geocode** | Offline Telangana gazetteer: locality → police unit → district fallback, with `geo_precision` | **Done** |
| 7 | **Map, compare, alert** | React + Leaflet + H3, FastAPI + SQLite; official NCRB comparison; surge and news-spike alerts; watch zones | **Done.** Zone alerts are district-level only and have no notification channel |
| 8 | **Early warning** | Monthly district × crime-group surge model (XGBoost, Poisson GLM) with a backtest on 2026 | **Done** (research). Loses to the trailing-mean rule; see section 6 |

## 4. Data (as of the verified date)
| Item | Value | Source |
|---|---|---|
| Articles batched for extraction | 4,974 | `data/processed/extraction_input/` |
| Validated extraction records | 4,895 | `data/processed/extracted/incidents.jsonl` |
| Crime incidents in Telangana (in the app DB) | 3,723 | `data/app.db` after seed |
| Source field of those incidents | 30 distinct values: 14 Google News search-feed names (e.g. "Google News - Hyderabad murder", 3,667 incidents) and 16 named-outlet entries (Telangana Today, The Hindu, Deccan Chronicle, Siasat and others; "Siasat" and "siasat.com" are the same outlet). **Do not quote "30 publishers."** | `data/app.db`, `publisher` column |
| Placed on the map | 3,209 | `data/app.db` |
| Reliability split | 746 confirmed · 1,305 likely · 1,672 unverified | `data/app.db` |
| News period | 3 Jan 2024 → 28 Nov 2026 | `data/app.db` |
| Re-extracted with full article text | 1,034 articles; 1,001 accepted, 15 kept their headline-only record | batches 201–287 |
| Dates in crime incidents (extracted) | 414 exact day · 171 relative (resolved against publish date) · 15 month · 3,123 no date stated | `incidents.jsonl` |
| Official data | NCRB yearly per police unit, 2001–2024 (2015, 2016 and 2023 missing and kept missing) | `data/official/`, `docs/data-rules.md` |
| Police review (cited, not our computation) | Organised crime 25 → 451 in three years; narcotics +46.10%; Cyberabad narcotics +90.98%; Warangal +142.31% | problem sheet, `data/reference/official_reference.csv` |

**Dates:** every incident carries its **publish date**. The **incident date** is used when the article states it, with relative phrases ("on Tuesday") resolved against the publish date. We never invent a date.

## 5. Measured accuracy (from `docs/evaluation.md`)
**Test set:** 50 articles from 2026 (7 Jan → 27 Nov), never used in training. **Baselines** were fixed in `docs/ml-core-plan.md` before any result existed.

| Claim | Our method | Score | Baseline | Baseline score | n | Result |
|---|---|---|---|---|---|---|
| Separates real Telangana crime from noise | LLM extractor | F1 **0.96** | Project's earlier keyword filter | 0.82 | 50 | beats |
| | Live classifier (ours) | F1 **0.92** | Keyword filter | 0.82 | 50 | beats |
| Classifies incident type | LLM extractor | accuracy **0.81** · macro-F1 0.60 | Keyword → category map | 0.70 · 0.46 | 36 | beats |
| | Live classifier (ours) | accuracy **0.82** · macro-F1 0.60 | Keyword → category map | 0.70 · 0.46 | 40 | beats |
| Locates incidents (district) | LLM + geocoder | 0.62 (the LLM's own district field: 0.71) | First district name in the headline | 0.68 | 34 | below (see note) |
| Finds when it happened (exact day) | LLM incident date | 0.09 | Publish date | 0.18 | 11 | below (see note) |

**Reference labels:** the 50 articles were labelled blind by **Gemini 4 Hydrogen (High)**, a different model from our extractor. Each agent ran in an empty, sandboxed, read-only folder with only the article text and `docs/gold-labelling-guide.md`; it never saw our pipeline's output. Two independent passes agreed with Cohen κ = **1.00** on crime vs not, **0.93** on Telangana or not, and **0.98** on category. The audit is in `data/annotated/gold_gemini_audit.json`. **These are model-made reference labels, not human labels.**

**Notes on the two losses:**
- **District:** after re-extracting with full text, the LLM names more specific places (Gachibowli, Malkajgiri, Shamshabad), and the geocoder resolves them to their own districts. The reference labels were made mostly from headlines and say "Hyderabad". Before full text, this score was 0.73.
- **Date:** the LLM declined to guess on 10 of the 11 dated rows and got its one answer right. "Stated date, otherwise publish date" scores 3/11 against 2/11 for publish date alone. That is a quick check, not in `docs/evaluation.md`, and n=11 is anecdotal.

**Before and after full text:** no score went up. District via geocoder went from 0.73 to 0.62 and everything else stayed the same. This is reported in `docs/evaluation.md`.

## 6. Early warning ("know when a trend is starting")
Monthly surge per district (10 parent districts) × crime group (narcotics, cyber/fraud, violent/sexual, other). A surge is defined as next month's count above 1.5 × the trailing 3-month mean, and at least 3. Train ≤ Jun 2025, validate Jul–Dec 2025, test Jan–Nov 2026. A month with too few articles is never read as zero crime.

| Method (test 2026: 440 district-months, 60 surges) | PR-AUC | Precision in top 10 |
|---|---|---|
| **Trailing-mean rule (baseline)** | **0.33** | **0.4** |
| Persistence (baseline) | 0.26 | 0.2 |
| XGBoost | 0.25 | 0.3 |
| Poisson GLM | 0.21 | 0.3 |

**Police-review check (narcotics, 2026):** Cyberabad hit (first flagged Jan 2026), Warangal hit (Feb 2026), Adilabad miss, Nizamabad miss.

**How to say it:** "We tested trained models against simple rules on 2026 data they never saw. The trailing-mean rule won, so that is the rule our alerts should use, and the models stay as research. We use the simplest method that wins."

## 7. Trust by design (all Done)
- **Verbatim evidence rule:** every extracted claim must quote the article exactly, or the record is rejected (code check, not model self-report).
- **Unverified reports are hidden by default.** The reliability badge always shows its reasons.
- **Duplicates are merged**, and outlet count feeds reliability ("reported by 5 outlets").
- **Victim privacy:** the extraction rules forbid naming victims of sexual offences and minors (Indian law: BNS §72, formerly IPC §228A).
- **Official data rules:** never sum total heads with their sub-heads, never sum across NCRB datasets, missing years stay missing (`docs/data-rules.md`, `tests/test_data_rules.py`).
- **Numbers come from scripts:** `docs/evaluation.md` is generated, and losing results are shown.
- **Honest model page:** the older district-risk model (yearly NCRB, Random Forest and XGBoost) is shown at chance level with the verdict "not deployment-ready" (ADR 0006).

## 8. AI and agents: what is real vs roadmap
**Real (Done), so you can say it:**
- **A fleet of extraction agents:** up to 12 Codex agents in parallel extracted 4,974 articles (`agents/news-extractor/run_codex.ps1`). The runner re-checks each batch so several runners can share the queue. "Agents propose, code verifies": a validator rejects anything without a verbatim quote, and a rejected record is retried once, never forced through.
- **A blind multi-agent labelling panel:** Gemini agents in isolated sandboxes, two independent passes, agreement measured, full audit log (`ml/label_gold_with_agy.py`).
- **Own trained models:** a live classifier trained on 2,069 articles from 2024–2025 (50 test articles excluded), and the early-warning models.

**Roadmap (not built; say "can be done"):**
- An always-on monitoring agent: collect → extract → verify → geocode → alert, with a human approving before anything goes out.
- A verification agent that checks stories against official police press releases before moving them from unverified to confirmed.
- A weekly brief agent: a cited summary for police leadership, every sentence linked to its source incidents.
- An "ask the map" assistant that answers only from stored incidents, with citations, and refuses everything else.
- An MCP server over our API, so any AI assistant can query incidents and alerts.
- Telugu and Urdu extraction.
- Active learning: low-confidence items go to human reviewers.

## 9. Coverage of the problem sheet
| Sheet asks for | Status |
|---|---|
| Collect crime-related reports | Done (live collection to CSV; automatic flow to the map is Roadmap) |
| Identify what, where and when | Done for what and where; when is Partial (see section 5) |
| Classify the incident type | Done, measured |
| Remove duplicate stories | Done, not measured |
| Place each event on a map | Done |
| Judge reliability (confirmed vs rumour) | Done, not measured |
| Compare with official figures over time | Done |
| Filter by area, type and period | Done (plus reliability) |
| Follow important zones and receive alerts | Partial: district watch zones and in-app alerts; no drawn zones or notifications |
| Know when a trend is starting | Done as research; the trailing-mean rule wins |
| Where it is moving | Partial: hotspots by period; no explicit movement view |
| Which crime types are linked | Roadmap |

## 10. Limits we say out loud
1. The test labels are model-made (Gemini, two blind passes), not human, and the test set is small (n=50; 11 for dates).
2. District placement and dates lose to their baselines on this test set (reasons in section 5).
3. The early-warning models lose to the trailing-mean rule.
4. Dedupe and reliability have not been evaluated on held-out labelled data.
5. New articles do not yet flow to the map on their own, and the live classifier is not wired in.
6. News volume is not crime volume: coverage varies by outlet and month.
7. For most incidents the stored source is the Google News search feed, not the outlet. A merged incident's sources list can show a feed name while its reliability reasons name the outlets (e.g. Munsif News, The Siasat Daily).
8. **Dedupe v1 over-merges on the full corpus.** Linking is transitive, and city-level places ("Hyderabad", "Telangana") connect unrelated cases. Example: cluster 2431 (37 reports) mixes the POCSO-accused killing of six with a wage-dispute attempted murder, a wife-kills-husband case and a robbery near Kattedan. There are 26 clusters of 10 or more reports, holding 435 incidents (`data/app.db`, 06:58 IST). So "reported by N outlets" and the outlet-count reliability signal are inflated for large clusters. Small clusters and some large ones are clean: cluster 2820 (38 reports) is one event, the Secunderabad army weapons theft of 1 Sep 2026. A fix is to require a specific locality and a tight date window, with no transitive chaining. It is not built.
9. The test `tests/test_geocoding.py::test_centroid_fallback_rows_are_never_locality` fails (geocoding workstream, uncommitted changes).

## 11. Roadmap (in priority order)
1. Automatic live pipeline into the database, with a "new in the last hour" ticker and the live classifier wired in.
2. Zone alerts by area and crime type, drawn zones, and notifications (Telegram or email).
3. A human gold set (about 100 articles, 2 labellers, agreement reported); held-out evaluation of dedupe and reliability.
4. Claim lifecycle on each incident (unverified → confirmed on arrest or FIR → debunked on police denial), and evidence highlighting.
5. A mode for each audience (police command view and weekly brief, municipal ward view, resident view), and time-lapse playback.
6. Telugu and Urdu sources; analysis of crime types that rise together; a public hosted URL and open data export.

## 12. Where every number comes from (regenerate before quoting)
| Number | Command |
|---|---|
| Accuracy table, before and after | `.venv\Scripts\python -m ml.eval_extraction --gold data/annotated/gold_gemini.csv`, then `-m ml.eval_location_date --gold data/annotated/gold_gemini.csv`, then `-m ml.write_evaluation` (writes `docs/evaluation.md`) |
| Early warning | `.venv\Scripts\python ml/early_warning.py` (writes `ml/outputs/early_warning_metrics.json`) |
| Live classifier | `.venv\Scripts\python -m ml.train_live_classifier --gold data/annotated/gold_gemini.csv` |
| Reference labels and agreement | `.venv\Scripts\python -m ml.label_gold_with_agy` (audit in `data/annotated/gold_gemini_audit.json`) |
| App counts (incidents, reliability, alerts) | `.venv\Scripts\python -m backend.database.seed`, then query `data/app.db` |
| Extraction counts | `.venv\Scripts\python scripts/validate_extraction.py merge data/processed/extracted/batches/batch_*.jsonl` |

## 13. Questions judges will ask
- **"Did you build your own model?"** Yes: a live classifier and early-warning models we trained and tested on unseen 2026 data. The LLM extractor is prompted, not trained; the verification around it (schema, verbatim check, validator, measured accuracy) is ours.
- **"Who labelled the test set?"** Gemini, a different model from our extractor, blind and sandboxed, two independent passes, with κ reported. It is not human gold, and a human set is the next step.
- **"Why do some scores lose?"** We report them rather than hide them. District: the labels are headline-based. Dates: few articles state one, and n=11. Early warning: the simple rule wins, so the alerts should use it.
- **"How do you avoid spreading rumours?"** Verbatim evidence, reliability with reasons, unverified hidden by default, multi-outlet confirmation, and no social-media sources.
- **"Is it live?"** Collection runs on a scheduler and the map rebuilds from collected data on seed; automatic flow to the map is the first roadmap item.

## 14. Do not claim
- That the test labels are human.
- That full text improved any score.
- That the early-warning model beats the simple baselines.
- That dedupe or reliability accuracy has been measured, or any "reported by N outlets" figure for a large cluster (dedupe over-merges; limit 8). Use cluster 2820 as the clean multi-outlet example.
- That new articles appear on the map automatically.
- Any police-review figure as our own computation.
- Any roadmap item (section 8 or 11) as built.
