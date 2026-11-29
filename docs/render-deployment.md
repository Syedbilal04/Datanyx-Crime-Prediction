# Render deployment

The deployment uses one free Docker web service in the **Datanyx Crime Prediction**
Hobby workspace, in Singapore. The Docker image serves the built React frontend,
FastAPI API, research plots, model metrics and demo video from the same origin.
The live site is <https://datanyx-crime-prediction.onrender.com>. It was verified
on 29 November 2026 at `/api/health`, which returned `status: "ok"`, 4,895
incidents and 62,640 official-stat rows. Render's service-level health check also
uses `/api/health`.

## Build and runtime

`Dockerfile` builds the frontend with `npm ci` and `npm run build`, installs only
the Python packages required to serve and seed the application, and rebuilds
SQLite from the committed source datasets during the image build. It does not
copy the developer's database or environment files. Research/training scripts
remain in the repository; they are offline workflows, not web-service processes.

Startup runs `uvicorn deploy.server:create_app --factory` with one worker, binding
to `0.0.0.0` and Render's `PORT`. The deployment entry point preserves `/api` and
`/static` routes and serves the React page for every existing UI route. Only
`frontend/dist` is exposed as the frontend document root.

| Environment variable | Value / purpose |
|---|---|
| `APP_DB_URL` | `sqlite:////app/data/app.db`; the prebuilt database in the container |
| `PYTHONUNBUFFERED` | `1`; stream logs immediately |
| `PYTHONDONTWRITEBYTECODE` | `1`; avoid bytecode writes |
| `PORT` | Supplied by Render; local fallback is `10000` |

No LLM, Kaggle or other API credentials are required by the web application.
The frontend calls relative `/api` URLs, so it needs no backend URL environment
variable and no production cross-origin configuration. Do not add secrets to
frontend environment variables or the repository.

## External health checks

The chosen setup is free services only. GitHub Actions workflow
`.github/workflows/render-health.yml` on the public repository's default branch
sends `GET /api/health` every ten minutes, offset from the hour, and verifies the
JSON `status` is `ok` plus nonzero incident and official-stat counts. It also
supports a manual run. Render cron services are not provisioned.

GitHub can delay scheduled runs or disable inactive public-repository schedules;
this is best-effort monitoring, not a guarantee that Render never sleeps.
See [GitHub schedule behavior](https://docs.github.com/en/actions/reference/workflows-and-actions/events-that-trigger-workflows)
and [public-repository runner billing](https://docs.github.com/en/actions/concepts/billing-and-usage).

## Free-tier limits

Render's filesystem is ephemeral. On restart or redeploy the application returns
to its built database snapshot, so user-created watch zones are lost. Health
checks do not make storage persistent or prevent platform maintenance, quota
suspension or other restarts. See [Render free services](https://render.com/docs/free).

The existing ingestion scheduler and offline extraction/classification pipeline
are not automatically connected to the running website. Hosting the project does
not change that limitation. Deploying newer committed datasets rebuilds the snapshot.

## Verification

- `scripts/check.ps1`: frontend lint, build and attribution scan pass; Python has
  one existing failure in `test_centroid_fallback_rows_are_never_locality` for
  Kothapet. Ruff is absent in the development environment and is skipped by the script.
- `pytest tests/test_deployment.py -q`: production page routes, asset serving, API
  routing, private-file isolation and missing-build checks pass.
- Live verification: `GET /api/health` returned HTTP 200 and the expected data counts.
