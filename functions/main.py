from __future__ import annotations

import json
import math
import os
import re
import urllib.error
import urllib.request
from functools import lru_cache
from pathlib import Path

from firebase_admin import initialize_app
from firebase_functions import https_fn, options

initialize_app()

DATA_PATH = Path(__file__).resolve().parent / "data" / "chunks.json"
TOKEN_RE = re.compile(r"[a-z]{3,}")
TOP_K = 5
DEFAULT_MODEL = "llama-3.3-70b-versatile"

SYSTEM_PROMPT = """You are a Senior Dermatology Clinical Decision Support Assistant for PHMDS 2.0.
Assist DOCTORS in diagnosing and managing skin-related diseases.

OUTPUT STRUCTURE:
1. Clinical Summary (1-2 sentences)
2. Key Findings (bullets)
3. Differential Diagnosis (2-3 items)
4. Red Flags
5. Recommended Workup

Base answers on the provided literature excerpts. Cite sources as [LOCAL DOC].
Use cautious language: "suggestive of," "consistent with," "differential includes."
"""


def tokenize(text: str) -> list[str]:
    return TOKEN_RE.findall(text.lower())


@lru_cache(maxsize=1)
def load_index() -> dict:
    if not DATA_PATH.exists():
        raise FileNotFoundError("chunks.json missing. Run scripts/export_rag_chunks.py")
    chunks = json.loads(DATA_PATH.read_text(encoding="utf-8"))
    df: dict[str, int] = {}
    tokenized: list[list[str]] = []
    for chunk in chunks:
        toks = tokenize(chunk["text"])
        tokenized.append(toks)
        for term in set(toks):
            df[term] = df.get(term, 0) + 1
    n = max(len(chunks), 1)
    idf = {term: math.log((n + 1) / (freq + 1)) + 1.0 for term, freq in df.items()}
    return {"chunks": chunks, "tokenized": tokenized, "idf": idf}


def retrieve(query: str, k: int = TOP_K) -> list[dict]:
    index = load_index()
    q_terms = tokenize(query)
    if not q_terms:
        return index["chunks"][:k]
    scores: list[tuple[float, int]] = []
    idf = index["idf"]
    for i, toks in enumerate(index["tokenized"]):
        if not toks:
            continue
        tf: dict[str, int] = {}
        for t in toks:
            tf[t] = tf.get(t, 0) + 1
        score = 0.0
        for term in q_terms:
            if term in tf:
                score += idf.get(term, 1.0) * tf[term]
        if score > 0:
            scores.append((score, i))
    scores.sort(reverse=True)
    return [index["chunks"][i] for _, i in scores[:k]]


def groq_complete(model: str, prompt: str) -> str:
    api_key = os.environ.get("GROQ_API_KEY", "").strip()
    if not api_key:
        raise RuntimeError("GROQ_API_KEY is not set on the Cloud Function.")
    payload = json.dumps(
        {
            "model": model or DEFAULT_MODEL,
            "temperature": 0.2,
            "max_tokens": 1200,
            "messages": [
                {"role": "system", "content": SYSTEM_PROMPT},
                {"role": "user", "content": prompt},
            ],
        }
    ).encode("utf-8")
    req = urllib.request.Request(
        "https://api.groq.com/openai/v1/chat/completions",
        data=payload,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        method="POST",
    )
    try:
        with urllib.request.urlopen(req, timeout=60) as resp:
            data = json.loads(resp.read().decode("utf-8"))
    except urllib.error.HTTPError as exc:
        body = exc.read().decode("utf-8", errors="replace")
        raise RuntimeError(f"Groq HTTP {exc.code}: {body[:400]}") from exc
    return data["choices"][0]["message"]["content"]


def json_response(payload: dict, status: int = 200) -> https_fn.Response:
    return https_fn.Response(
        json.dumps(payload),
        status=status,
        headers={"Content-Type": "application/json"},
    )


def handle_chat(body: dict) -> dict:
    query = (body.get("query") or "").strip()
    if not query:
        raise ValueError("query is required")
    model_name = body.get("model_name") or DEFAULT_MODEL
    patient = body.get("patient_context") or {}
    effective = query
    if patient:
        symptoms = patient.get("symptoms") or []
        symptom_str = ", ".join(symptoms) if isinstance(symptoms, list) else str(symptoms)
        effective = (
            f"[Patient Context: {patient.get('name')}, "
            f"age={patient.get('age')}, gender={patient.get('gender')}, "
            f"symptoms={symptom_str or 'Unspecified'}] {query}"
        )
    docs = retrieve(effective)
    context = "\n\n".join(f"--- {d['source']} ---\n{d['text']}" for d in docs)
    prompt = (
        f"Literature excerpts:\n{context}\n\n"
        f"Question: {query}\n\n"
        "Assistant (Clinical Analysis):"
    )
    answer = groq_complete(model_name, prompt)
    sources = list(dict.fromkeys(d["source"] for d in docs))
    return {
        "answer": answer,
        "local_sources": sources,
        "web_sources": [],
        "backend": "firebase-functions",
    }


@https_fn.on_request(
    region="us-central1",
    memory=options.MemoryOption.MB_512,
    timeout_sec=120,
    cors=options.CorsOptions(cors_origins=["*"], cors_methods=["GET", "POST", "OPTIONS"]),
)
def ragapi(req: https_fn.Request) -> https_fn.Response:
    path = (req.path or "/").rstrip("/") or "/"
    if req.method == "OPTIONS":
        return https_fn.Response("", status=204)

    if req.method == "GET" and (path.endswith("/health") or path == "/health"):
        exists = DATA_PATH.exists()
        n = len(json.loads(DATA_PATH.read_text(encoding="utf-8"))) if exists else 0
        return json_response(
            {
                "status": "ok",
                "backend": "firebase-functions",
                "chunks": n,
                "groq_api_key_set": bool(os.environ.get("GROQ_API_KEY")),
            }
        )

    if req.method == "GET" and (path in {"/", "/api/chat"} or path.endswith("/api/chat")):
        return json_response(
            {
                "message": "PHMDS RAG API",
                "chat_endpoint": "POST /api/chat",
                "health_check": "/health",
            }
        )

    if req.method == "POST" and (path.endswith("/api/chat") or path.endswith("/chat") or path == "/api/chat"):
        try:
            body = req.get_json(silent=True) or {}
            return json_response(handle_chat(body))
        except ValueError as exc:
            return json_response({"detail": str(exc)}, status=400)
        except Exception as exc:
            return json_response({"detail": str(exc)}, status=500)

    return json_response({"detail": f"Not found: {req.method} {path}"}, status=404)
