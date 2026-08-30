# Clinical RAG API only — not the Firebase/React portal.
# Build from repo root:
#   docker build -f services/clinical_assistant/Dockerfile -t phmds-rag .
FROM python:3.11-slim

WORKDIR /app

RUN apt-get update && apt-get install -y --no-install-recommends \
        libgomp1 \
        curl \
    && rm -rf /var/lib/apt/lists/*

COPY services/clinical_assistant/requirements.txt /tmp/requirements.txt
RUN pip install --no-cache-dir torch --index-url https://download.pytorch.org/whl/cpu \
    && pip install --no-cache-dir -r /tmp/requirements.txt

COPY services/clinical_assistant/server.py /app/server.py
COPY vectorstore /app/vectorstore

ENV HF_HOME=/app/.cache/huggingface \
    TRANSFORMERS_CACHE=/app/.cache/huggingface \
    DB_FAISS_PATH=/app/vectorstore/db_faiss \
    PORT=8000 \
    PYTHONUNBUFFERED=1

# Warm the MiniLM encoder so Cloud Run cold starts skip the download.
RUN python -c "from langchain_huggingface import HuggingFaceEmbeddings; HuggingFaceEmbeddings(model_name='sentence-transformers/all-MiniLM-L6-v2')"

EXPOSE 8000

CMD ["sh", "-c", "exec uvicorn server:app --host 0.0.0.0 --port ${PORT:-8000}"]
