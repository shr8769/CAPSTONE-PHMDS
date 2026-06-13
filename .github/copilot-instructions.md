# GitHub Copilot Instructions — PHMDS 2.0

> **Read this before generating any code for this repo.**  
> This file configures GitHub Copilot's behavior for the PHMDS project.

---

## Project Identity

This is **PHMDS 2.0** — a research-grade IoT telemedicine platform for low-resource rural India.  
The central research contribution is **AMTSA (Adaptive Multimodal Triage with Sensor-Degradation Awareness)**.

The core research claim: _explicitly modeling per-sensor reliability as an input feature improves diagnostic confidence calibration in IoT telemedicine systems._

Every code suggestion should be evaluated against whether it helps prove or operationalize that claim.

---

## Stack Reference

Always use these exact technologies. Do not suggest alternatives unless explicitly asked.

### Edge AI Layer
- Model: `YOLO11n` (Ultralytics)
- Hardware target: Sophgo TPU (primary), Raspberry Pi 4 (fallback), CPU (dev)
- Precision: FP32 for training, INT8 for deployment (ONNX → MLIR → INT8)
- rPPG: `rppg-toolbox` (PyTorch), methods: CHROM, POS, ICA, DeepPhys
- Fusion: Kalman filter (scipy.signal or custom)
- Language: Python 3.11

### Backend
- Framework: FastAPI (Python 3.11)
- RAG: LlamaIndex + FAISS vector store + Llama-3.3-70B (local) / GPT-4o API fallback
- Drug NLP: BioBERT + OpenFDA API for CYP450 severity scoring
- FHIR: `fhirpy` library, FHIR R4 resources only
- DB: Firebase Firestore (ABDM-compliant Indian region: `asia-south1`)

### Frontend
- Framework: React 18 + Vite
- State: Zustand
- UI: Tailwind CSS + shadcn/ui
- Real-time: Firebase Realtime SDK
- WebRTC: native browser API + Coturn TURN server

### IoT Firmware
- MCU: ESP32-S3 (for AI camera), Arduino (for MAX30102/temp sensors)
- Protocol: MQTT → Firebase Cloud Functions

---

## Team Ownership Map

When generating code, always place files in the correct owner's module:

| Directory | Owner | Domain |
|---|---|---|
| `layer-4-cloud/webrtc/` | **Haseeb** | WebRTC E2EE (Insertable Streams), STUN/TURN, network-adaptive switching |
| `layer-2-edge-ai/sensor-trust-score/` | **Haseeb** | STS computation, Firestore STS logging |
| `layer-3-trust-inference/ocr-prescription-nlp/` | **Haseeb** | OCR parsing, TrOCR, BioBERT, handwritten notes |
| `layer-2-edge-ai/rppg/` | **Saurabh** | rPPG algorithms, signal quality analysis |
| `layer-2-edge-ai/kalman-fusion/` | **Saurabh** | Kalman filter for rPPG+HR fusion |
| `layer-3-trust-inference/rag-pipeline/` | **Saurabh** | FAISS, LlamaIndex, confidence gating, Tavily fallback |
| `layer-3-trust-inference/fhir-r4/` | **Hameed** | FHIR R4 resources, ABDM compliance |
| `layer-3-trust-inference/drug-interaction-nlp/` | **Hameed** | BioBERT NER, CYP450 severity scoring |
| `layer-5-presentation/doctor-dashboard/` | **Hameed** | Doctor UI, Grad-CAM overlay, SHAP charts |
| `layer-5-presentation/patient-dashboard/` | **Hameed** | Patient UI, STS confidence display |
| `layer-2-edge-ai/yolo-inference/` | **Vijay** | YOLO11n INT8, Sophgo deployment, mAP benchmarks |
| `layer-1-perception/iot-firmware/` | **Vijay** | ESP32-S3 DMA, MAX30102, MQTT, Thermal Profiling, Physical Rig |
| `scripts/benchmarks/` | **Vijay** | FPS/mAP/latency tables, quantization study |
| `scripts/federated-learning/` | **Saurabh** | Flower (flwr), FedAvg, federated sensor calibration |

---

## Core Novel Components — Copilot Priority

These are the novel research contributions. When working in these files, prioritize correctness, reproducibility, and research rigor over brevity.

### 1. Sensor Trust Score (STS) — `layer-2-edge-ai/sensor-trust-score/`

```
STS = f(SNR, dropout_rate, cross_modal_consistency)
     where SNR = signal-to-noise ratio of raw sensor reading
           dropout_rate = fraction of samples lost in last N-second window
           cross_modal_consistency = Pearson correlation between modalities (e.g., rPPG vs MAX30102 HR)

STS ∈ [0.0, 1.0]
```

- Every sensor reading passed to inference MUST include its STS score.
- Log STS to Firestore as: `{ sensor_id, timestamp, sts_score, raw_value, modality }`
- Never suppress low-STS readings silently — surface them to the diagnostics layer.

### 2. Degradation-Aware Inference (DAI) — `layer-2-edge-ai/yolo-inference/`

- The YOLO inference pipeline MUST accept STS scores as a weighting factor.
- Low STS → wider confidence intervals on output bounding boxes.
- Implement Expected Calibration Error (ECE) as the primary evaluation metric.
- Compare Brier score with and without STS weighting in `scripts/benchmarks/`.

### 3. RAG Confidence Gating — `layer-3-trust-inference/rag-pipeline/`

- Every RAG query MUST log: `{ query, faiss_similarity_score, response, routing_decision, timestamp }`
- If `faiss_similarity_score < CONFIDENCE_THRESHOLD` (default: 0.65), route to Tavily live search.
- Log model-retrieval disagreements — these form the research dataset for hallucination analysis.
- Never return a medical response without a source attribution (FHIR document reference or RAG chunk ID).

### 4. Adaptive Query Generation (AQG) — `layer-3-trust-inference/rag-pipeline/`

- When diagnostic confidence falls below `CONFIDENCE_THRESHOLD`, generate a targeted clinical question.
- Questions must be patient-readable (Flesch-Kincaid Grade 6 or lower for rural users).
- Do not silently output uncertain diagnoses — always surface uncertainty to the UI.

---

## Non-Negotiable Constraints

These are hard requirements. Copilot must not generate code that violates these.

### Compliance
- **FHIR R4 ONLY.** All patient records must be written via the FHIR layer in `layer-3-trust-inference/fhir-r4/`. Never write patient data directly to Firestore without going through FHIR validation.
- **Firebase region: `asia-south1` ONLY.** Never configure Firebase with `us-central1` or any non-Indian region. PDPB 2023 data localization is a legal requirement.
- **No plain-text PII in logs.** Patient name, ABHA ID, and diagnosis must be hashed or tokenized in all log statements.

### WebRTC
- **TURN server is mandatory.** Never configure WebRTC with STUN-only. Coturn TURN credentials must be loaded from environment variables.
- **Network-adaptive switching is required.** Below 512 kbps, switch from live video to AI-snapshot + vitals-only mode. Implement using the Network Information API.

### Medical Safety
- **RAG must never return a response with no source.** Every diagnosis-related response must cite the FAISS chunk ID and source document.
- **Drug interaction output must include severity tier.** Never return just "interaction exists." Always return `{ drug_a, drug_b, cyp450_pathway, severity: "mild|moderate|contraindicated", recommendation }`.
- **YOLO skin detection is a screening tool, not a diagnosis.** All YOLO outputs must include a disclaimer string in the response payload.

### Research Integrity
- **Never hardcode benchmark numbers.** All mAP, FPS, latency, and Brier score values must come from live measurement functions in `scripts/benchmarks/`.
- **Ablation study flags must be configurable.** STS weighting, AQG, and confidence gating must each be independently toggleable via environment variables for ablation experiments.

---

## Code Style

- Python: PEP 8, type hints everywhere, docstrings for all public functions.
- TypeScript/React: ESLint (Airbnb config), Prettier.
- All async I/O: use `async/await`, never `.then()` chains.
- Error handling: never swallow exceptions silently. Log with `logger.error()` and re-raise or return a typed error.
- Tests: pytest for Python (target 80% coverage on novel components), Vitest for React.

### Docstring format for novel components

```python
def compute_sensor_trust_score(
    signal: np.ndarray,
    reference_signal: np.ndarray | None = None,
    window_seconds: int = 10,
) -> float:
    """
    Compute the Sensor Trust Score (STS) for a single sensor stream.

    STS quantifies real-time sensor reliability as a composite of signal-to-noise
    ratio, dropout rate, and cross-modal consistency. Used as an input feature in
    the Degradation-Aware Inference (DAI) pipeline.

    Args:
        signal: Raw sensor time series (shape: [N]).
        reference_signal: Optional correlated modality (e.g., rPPG HR for cross-validation
                          against MAX30102 HR). If None, cross-modal consistency = 1.0.
        window_seconds: Rolling window for dropout rate calculation.

    Returns:
        STS score in [0.0, 1.0]. Values below 0.4 should trigger AQG fallback.

    Reference:
        AMTSA Framework, Section 3.1 — Sensor Trust Score Definition.
        PHMDS research paper draft: docs/research/amtsa-paper-draft.md
    """
```

---

## Commit Message Format

```
<type>(<scope>): <short description>

[body: optional, why not what]

[footer: closes #issue]
```

Types: `feat`, `fix`, `bench`, `research`, `docs`, `refactor`, `test`, `chore`  
Scopes: `sts`, `dai`, `rppg`, `kalman`, `rag`, `fhir`, `webrtc`, `yolo`, `drug-nlp`, `frontend`, `firmware`

Examples:
```
feat(sts): add cross-modal consistency using Pearson correlation

bench(yolo): add FP32 vs INT8 mAP comparison on SCIN test set

research(rppg): log STS per-frame for Fitzpatrick analysis dataset
```

---

## Issue Labels

- `novel-component` — touches AMTSA core (STS, DAI, AQG, Federated Calibration)
- `compliance` — FHIR R4, ABDM, PDPB 2023
- `benchmark` — needs measurement/empirical result
- `research-blocker` — blocks paper submission
- `week-N` — scoped to sprint week

---

## Benchmark Baseline Requirements

Before any novel component is considered complete, it must produce a row in the benchmark table at `scripts/benchmarks/results.csv` with columns:

```
component, metric, baseline_value, amtsa_value, improvement_pct, date, hardware, dataset
```

This is non-negotiable for paper submission.

---

## What Copilot Should NOT Do

- Do not suggest Firebase `us-central1` or `us-east1` regions.
- Do not generate medical advice strings without source attribution.
- Do not use `requests` for async I/O — use `httpx` or `aiohttp`.
- Do not import `openai` directly — all LLM calls go through `layer-3-trust-inference/rag-pipeline/llm_client.py`.
- Do not add `print()` statements to production code — use the `logging` module.
- Do not write patient data directly to Firestore — always go through the FHIR layer.
- Do not suggest STUN-only WebRTC configs.
- Do not omit STS scores from any sensor data object passed to inference.
