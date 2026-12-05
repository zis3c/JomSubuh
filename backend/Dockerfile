FROM python:3.12-slim

WORKDIR /app
COPY backend/requirements.txt ./backend/requirements.txt
RUN pip install --no-cache-dir -r backend/requirements.txt

COPY backend ./backend

RUN useradd --create-home --uid 10001 app \
    && mkdir -p /app/backend/local_evidence \
    && chown -R app:app /app

ENV PYTHONPATH=/app/backend
EXPOSE 8000
USER app

CMD ["sh", "-c", "alembic -c backend/alembic.ini upgrade head && uvicorn app.main:app --host 0.0.0.0 --port 8000"]
