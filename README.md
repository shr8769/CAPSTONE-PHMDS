# PHMDS 2.0 — Patient Health Monitoring & Diagnosis System

> **Adaptive Multimodal Triage with Sensor-Degradation Awareness (AMTSA)**  
> A degradation-aware diagnostic pipeline for low-resource rural telemedicine.

[![IEEE JBHI Target](https://img.shields.io/badge/Target-IEEE%20JBHI-blue)](https://www.embs.org/jbhi/)
[![ABDM Compliance](https://img.shields.io/badge/Compliance-FHIR%20R4%20%2F%20ABDM-green)](https://abdm.gov.in)
[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PES University](https://img.shields.io/badge/PES%20University-Capstone%202026-purple)](https://pes.edu)

**Team 169** · Vijay · Saurabh · Haseeb · Hameed  
Deadline: **July 24, 2026** (internal target: July 15, 2026)

---

## Research Hypothesis

> _In low-resource rural IoT telemedicine deployments, explicitly modeling per-sensor reliability as an input feature to the diagnostic pipeline — rather than assuming sensor integrity — improves diagnostic confidence calibration by a measurable, statistically significant margin compared to baseline systems that treat sensor output as ground truth._

This is the falsifiable claim AMTSA exists to prove. Every module in this repo is either generating evidence for it or infrastructure that enables that evidence to be collected.

---

## Novel Contributions

| Contribution | Component | Status |
|---|---|---|
| Sensor Trust Score (STS) | `layer-2-edge-ai/sensor-trust-score` | 🔴 Not started |
| Degradation-Aware Inference (DAI) | `layer-2-edge-ai/yolo-inference` | 🟡 In progress |
| Adaptive Query Generation (AQG) | `layer-3-trust-inference/rag-pipeline` | 🔴 Not started |
| rPPG + Hardware Kalman Fusion | `layer-2-edge-ai/kalman-fusion` | 🔴 Not started |
| RAG Confidence Gating | `layer-3-trust-inference/rag-pipeline` | 🟡 In progress |
| Federated Sensor Calibration | `scripts/federated-learning` | 🔴 Not started |
| ε-DP Outbreak Maps | `layer-4-cloud/outbreak-analytics` | 🔴 Not started |
| OCR Prescription Parsing | `layer-3-trust-inference/ocr-prescription-nlp` | 🔴 Not started |

---

## Architecture Overview

```
┌─────────────────────────────────────────────────────────────────┐
│  L1: PERCEPTION LAYER                                           │
│  MAX30102 · Temp/BP · Sophgo AI Camera · WebCam (rPPG) · ECG   │
└──────────────────────────┬──────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  L2: EDGE AI LAYER  (Electron.js + Sophgo TPU)                 │
│  YOLO11n INT8 · rPPG Module · ★ Sensor Trust Score · Kalman    │
└──────────────────────────┬──────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  L3: TRUST + INFERENCE LAYER                                    │
│  Degradation-Aware Inference · AQG · RAG+Confidence Gate       │
│  Drug Interaction NLP (CYP450) · FHIR R4                       │
└──────────────────────────┬──────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  L4: CLOUD LAYER  (Firebase + ABDM-compliant data residency)   │
│  Firestore · RBAC · WebRTC + STUN/TURN · Offline Queue · ε-DP  │
└──────────────────────────┬──────────────────────────────────────┘
                           ▼
┌─────────────────────────────────────────────────────────────────┐
│  L5: PRESENTATION LAYER                                         │
│  Doctor Dashboard · Patient Dashboard · STS Display · Heatmap  │
└─────────────────────────────────────────────────────────────────┘
```

---

## Team Ownership

| Module | Owner | Week 1–2 Goal |
|---|---|---|
| WebRTC E2EE + STS Pipeline + OCR NLP | **Haseeb** | TURN server live, WebRTC Insertable Streams E2EE, OCR Prescription Parsing |
| rPPG + Kalman + Outbreak Analytics | **Saurabh** | rPPG baseline on 5 subjects, FAISS threshold, ε-DP outbreak heatmap |
| FHIR R4 + Drug NLP + Dashboards | **Hameed** | FHIR Patient+Observation resources, CYP450 severity output |
| YOLO benchmarks + Hardware Testbed | **Vijay** | ESP32-S3 DMA, INT8 mAP on SCIN, Sophgo Thermal Profiling |

See [CONTRIBUTING.md](CONTRIBUTING.md) and [docs/research/6-week-plan.md](docs/research/6-week-plan.md) for the full week-by-week breakdown.

---

## Quick Start

```bash
git clone https://github.com/your-org/phmds.git
cd phmds

# Trust & Inference Layer
cd layer-3-trust-inference && pip install -r requirements.txt
cp ../.env.example .env  # fill Firebase + OpenAI keys

# Presentation Layer
cd layer-5-presentation && npm install && npm run dev

# Edge AI Layer (requires Sophgo TPU or falls back to CPU)
cd layer-2-edge-ai && pip install -r requirements.txt
python sensor_trust_score.py --demo
```

---

## Research Data & Ethics

All patient data collection is conducted under informed consent per PES University IRB guidelines.  
Dataset releases follow the PHMDS-India Data Card (see `datasets/`).  
All ABDM health records are stored on Indian servers only (PDPB 2023 compliance).

---

## Citation

If you use AMTSA or this codebase in your research:

```bibtex
@misc{phmds2026,
  title   = {AMTSA: Adaptive Multimodal Triage with Sensor-Degradation Awareness for Low-Resource Telemedicine},
  author  = {Vijay, T. and Saurabh, ... and Haseeb, ... and Hameed, ...},
  year    = {2026},
  note    = {PES University Capstone, Team 169}
}
```

---

## License

MIT — see [LICENSE](LICENSE).  
Clinical use requires additional regulatory clearance under India's CDSS guidelines.
