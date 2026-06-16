# Contributing to PHMDS 2.0 (Master Architecture Lock)

> **⚠️ CRITICAL:** This repository operates under a strict Architecture Lock. Do NOT introduce features outside of `docs/architecture/PHMDS_MASTER_ARCHITECTURE.md`. Any PR attempting to introduce abandoned features (e.g., FHIR, Federated Learning, Sophgo TPU specific code) will be automatically rejected.

## Team Roles & Ownership

There is a strict zero-overlap ownership model.

| Member | Domain | Scope |
|---|---|---|
| **Haseeb** | System Architecture & Pipeline | `services/ocr/`, `services/webrtc/`, `infrastructure/` |
| **Saurabh**| Knowledge Systems | `services/clinical_assistant/` (RAG) |
| **Vijay** | Edge AI & IoT | `services/skin_inference/` (YOLO), `services/vitals/` (STS) |
| **Hameed** | UI / UX | `apps/doctor-dashboard/`, `apps/patient-dashboard/` |

---

## Branching Model

```text
main                    ← stable, architecture-locked state
  ├── feature/haseeb/*  ← Haseeb's infrastructure work
  ├── feature/saurabh/* ← Saurabh's RAG work
  ├── feature/vijay/*   ← Vijay's Edge AI work
  └── feature/hameed/*  ← Hameed's Dashboard work
```

**Rules:**
- Branch naming: `feature/<owner>/<feature-slug>`
- All PRs target `main`.
- **No cross-ownership commits.** You may not modify a file in a directory you do not own. If you need an API change, request it from the owner.
- Each PR requires at least 1 approval from the designated owner of the directory being modified.

---

## The 5-Week Execution Plan

*Refer to `docs/architecture/PHMDS_MASTER_ARCHITECTURE.md` for full implementation details.*

### Week 1: Foundation & Resuscitation
- **Haseeb:** Un-archive WebRTC and RAG. Establish exact Firestore schemas. Build WebRTC signaling utility module.
- **Vijay:** Set up local YOLO training/inference harness.
- **Saurabh:** Revive `rag_pipeline.py`, implement actual FAISS retrieval for clinical guidelines.
- **Hameed:** Scaffold `patient-dashboard` app. Build the multilingual dynamic intake form.

### Week 2: Core Capability Development
- **Haseeb:** Refine OCR pipeline accuracy. Build Doctor Matching algorithm in the Daemon.
- **Vijay:** Implement STS signal processing on IoT streams. Output to Firestore.
- **Saurabh:** Connect RAG pipeline to the `clinical_queries` Firestore queue.
- **Hameed:** Scaffold `doctor-dashboard`. Add `<video>` tags and integrate WebRTC signaling.

### Week 3: Subsystem Integration
- **Haseeb:** Wire the Doctor Matching queue to the WebRTC room creation.
- **Vijay:** Build `skin_inference` queue listener. Stream YOLO results to Firebase.
- **Saurabh:** Improve RAG context injection (feed patient history into prompt automatically).
- **Hameed:** Render YOLO bounding boxes and RAG text streams on the Doctor Dashboard.

### Week 4: End-to-End Stress Testing
- **All:** Debug race conditions, WebRTC ICE connection failures, LLM timeouts, and OCR fuzzy matching misses.
- **Haseeb:** Implement E2EE SFrame encryption on the WebRTC stream.

### Week 5: Evaluation & Defense Prep
- **Vijay:** Generate accuracy metrics for YOLO and STS.
- **Saurabh:** Generate qualitative accuracy metrics for RAG responses.
- **Hameed:** UI polish and UX flow smoothing.
- **Haseeb:** Final architecture documentation, code freeze, paper writing.

---

## PR Checklist

Before opening a PR:
- [ ] Code strictly belongs to your assigned module directory.
- [ ] Integration occurs ONLY through Firestore Queue JSON schemas (No direct API imports between services).
- [ ] No patient PII in logs (names/IDs must be hashed).
- [ ] No `print()` in production code (use standard Python `logging`).
