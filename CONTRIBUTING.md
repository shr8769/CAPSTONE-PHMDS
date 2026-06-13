# Contributing to PHMDS 2.0

## Team Roles

| Member | GitHub Handle | Primary Domain | Secondary |
|---|---|---|---|
| Haseeb | `@haseeb` | WebRTC, STS pipeline, Firestore integration | Research paper lead |
| Saurabh | `@saurabh` | AI/ML — rPPG, Kalman fusion, RAG pipeline | Federated learning |
| Hameed | `@hameed` | Cloud/Backend — FHIR R4, Drug NLP, Dashboards | Firebase security |
| Vijay | `@vijay` | Hardware — YOLO, Sophgo TPU, IoT firmware | Benchmarks |

---

## Branching Model

```
main          ← stable, paper-submittable state
  └── dev     ← integration branch, all PRs merge here first
        ├── haseeb/webrtc-turn
        ├── haseeb/sts-logging
        ├── saurabh/rppg-baseline
        ├── saurabh/kalman-fusion
        ├── saurabh/rag-confidence-gating
        ├── hameed/fhir-r4-resources
        ├── hameed/drug-nlp-cyp450
        ├── vijay/yolo-int8-benchmark
        └── vijay/sophgo-tpu-pipeline
```

**Rules:**
- Branch naming: `<owner>/<feature-slug>`
- All PRs target `dev`, never `main` directly.
- `main` ← `dev` only after full integration test passes.
- Each PR requires at least one team member review.
- Benchmark results must be attached to PRs touching novel components.

---

## 6-Week Sprint Plan

### Week 1 (Jun 16–22)

| Owner | Task | Deliverable |
|---|---|---|
| **Haseeb** | Add Coturn TURN server to WebRTC config | WebRTC call works under simulated CGNAT |
| **Haseeb** | Implement STS logging schema in Firestore | `sts_readings` collection with correct schema |
| **Saurabh** | Set up rppg-toolbox, run baseline on 5 subjects | HR extraction running, STS logged per frame |
| **Saurabh** | RAG confidence gating — FAISS threshold + Tavily fallback | 50 queries logged with routing decisions |
| **Hameed** | FHIR R4 Patient + Observation resources | FHIR validation passes on write |
| **Hameed** | PDPB consent modal on both dashboards | Consent stored in Firestore with timestamp |
| **Vijay** | YOLO11n FP32 vs INT8 accuracy comparison on SCIN test set | mAP numbers in `scripts/benchmarks/results.csv` |
| **Vijay** | Sophgo TPU latency measurement | FPS, inference time, power draw logged |

### Week 2 (Jun 23–29)

| Owner | Task | Deliverable |
|---|---|---|
| **Haseeb** | Implement WebRTC Insertable Streams for E2EE (SFrame) | E2EE video/vitals stream |
| **Haseeb** | Develop OCR-based handwritten prescription parser (TrOCR + BioBERT) | JSON prescription output |
| **Saurabh** | Kalman filter fusion of rPPG + MAX30102 HR on 10 subjects | RMSE vs ground-truth pulse oximeter |
| **Hameed** | Drug interaction NLP: CYP450 pathway + 3-tier severity output | JSON response with `cyp450_pathway`, `severity` fields |
| **Hameed** | Grad-CAM overlay on YOLO output in doctor dashboard | Colored pixel-attention overlay renders in UI |
| **Vijay** | INT8 model tested on 3 real skin conditions | Per-class sensitivity/specificity table |
| **Vijay** | ESP32-S3 I2S DMA optimization for MAX30102 | Zero-dropout 100Hz sampling |

### Week 3 (Jun 30–Jul 6)

| Owner | Task | Deliverable |
|---|---|---|
| **Haseeb** | Vitals Firestore streaming with STS score attached | Each vitals doc includes `sts_score` field |
| **Haseeb** | Doctor dashboard shows per-sensor STS indicator | Live STS badge visible in UI |
| **Saurabh** | Degradation-Aware Inference module | YOLO accepts STS as weighting factor |
| **Hameed** | SHAP values for vital sign alerts in doctor UI | Bar chart shows feature contribution % |
| **Vijay** | Cross-dataset YOLO test: SCIN train → HAM10000 test | Distribution shift mAP documented |
| **Vijay** | Sophgo TPU Thermal & Power Profiling under 40°C | Latency vs Temp curve |

### Weeks 4–5 (Jul 7–18)

| Owner | Task | Deliverable |
|---|---|---|
| **Haseeb** | Full STS → Firestore → Dashboard integration test | End-to-end STS pipeline working |
| **Haseeb** | Service Workers + offline queue implementation | Queue survives 10-minute connectivity loss |
| **Saurabh** | ε-DP outbreak heatmap (ε=0.5, Laplace mechanism) | Heatmap renders with privacy guarantee |
| **Saurabh** | Federated learning simulation: 2 nodes using Flower | Accuracy vs centralized baseline logged |
| **Hameed** | Doctor + Patient dashboards complete | SUS usability walkthrough with team |
| **Vijay** | PHMDS-India dataset: 20+ subjects collected | Dataset on HuggingFace with data card |
| **Vijay** | Construct L1 Perception Rig with controlled lighting | Rig ready for dataset collection |

### Week 6 (Jul 19–24)

| Owner | Task | Deliverable |
|---|---|---|
| **Haseeb** | End-to-end hardware test + demo video | 3-minute demo recorded |
| **Haseeb** | Write WebRTC QoE section for paper | Section draft in `docs/research/amtsa-paper-draft.md` |
| **Saurabh** | Write rPPG + RAG gating results sections | Results tables in paper draft |
| **Saurabh** | CHI LBW abstract (2 pages) | Submitted to Overleaf |
| **Hameed** | Cloud security audit, drug NLP paper section | Section draft complete |
| **Hameed** | Final presentation slides | Deck ready for defense |
| **Vijay** | Write quantization benchmarks section | Results tables in paper draft |
| **Vijay** | Final hardware demo + codebase freeze | `main` branch tagged `v1.0.0-capstone` |

---

## PR Checklist

Before opening a PR:

- [ ] Code is in the correct module directory (see ownership map above)
- [ ] Docstrings follow the AMTSA docstring format (see `.github/copilot-instructions/`)
- [ ] Novel component PRs include a row in `scripts/benchmarks/results.csv`
- [ ] No patient PII in logs (names/ABHA IDs must be hashed)
- [ ] Firebase region is `asia-south1`
- [ ] FHIR R4 validation passes (run `python scripts/validate_fhir.py`)
- [ ] Tests pass: `pytest tests/ -v`
- [ ] No `print()` in production code

---

## Research Paper Sections Ownership

| Section | Owner | Draft Due |
|---|---|---|
| Abstract + Introduction | Haseeb | Week 5 |
| Related Work | Saurabh | Week 4 |
| AMTSA Framework (STS, DAI, AQG) | Haseeb + Saurabh | Week 4 |
| Experiments & Methodology | Vijay + Saurabh | Week 5 |
| Results Tables | Vijay | Week 6 |
| Drug Interaction NLP section | Hameed | Week 6 |
| WebRTC QoE section | Haseeb | Week 6 |
| Discussion + Conclusion | Haseeb | Week 6 |
| References | All | Week 6 |
