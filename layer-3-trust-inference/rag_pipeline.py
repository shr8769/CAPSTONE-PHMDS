"""
RAG Pipeline with Confidence Gating — AMTSA Novel Component
============================================================

Implements retrieval-confidence gating: if FAISS similarity score
falls below CONFIDENCE_THRESHOLD, route to Tavily live search instead
of returning a potentially hallucinated response.

Owner: Saurabh
Research context: AMTSA Section 3.3 — Adaptive Query Generation
Paper contribution: RAG hallucination log dataset + confidence gating metric
"""

from __future__ import annotations

import hashlib
import logging
import os
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

logger = logging.getLogger(__name__)

# ── Ablation flags ─────────────────────────────────────────────────────────────
RAG_CONFIDENCE_GATING_ENABLED = os.getenv("RAG_CONFIDENCE_GATING_ENABLED", "true").lower() == "true"
AQG_ENABLED = os.getenv("AQG_ENABLED", "true").lower() == "true"

# ── Thresholds ─────────────────────────────────────────────────────────────────
CONFIDENCE_THRESHOLD = float(os.getenv("RAG_CONFIDENCE_THRESHOLD", "0.65"))
HALLUCINATION_LOG_PATH = os.getenv("HALLUCINATION_LOG_PATH", "data/rag_query_log.jsonl")

# Medical safety: every response MUST include source attribution
DISCLAIMER = (
    "This is an AI-assisted screening suggestion, not a medical diagnosis. "
    "Always consult a qualified healthcare professional before making clinical decisions."
)


class RAGRoutingDecision(str, Enum):
    FAISS_HIT = "faiss_hit"          # score >= CONFIDENCE_THRESHOLD → use cached knowledge
    TAVILY_FALLBACK = "tavily_fallback"  # score < CONFIDENCE_THRESHOLD → live search
    AQG_TRIGGERED = "aqg_triggered"  # confidence too low even for live search → ask patient


@dataclass
class RAGQueryLog:
    """
    Research dataset row. Every query logged here forms the hallucination analysis dataset.
    Target: 100+ queries for paper (Section 5 — Experiments).

    This log MUST be committed to `data/rag_query_log.jsonl` for paper reproducibility.
    """
    query_hash: str                          # SHA-256 of query (no PII in logs)
    faiss_similarity_score: float
    routing_decision: RAGRoutingDecision
    response_chunk_id: Optional[str]         # FAISS chunk ID if routed to FAISS
    source_document: Optional[str]           # Medical text title + page
    doctor_validated: Optional[bool] = None  # Filled during annotation phase (Week 4)
    hallucination_flagged: Optional[bool] = None  # Filled during annotation phase
    timestamp: float = field(default_factory=time.time)

    def to_jsonl(self) -> str:
        import json
        return json.dumps({
            "query_hash": self.query_hash,
            "faiss_similarity_score": round(self.faiss_similarity_score, 4),
            "routing_decision": self.routing_decision.value,
            "response_chunk_id": self.response_chunk_id,
            "source_document": self.source_document,
            "doctor_validated": self.doctor_validated,
            "hallucination_flagged": self.hallucination_flagged,
            "timestamp": self.timestamp,
        })


@dataclass
class RAGResponse:
    """
    Typed response from the RAG pipeline.

    Medical safety requirement: `source_attribution` must NEVER be None in production.
    A response with no source attribution must not be shown to a patient or doctor.
    """
    answer: str
    source_attribution: str          # "Habif's Clinical Dermatology, Ch.3, p.47" or Tavily URL
    confidence_score: float          # FAISS similarity score or Tavily relevance score
    routing_decision: RAGRoutingDecision
    disclaimer: str = DISCLAIMER
    aqg_question: Optional[str] = None  # Set when AQG is triggered
    chunk_id: Optional[str] = None


def hash_query(query: str) -> str:
    """SHA-256 hash of a query string. Used in logs to avoid storing PII."""
    return hashlib.sha256(query.encode()).hexdigest()[:16]


def retrieve_from_faiss(query: str) -> tuple[str, float, str, str]:
    """
    Query the FAISS index and return the top result with its similarity score.

    Returns:
        (answer_text, similarity_score, chunk_id, source_document)

    TODO(saurabh): Implement with LlamaIndex FAISS retriever.
    See: https://docs.llamaindex.ai/en/stable/examples/vector_stores/FaissIndexDemo/
    """
    raise NotImplementedError(
        "Saurabh: Implement FAISS retrieval using LlamaIndex. "
        "Index is at data/faiss_index/. "
        "Return (answer_text, similarity_score, chunk_id, source_document)."
    )


def retrieve_from_tavily(query: str) -> tuple[str, float, str]:
    """
    Live web search via Tavily API as fallback for low-confidence FAISS queries.

    Returns:
        (answer_text, relevance_score, source_url)

    TODO(saurabh): Implement Tavily client.
    Tavily is preferred over general web search because it returns
    structured medical search results with source attribution.
    """
    raise NotImplementedError(
        "Saurabh: Implement Tavily fallback. "
        "API key in TAVILY_API_KEY env var. "
        "Use tavily-python: `from tavily import TavilyClient`"
    )


def generate_aqg_question(query: str, failed_score: float) -> str:
    """
    Generate an Adaptive Query Generation (AQG) clarification question
    when both FAISS and Tavily confidence are too low.

    The question must be patient-readable (Flesch-Kincaid Grade 6 or lower).
    It is shown to the patient to gather more specific clinical information.

    Args:
        query: The original query that triggered AQG.
        failed_score: The final confidence score that fell below threshold.

    Returns:
        A patient-readable clarification question.

    TODO(saurabh): Implement with a lightweight LLM call.
    Example output: "Can you describe where exactly you feel the pain?
                     Is it constant or does it come and go?"
    """
    raise NotImplementedError(
        "Saurabh: Implement AQG question generation. "
        "Use GPT-4o with a system prompt that constrains Flesch-Kincaid grade to ≤6. "
        "Log the generated question alongside query_hash in the RAG log."
    )


def log_rag_query(log_entry: RAGQueryLog) -> None:
    """
    Append a RAGQueryLog entry to the JSONL research dataset.

    This log is the primary dataset for the hallucination analysis paper section.
    Target: 100+ entries for statistical significance (Week 4).
    """
    import json
    try:
        with open(HALLUCINATION_LOG_PATH, "a") as f:
            f.write(log_entry.to_jsonl() + "\n")
    except OSError as e:
        logger.error("Failed to write RAG query log: %s", e)


async def query_rag_pipeline(query: str) -> RAGResponse:
    """
    Main entry point for the RAG pipeline with confidence gating.

    Pipeline logic:
    1. Query FAISS index.
    2. If similarity_score >= CONFIDENCE_THRESHOLD → return FAISS result.
    3. If similarity_score < CONFIDENCE_THRESHOLD → try Tavily live search.
    4. If Tavily score also < CONFIDENCE_THRESHOLD → trigger AQG, return question.
    5. Log every query to the research dataset regardless of routing.

    Args:
        query: Clinical question from doctor or patient dashboard.

    Returns:
        RAGResponse with mandatory source_attribution. Never returns a response
        without source attribution — this is a medical safety invariant.

    Raises:
        RuntimeError: If both FAISS and Tavily fail and AQG is also disabled
                      (this should only happen in ablation study configs).
    """
    query_hash = hash_query(query)
    log_entry = RAGQueryLog(
        query_hash=query_hash,
        faiss_similarity_score=0.0,
        routing_decision=RAGRoutingDecision.FAISS_HIT,
        response_chunk_id=None,
        source_document=None,
    )

    try:
        faiss_answer, faiss_score, chunk_id, source_doc = retrieve_from_faiss(query)
        log_entry.faiss_similarity_score = faiss_score

        if not RAG_CONFIDENCE_GATING_ENABLED or faiss_score >= CONFIDENCE_THRESHOLD:
            log_entry.routing_decision = RAGRoutingDecision.FAISS_HIT
            log_entry.response_chunk_id = chunk_id
            log_entry.source_document = source_doc
            log_rag_query(log_entry)

            return RAGResponse(
                answer=faiss_answer,
                source_attribution=f"{source_doc} [chunk: {chunk_id}]",
                confidence_score=faiss_score,
                routing_decision=RAGRoutingDecision.FAISS_HIT,
                chunk_id=chunk_id,
            )

        # FAISS score below threshold → try Tavily
        logger.info(
            "FAISS confidence below threshold (%.3f < %.3f), routing to Tavily. query_hash=%s",
            faiss_score, CONFIDENCE_THRESHOLD, query_hash,
        )

        tavily_answer, tavily_score, tavily_url = retrieve_from_tavily(query)

        if tavily_score >= CONFIDENCE_THRESHOLD:
            log_entry.routing_decision = RAGRoutingDecision.TAVILY_FALLBACK
            log_entry.source_document = tavily_url
            log_rag_query(log_entry)

            return RAGResponse(
                answer=tavily_answer,
                source_attribution=tavily_url,
                confidence_score=tavily_score,
                routing_decision=RAGRoutingDecision.TAVILY_FALLBACK,
            )

        # Both below threshold → AQG
        log_entry.routing_decision = RAGRoutingDecision.AQG_TRIGGERED
        log_rag_query(log_entry)

        if not AQG_ENABLED:
            raise RuntimeError(
                "Both FAISS and Tavily below confidence threshold, and AQG is disabled. "
                "Enable AQG_ENABLED=true or lower RAG_CONFIDENCE_THRESHOLD."
            )

        aqg_question = generate_aqg_question(query, tavily_score)
        return RAGResponse(
            answer="I need more information to answer safely.",
            source_attribution="AQG — no source available at this confidence level",
            confidence_score=tavily_score,
            routing_decision=RAGRoutingDecision.AQG_TRIGGERED,
            aqg_question=aqg_question,
        )

    except NotImplementedError:
        raise
    except Exception as e:
        logger.error("RAG pipeline error for query_hash=%s: %s", query_hash, e)
        raise
