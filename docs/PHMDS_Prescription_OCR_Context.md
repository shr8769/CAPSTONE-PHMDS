# PHMDS Prescription OCR Context Document
**Generated:** 2026-08-23 | **Branch:** 50percent_review | **For:** Advisory/debugging handoff

---

## 1. System Overview

The PHMDS Prescription OCR subsystem digitizes handwritten paper prescriptions submitted during a tele-dermatology consultation. A doctor accepts a patient from a triage queue, uploads a JPG/PNG image of a handwritten script via the browser UI, and the image is sent directly to a cloud vision LLM (currently Groq `llama-3.2-90b-vision-preview`). The LLM returns a structured JSON array of medicines with dose, frequency, and duration. Results are displayed in the React frontend within 2–5 seconds. A parallel, heavier Python-based multi-engine pipeline (`services/ocr/`) also exists but is NOT currently invoked by the frontend — it is wired to a Firestore job queue worker that was abandoned due to latency problems. The subsystem sits in the **application services layer** between the React frontend (`src/components/Doctorportal.tsx`) and two backend paths: (1) the now-active direct browser→Groq path, and (2) the dormant Python worker path.

**Active entry point:** `src/utils/geminiOcr.ts` → `extractMedicinesFromImage(file: File)`  
**Dormant entry point:** `services/ocr/worker.py` → `start_worker()` → `process_job()` → `services/ocr/robust_prescription_parser.py` → `RobustPrescriptionParser.parse()`

---

## 2. Tech Stack (verified from installed packages and code)

### Active Browser Path
| Component | Value |
|-----------|-------|
| API | Groq Cloud REST API (`https://api.groq.com/openai/v1/chat/completions`) |
| Model | `llama-3.2-90b-vision-preview` (hardcoded string in `src/utils/geminiOcr.ts:10`) |
| Input encoding | File → FileReader → base64 data URL (inline `image_url` content part) |
| Auth | `VITE_GROQ_API_KEY` env var (exposed to browser via Vite) |
| Framework | React + Vite 7.3.2, TypeScript |

### Dormant Python Worker Path (installed, not called by frontend)
| Package | Installed Version | Role |
|---------|------------------|------|
| `paddleocr` | 3.7.0 | Primary OCR engine |
| `easyocr` | 1.7.2 | Secondary/cross-validation OCR engine |
| `rapidfuzz` | 3.14.5 | Fuzzy drug name matching |
| `opencv-python` | 4.9.0.80 | Image preprocessing, blur/brightness QA |
| `google-generativeai` | 0.8.6 | Gemini SDK (imported but current code uses it with `gemini-1.5-flash` — **see §6**) |
| `groq` | 1.1.2 | Groq Python SDK (used by `LLMExtractor` in fallback path) |
| `firebase-admin` | UNVERIFIED: not in pip list output but imported | Firestore write-back |

### Reference Data
| File | Format | Entries | Source |
|------|--------|---------|--------|
| `services/ocr/data/medicine_db.json` | JSON array | **50 entries** | Custom; Jan Aushadhi-inspired |
| `services/ocr/data/lasa_pairs.json` | JSON array | **6 pairs** | Manually curated |
| `services/ocr/data/dosage_patterns.json` | JSON object | 9 frequency keys, 3 duration regexes, 5 timings | Custom |

**medicine_db.json entry schema:**
```json
{
  "name": "Augmentin",
  "generic": "Amoxicillin + Clavulanic Acid",
  "class": "Antibiotic",
  "common_strengths": ["375mg", "625mg", "1000mg"],
  "max_daily_dose_mg": 2000,
  "aliases": ["Augment", "Augnentin", "Augmantin"]
}
```

### Firebase / Storage
- **Project:** `cap-final-work` (Firebase project ID)
- **Auth:** Service account key at `cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json` (repo root, checked in — security risk)
- **Storage bucket:** `cap-final-work.firebasestorage.app`
- **Firestore collections used by OCR:**
  - `ocr_jobs/{jobId}` — job queue documents
  - `patients/{patientId}/prescriptions/{prescriptionId}` — permanent medical record
  - `ocr_corrections` — human correction feedback (for promotion loop)
  - `consultations/{consultationId}` — consultation records

---

## 3. Pipeline Stages — As Actually Implemented

### 3A. Active Frontend Path (currently used)
```
User selects file
  → FileReader (base64 data URL)         [browser, instant]
  → Groq REST API POST                    [src/utils/geminiOcr.ts:extractMedicinesFromImage()]
  → JSON parse + normalize                [same file, lines ~85–105]
  → setExtractedMedicines() state update  [src/components/Doctorportal.tsx]
  → UI renders medicine cards             [Doctorportal.tsx:~930–965]
```
**Sequential. No fallback logic. No confidence scoring. No validation.**

#### Input
- `File` object (image/jpeg, image/png)
- No size/quality check before sending

#### Output (after normalization, line ~95–105 of `geminiOcr.ts`)
```typescript
interface ExtractedMedicine {
  name: string;     // m.name || m.medicine_name || "Unknown"
  dose: string;     // m.dose || m.dosage || m.strength || "N/A"
  freq: string;     // m.freq || m.frequency || "N/A"
  duration: string; // m.duration || "N/A"
}
```

#### Error handling
- HTTP non-200 → throws `Error("Groq API error ${status}: ...")`
- Empty response → throws `Error("Empty response from Groq Vision")`
- JSON parse failure → uncaught `JSON.parse` exception → caught by `handleOcrFileUpload` → `setOcrStatus("failed")`
- UI displays error message via `ocrError` state, with "Try Again" button resetting to `"idle"`

---

### 3B. Dormant Python Worker Path (NOT called by frontend)

All stages below exist in code but are **not reachable from the current UI**.

#### Stage 0 — Image Quality Gate
- **File:** `services/ocr/agents/image_quality_gate.py`
- **Class:** `ImageQualityGate.evaluate(image_path: str) → dict`
- **Checks:**
  - Blur: Laplacian variance < `50.0` → blurry
  - Brightness: mean pixel < `40` (too dark) or > `240` (overexposed)
  - Resolution: height < 300px or width < 200px
- **Status logic:** `"bad"` if ≥2 issues, `"acceptable"` if 1 issue, `"good"` if 0
- **Output:** `{status, issues[], retry_required, recapture_instruction, quality_score}`
- **Note:** `robust_prescription_parser.py` does NOT call this stage — it was bypassed when Gemini was substituted. It is only called by the old pipeline entry point (which no longer exists).

#### Stage 1 — Multi-Engine OCR (PaddleOCR + EasyOCR ensemble)
- **File:** `services/ocr/agents/ocr_stage.py`
- **Class:** `OCRStage.run(image_path: str) → dict`
- **Architecture:** PARALLEL (not fallback). Both engines run on every crop. Outputs are aligned by Y-coordinate proximity (threshold: 30px) and agreement-scored via `fuzz.WRatio`.
- **Crop strategy:** Image split into 3 overlapping horizontal bands:
  - Band 0: rows 0–40%
  - Band 1: rows 30–80%
  - Band 2: rows 70–100%
  - Overlap is intentional; deduplication via IoU > `0.4` + fuzzy string match > `80`
- **Output:** `{raw_text: str, lines: [{primary_text, secondary_text, primary_confidence, secondary_confidence, agreement_score, bbox}], ocr_confidence: float}`
- **ocr_confidence:** Mean of `agreement_score` across all aligned lines

#### Stage 2 — Medical Cleanup (Fuzzy Drug Matching)
- **File:** `services/ocr/agents/cleanup_stage.py`
- **Class:** `MedicalCleanupStage.cleanup(raw_text, ocr_confidence) → dict`
- **Thresholds:**
  - `fuzz.WRatio > 80` → confirmed match, replace token with canonical name
  - `fuzz.WRatio 50–80` → low-confidence, preserve raw token in `unmatched_meds`
  - `< 50` → not a medicine, pass through unchanged
- **LASA check:** `check_lasa(matched_med)` checks if canonical name is in `lasa_pairs` set → sets `lasa_flag = True`
- **Output:** `{cleaned_text, matched_meds[], unmatched_meds[], candidate_meds[], cleanup_confidence, lasa_flag}`
- **cleanup_confidence:** `0.95` if any matched meds, else `0.80` (hardcoded)

#### Stage 3 — Grammar Parser (Deterministic)
- **File:** `services/ocr/agents/parser_stage.py`
- **Class:** `PrescriptionGrammarParser.parse(cleanup_result) → dict`
- **Operates only on `matched_meds`** — `unmatched_meds` are discarded at this stage
- Splits text into per-medicine segments by text position, then applies regex extractors for strength, frequency, duration, timing
- **parser_confidence:** `0.95` if medicines found AND ≥1 field extracted, else `0.50`
- **Output:** `{prescriptions: [{medicine_name, normalized_name, strength, frequency, duration, timing, route, reviewRequired}], unparsed_tokens[], parser_confidence}`
- `route` is always `None` — not implemented

#### Stage 4 — Confidence Aggregation
- **File:** `services/ocr/agents/confidence_engine.py`
- **Class:** `ConfidenceEngine.calculate(ocr_conf, cleanup_conf, parser_conf) → float`
- **Formula:** `(ocr_conf × 0.40) + (cleanup_conf × 0.30) + (parser_conf × 0.30)`

#### Stage 5 — LLM Fallback (Groq)
- **File:** `services/ocr/agents/llm_extractor.py`
- **Class:** `LLMExtractor.extract(cleaned_text, ocr_lines, candidate_meds) → dict`
- **Model:** `"openai/gpt-oss-120b"` (hardcoded at line 8) — **this model ID does not exist on Groq, health check will fail on init**
- **Trigger:** Low OCR confidence (called from `robust_prescription_parser.py` when aggregate confidence < threshold — UNVERIFIED: threshold value not found in `robust_prescription_parser.py`; Gemini path bypasses this entirely)
- **Output:** `{prescriptions[], warnings[], overall_confidence: 0.6}` (confidence hardcoded to `0.6`)

#### Stage 6 — Drug Interaction Check
- **File:** `services/ocr/agents/interaction_checker.py`
- **Class:** `InteractionChecker.check(prescriptions) → list`
- **Only checks:** Dolo + Enzoflam combination (1 hardcoded rule)

#### Stage 7 — Safety Validation
- **File:** `services/ocr/agents/validator.py`
- **Class:** `SafetyValidator.validate(extraction_result) → dict`
- **Status decisions:**

| Condition | Status |
|-----------|--------|
| LASA flag | `REJECT` |
| Duplicate medicine | `REJECT` |
| Suspicious frequency (`"9"` in freq or `"0-0-0"`) | `REJECT` |
| `has_unmatched = True` | `REVIEW_REQUIRED` |
| `overall_confidence >= 0.85` and no issues | `AUTO_ACCEPT` |
| `overall_confidence >= 0.50` | `REVIEW_REQUIRED` |
| `overall_confidence < 0.50` | `REJECT` |

#### Stage 8 — Firestore Write-back
- **File:** `services/ocr/firestore_writer.py`
- **Class:** `FirestoreWriter.write_prescription(patient_id, consultation_id, payload)`
- Writes to `patients/{patient_id}/consultations/{consultation_id}` (merge) + subcollection `audit_logs/{auto-id}`
- **Note:** `robust_prescription_parser.py` does NOT call `FirestoreWriter` — it only returns a dict. The `worker.py` writes back to `ocr_jobs/{jobId}` and `patients/{patientId}/prescriptions/{prescriptionId}` directly.

---

## 4. Data Models / Schemas

### Frontend ExtractedMedicine (TypeScript)
```typescript
// src/utils/geminiOcr.ts
interface ExtractedMedicine {
  name: string;
  dose: string;
  freq: string;
  duration: string;
}
```

### Python Worker Final Document (written to Firestore `ocr_jobs/{jobId}` and `patients/{id}/prescriptions/{id}`)
```python
# services/ocr/worker.py lines 92–105
{
  "consultationId": str,
  "patientId": str,
  "imagePath": str,
  "status": "completed",
  "validationStatus": str,          # AUTO_ACCEPT | REVIEW_REQUIRED | REJECT
  "extractionSource": str,          # "gemini_vision" | "unknown"
  "overallConfidence": float,
  "medications": [
    {
      "name": str,
      "strength": str,
      "frequency": str,
      "duration": str,
      "confidence": float            # defaults to 0.9
    }
  ],
  "warnings": [str],
  "reviewRequired": bool,           # validationStatus != "AUTO_ACCEPT"
  "createdAt": str | SERVER_TIMESTAMP,
  "processedAt": SERVER_TIMESTAMP
}
```

### Firestore Audit Log (subcollection `audit_logs/`)
```python
# services/ocr/firestore_writer.py lines 30–43
{
  "timestamp": str,                  # datetime.utcnow().isoformat()
  "ocr_engine_primary": "PaddleOCR v3.7",   # HARDCODED STRING
  "ocr_engine_secondary": "EasyOCR v1.7.1", # HARDCODED STRING
  "lexicon_version": "1.0",
  "grammar_parser_version": "1.0",
  "raw_ocr_lines": str,
  "confidence_scores": {"overall": float},
  "reviewer_identity": None,
  "reviewer_action": None,
  "final_committed_values": [prescription_obj]
}
```

---

## 5. Human Review / Escalation Flow

### Python worker path
A `validation_status` field of `"REVIEW_REQUIRED"` or `"REJECT"` is written to Firestore. However, **no frontend UI component reads or renders this field**. There is no review queue, reviewer dashboard, or notification mechanism implemented in the frontend. The `reviewer_identity` and `reviewer_action` fields in `audit_logs` are always written as `None`.

`promote_corrections.py` implements a **correction promotion loop**: if ≥3 doctors correct the same OCR token to the same canonical name (stored in `ocr_corrections` collection), the alias is promoted to `medicine_db.json`. However, **no UI exists to submit corrections to `ocr_corrections`** — the collection writer is absent from the frontend code.

### Active browser path (Groq)
**No human review step exists.** Results are displayed directly. The doctor can manually override by typing into the Digital Prescription Form fields. There is no audit log written by this path.

---

## 6. Known Issues / TODOs / Flags in Code

| Location | Issue |
|----------|-------|
| `services/ocr/agents/llm_extractor.py:8` | `GROQ_MODEL = "openai/gpt-oss-120b"` — this model does not exist on Groq API. The health check on init will always fail silently, leaving `self.client = None`, making the LLM fallback permanently non-functional. |
| `services/ocr/robust_prescription_parser.py:27` | Uses `gemini-1.5-flash` model via deprecated `google.generativeai` package. FutureWarning is emitted at import time. Package support has ended per SDK README. |
| `services/ocr/firestore_writer.py:32–33` | Hardcoded strings `"PaddleOCR v3.7"` and `"EasyOCR v1.7.1"` in audit log — will be inaccurate if package versions change. Actual installed versions are 3.7.0 and 1.7.2. |
| `services/ocr/worker.py:39` | `/tmp/{job_id}.jpg` used as temp path — not cross-platform. Will fail on Windows unless the `/tmp` directory is created. |
| `src/utils/geminiOcr.ts:10` | `VISION_MODEL = "llama-3.2-90b-vision-preview"` is hardcoded. No env var override. |
| `src/components/Doctorportal.tsx` (OCR complete state) | The "Add Extracted Items to Final Prescription" button (line ~962) has no `onClick` handler — it does nothing. |
| `services/ocr/agents/interaction_checker.py:11` | Only 1 hardcoded drug interaction check (Dolo + Enzoflam). No real interaction database. |
| `cap-final-work-firebase-adminsdk-fbsvc-37a79d6f01.json` | Service account private key checked into repo root — security risk. |

**No TODO/FIXME/HACK/XXX comments found** in any OCR-related Python or TypeScript files (confirmed via grep).

---

## 7. What's NOT Implemented Yet

- **Image quality gate on the browser path** — no blur/brightness check before sending to Groq. Blurry images will produce hallucinated output with no warning.
- **Confidence scoring on the browser path** — Groq returns raw text; no agreement score, no confidence threshold, no routing to human review.
- **Human review UI** — `validation_status: REVIEW_REQUIRED` is computed by the Python worker but never surfaced to any frontend component.
- **Correction submission UI** — `ocr_corrections` Firestore collection and `promote_corrections.py` exist, but there is no UI to submit a correction. The promotion loop is an orphan.
- **Drug interaction database** — `InteractionChecker` has exactly 1 hardcoded rule. No external interaction DB (e.g. DrugBank, OpenFDA) is integrated.
- **Multi-engine agreement on the browser path** — no secondary OCR engine validation; single LLM call only.
- **Prescription persistence from the browser path** — Groq results are stored only in React component state. Nothing is written to Firestore or any permanent store when using the active path.
- **Audit trail from the browser path** — no audit log is written for any Groq-based extraction.
- **Timeout handling** — no `AbortController` / timeout on the Groq `fetch` call. If Groq hangs, the UI spins indefinitely in `"scanning"` state.
- **Image size validation** — no maximum file size enforced before base64 encoding and POSTing.
- **`route` field in prescriptions** — always `None` in the parser output; never populated.
- **Multi-page prescription support** — single image only; no PDF or multi-page handling.

---

## 8. Recent Changes (git log)

```
9e8ba64  chore: resolve remaining merge conflicts and restore Gemini OCR + Hameed UI integration
96ebc11  feat(doctor-portal): redesign doctor workstation with AI cam, live vitals telemetry, 
         OCR prescription scanner and right sidebar modules
c68f12b  chore: save state for 50 percent review
cbd2110  Merge Hameed UI with robust WebRTC and OCR backend
f69a161  Save WebRTC modifications and remaining files
12fdcb2  Save robust WebRTC and OCR backend before UI merge
e89d72b  Separated patient/doctor/admin into standalone pages; redesigned doctor dashboard 
         with Accept/Reject queue, OCR placeholder, prescription, RAG placeholder, and 
         patient history section
```

**Key inflection point:** Commit `96ebc11` introduced the current Doctorportal UI with OCR integration. Commit `9e8ba64` (latest) resolved merge conflicts after `ui-ux` branch was merged — this is when `Doctorportal.tsx` was reconciled. The switch from Python worker → direct browser Groq call happened **after** the last commit (during this session, not yet committed).

---

## Confidence in this Document

| Section | Confidence | Notes |
|---------|-----------|-------|
| §1 System Overview | High | Both paths verified by reading source |
| §2 Package versions | High | Verified via `pip show` in active venv |
| §2 medicine_db size | High | Verified via Python script: 50 entries |
| §3A Browser path | High | Fully read `geminiOcr.ts` and `Doctorportal.tsx` |
| §3B Python stages | High | All agent files read in full |
| §4 Schemas | High | Quoted directly from code |
| §5 Human review | High | Absence verified by grep across frontend |
| §6 Known issues | High | Model IDs verified, hardcoded strings confirmed |
| §7 Not implemented | High | Cross-checked against code |
| §2 `firebase-admin` version | **UNVERIFIED** | Not returned by `pip show` output; imported and functional |
| §3B `RobustPrescriptionParser` LLM fallback threshold | **UNVERIFIED** | The confidence threshold that triggers `LLMExtractor` could not be found in the current `robust_prescription_parser.py` — it bypasses the agent pipeline entirely and calls Gemini directly |
