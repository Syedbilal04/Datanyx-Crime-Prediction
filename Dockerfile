FROM node:24-bookworm-slim AS frontend
WORKDIR /build/frontend
COPY frontend/package.json frontend/package-lock.json ./
RUN npm ci
COPY frontend/ ./
RUN npm run build

FROM python:3.14-slim-bookworm
ENV PYTHONDONTWRITEBYTECODE=1 \
    PYTHONUNBUFFERED=1 \
    APP_DB_URL=sqlite:////app/data/app.db
WORKDIR /app
COPY deploy/requirements.txt /app/deploy/requirements.txt
RUN pip install --no-cache-dir -r deploy/requirements.txt
COPY backend/ ./backend/
COPY deploy/ ./deploy/
COPY data/ ./data/
COPY docs/ ./docs/
COPY reports/ ./reports/
COPY spatiotemporal_outputs/ ./spatiotemporal_outputs/
COPY crime_classification_outputs/ ./crime_classification_outputs/
COPY ml/outputs/ ./ml/outputs/
COPY --from=frontend /build/frontend/dist ./frontend/dist
# Seed during the build so free-service cold starts do not redo the extraction/dedup work.
RUN python -m backend.database.seed
EXPOSE 10000
CMD ["sh", "-c", "exec uvicorn deploy.server:create_app --factory --host 0.0.0.0 --port ${PORT:-10000} --workers 1"]
