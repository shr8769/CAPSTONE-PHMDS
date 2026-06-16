# PHMDS 2.0 — Patient Health Monitoring & Diagnosis System

> **Architecture Status:** LOCKED (v2.0)  
> Refer strictly to `docs/architecture/PHMDS_MASTER_ARCHITECTURE.md` as the single source of truth for all workflows.

[![License: MIT](https://img.shields.io/badge/License-MIT-yellow.svg)](LICENSE)
[![PES University](https://img.shields.io/badge/PES%20University-Capstone%202026-purple)](https://pes.edu)

**Team 169** · Haseeb · Vijay · Saurabh · Hameed  
Deadline: **July 24, 2026**

---

## 🏥 The PHMDS Vision

PHMDS is a full-scope, AI + IoT powered telemedicine platform targeted at rural healthcare clinics, specializing in dermatology and continuous vitals monitoring.

It enforces a strict 12-step **Unified Patient Flow**:
1. Helper registers patient dynamically.
2. System retrieves longitudinal history.
3. Multilingual dynamic intake form.
4. Ride-hailing style **Doctor Matching**.
5. Live **WebRTC Consultation**.
6. **Edge AI Evidence:** YOLO skin inference + STS IoT Vitals streamed live.
7. **Clinical Assistant:** RAG synthesizes history, intake, and AI signals.
8. Doctor reviews AI evidence (never replaced by it).
9. Doctor prescribes medicine.
10. **OCR Pipeline** extracts the structured prescription.
11. Securely logged to Firestore with immutable audit trails.
12. Follow-up integration.

---

## 🛠️ Repository Structure & Governance

This repository enforces a strict, zero-overlap ownership model. See `docs/governance/REPOSITORY_RULES.md` before making any pull requests.

| Domain | Owner | Directory |
|---|---|---|
| **System Architecture & Pipeline** | Haseeb | `services/ocr/`, `services/webrtc/`, `infrastructure/` |
| **Edge AI & IoT** | Vijay | `services/skin_inference/`, `services/vitals/` |
| **Knowledge Systems** | Saurabh | `services/clinical_assistant/` |
| **UI/UX Dashboards** | Hameed | `apps/doctor-dashboard/`, `apps/patient-dashboard/` |

---

## 🚀 Quick Start

```bash
git clone https://github.com/shr8769/CAPSTONE-PHMDS.git
cd CAPSTONE-PHMDS

# 1. Start the React Dashboards (Hameed)
cd apps/doctor-dashboard
npm install && npm run dev

# 2. Run the Core Daemon (Haseeb)
# (In a new terminal)
python infrastructure/daemon/firestore_daemon.py
```

> **Note:** Do not use `pip install` globally. Ensure you are using your local `venv/` for all Python scripts.

---

## 📜 Citation & License

```bibtex
@misc{phmds2026,
  title   = {PHMDS 2.0: Full-Scope Telemedicine Architecture for Low-Resource Environments},
  author  = {Haseeb, Vijay, Saurabh, Hameed},
  year    = {2026},
  note    = {PES University Capstone, Team 169}
}
```

MIT — see [LICENSE](LICENSE).
