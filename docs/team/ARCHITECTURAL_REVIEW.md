# PHMDS Architectural Review — Brutally Honest

> **Reviewer Hats:** Principal Healthcare Systems Architect · Startup CTO · Capstone Review Panel  
> **Date:** June 16, 2026  
> **Deadline:** July 24, 2026 (38 days remaining)

---

## 0. Executive Summary

You are building **three separate startups** and calling it one capstone project. You have a 4-person team, 38 days, and an ambition level that would challenge a 20-person engineering org with 6 months of runway. The good news is that some of what you've built is genuinely impressive. The bad news is that most of your roadmap is fiction.

---

## 1. What Is Strong

### ✅ Sensor Trust Score (STS) — Genuinely Novel
[sensor_trust_score.py](file:///c:/phmds_capstone_final/layer-2-edge-ai/sensor_trust_score.py) is the single most defensible piece of engineering in this entire repository. It has:
- Real signal processing (Butterworth high-pass filter for noise isolation)
- Mathematically grounded SNR computation
- A clean composite scoring formula with documented weights
- Ablation study flags baked in from day one
- Research-grade docstrings with paper section references

**Verdict:** This is capstone-worthy on its own. Protect it at all costs.

### ✅ OCR Prescription Pipeline — Working End-to-End
The [robust_prescription_parser.py](file:///c:/phmds_capstone_final/layer-3-trust-inference/robust_prescription_parser.py) orchestrator with its agent chain is the only pipeline that actually runs against real data:
- Dual-engine OCR (PaddleOCR + EasyOCR) with Levenshtein cross-validation
- Deterministic grammar parser with regex triplet extraction
- Confidence engine with mathematically defined thresholds
- LLM fallback (Gemini 1.5 Flash) with forced confidence capping
- Immutable Firestore audit logs

**Verdict:** This is solid applied engineering. The safety invariant (LLM never makes terminal decisions) is exactly what a healthcare reviewer wants to see.

### ✅ Vitals Streaming + Dashboard
The simulated vitals pipeline ([vitals_streamer.py](file:///c:/phmds_capstone_final/layer-2-edge-ai/vitals_streamer.py)) feeding into the React dashboard via Firestore is a clean demo of the STS concept. The noise injection thread that simulates sensor degradation is a nice touch for live demonstrations.

### ✅ Firebase Architecture Choice
For a capstone with this scope, Firebase is the correct backend. Firestore's offline persistence, real-time listeners, and managed auth eliminate an entire class of infrastructure problems you don't have time to solve.

---

## 2. What Is Weak or Overengineered

### 🟡 The 5-Layer Architecture — Beautiful Diagram, Misleading Reality

Your README shows a gorgeous 5-layer stack:
```
L1: Perception → L2: Edge AI → L3: Trust+Inference → L4: Cloud → L5: Presentation
```

Here is what actually exists in each layer:

| Layer | README Claims | What Actually Exists |
|-------|--------------|---------------------|
| L1: Perception | MAX30102, Temp/BP, Sophgo Camera, ECG | **Empty directory. Zero files.** |
| L2: Edge AI | YOLO INT8, STS, DSP/Filtering | STS (real), Vitals Streamer (simulated) |
| L3: Trust+Inference | DAI, AQG, RAG, Drug NLP, FHIR R4 | OCR pipeline (real), RAG pipeline (all `NotImplementedError`) |
| L4: Cloud | Firestore, RBAC, WebRTC, Offline Queue, ε-DP | Firestore writer (real), WebRTC signaling (untested JS), STS logger |
| L5: Presentation | Doctor Dashboard, Patient Dashboard, STS Display, Heatmap | Doctor Dashboard (basic React, partially working) |

> [!CAUTION]
> **Layer 1 is literally an empty folder.** Your architecture diagram claims hardware integration with 4 sensor types, but there is zero perception code. A review panel will notice this immediately.

### 🟡 RAG Pipeline — 269 Lines of Aspirational Architecture

[rag_pipeline.py](file:///c:/phmds_capstone_final/layer-3-trust-inference/rag_pipeline.py) is beautifully documented. The data classes are clean, the routing logic is sound, and the medical safety disclaimer is correct. But every single function that does actual work throws `NotImplementedError`:

```python
def retrieve_from_faiss(query):
    raise NotImplementedError("Saurabh: Implement FAISS retrieval...")

def retrieve_from_tavily(query):
    raise NotImplementedError("Saurabh: Implement Tavily client...")

def generate_aqg_question(query, failed_score):
    raise NotImplementedError("Saurabh: Implement AQG question generation...")
```

This is a skeleton with excellent documentation. It is not software. A capstone panel will see through this in seconds.

### 🟡 WebRTC Signaling — Written but Never Integrated

[firebase_webrtc_signaling.js](file:///c:/phmds_capstone_final/layer-4-cloud/firebase_webrtc_signaling.js) has correct Firestore-based SDP exchange logic, but:
- It's never imported by any React component
- The TURN server URL is a placeholder (`your-coturn-server.com`)
- E2EE via SFrame ([e2ee_sframe.js](file:///c:/phmds_capstone_final/layer-4-cloud/e2ee_sframe.js)) is written but never called

This is dead code masquerading as a feature.

### 🟡 The CONTRIBUTING.md 6-Week Plan — Dangerously Detached from Reality

Your [CONTRIBUTING.md](file:///c:/phmds_capstone_final/CONTRIBUTING.md) assigns tasks like:
- Week 1: "FAISS routing threshold with 50 queries logged" — **FAISS isn't even implemented**
- Week 2: "ESP32-S3 I2S DMA optimization for MAX30102" — **Layer 1 is empty**
- Week 2: "Grad-CAM overlay on YOLO output" — **YOLO isn't integrated**
- Week 3: "ε-DP outbreak heatmap" — **No epidemiology data exists**
- Week 4: "Federated learning simulation with Flower" — **Why?**

You are now at the end of Week 1. None of these Week 1 tasks appear to have been completed by their assigned owners.

---

## 3. What Should Be Removed Entirely

| Feature | Reason |
|---------|--------|
| **Federated Learning (Flower)** | Research flex with zero connection to your core thesis. You have 4 team members and no multi-site deployment. Remove it. |
| **ε-DP Outbreak Heatmaps** | Requires real epidemiological data you don't have. This is a separate PhD thesis. Remove it. |
| **E2EE via SFrame Insertable Streams** | Encryption is important in production. You are not in production. This is security theater for a demo. Remove it. |
| **FHIR R4 Compliance** | FHIR is a data interoperability standard for hospital systems. You are a capstone project writing to Firestore. The overhead of FHIR-compliant resources will consume weeks and add zero demo value. Remove it. |
| **ABDM Integration** | Indian government health data exchange. You are not a registered Health Information Provider. This is resume padding. Remove it. |
| **CYP450 Drug Interaction NLP** | Your OCR pipeline already has a basic `interaction_checker.py`. A full CYP450 metabolic pathway engine is a pharmacology research project, not a capstone feature. Remove it. |
| **Sophgo TPU / Edge Deployment** | Unless Vijay physically has this hardware on hand and has already compiled models for it, this is vaporware. Remove it. |
| **CHI LBW Abstract Submission** | You haven't written a single section of your capstone paper. Do not attempt a conference submission in parallel. Remove it. |

---

## 4. What Should Be Postponed to "Phase 2/3" (i.e., After Capstone Grading)

| Feature | Reason |
|---------|--------|
| **Live Skin Image Stream** | Cool but not needed for demo. A static image upload + YOLO inference is sufficient. |
| **Ride-Hailing Doctor Matching** | Complex queueing system. For the demo, just have a single doctor login. |
| **Multilingual Dynamic Intake Agent** | Impressive but risky. A simple symptom checklist form achieves the same demo goal. |
| **Community-Level Analytics** | Requires aggregated data you won't have in 38 days. |
| **Follow-up Tracking** | A "nice to have" that adds zero to your core thesis. |
| **Tavily Live Search Fallback** | The RAG pipeline is already unimplemented. Don't add another external dependency. |

---

## 5. What the MVP Should Be

> [!IMPORTANT]
> **The Capstone MVP is not a product MVP. It is a demonstration that your core thesis works.** Your thesis is that modeling sensor reliability improves diagnostic confidence. Everything in the MVP must generate evidence for or against that claim.

### The 3-Screen Demo

**Screen 1: Rural Clinic Helper View**
- Register/select patient (simple form)
- Upload skin image (camera or file picker)
- Connect IoT vitals (simulated is fine, real hardware is bonus)

**Screen 2: Doctor Dashboard**
- See patient info + vitals with STS badges
- See uploaded skin image + YOLO inference result
- See OCR-extracted prescription (from previous visit or written during consult)
- Simple clinical notes text area
- "Complete Consultation" button that writes everything to Firestore

**Screen 3: Evidence Screen (For Your Paper)**
- STS score over time (graph)
- Confidence calibration chart (STS-weighted vs unweighted predictions)
- This is the screen you show the review panel to prove your thesis

### What This Requires (In Priority Order)

1. **Patient Registration UI** — A simple form. Name, age, chief complaint.
2. **Skin Image Upload + YOLO Inference** — Upload image, run YOLO, show result with confidence.
3. **Vitals Display with STS** — Already working (simulated). Keep it.
4. **OCR Prescription Flow** — Already working. Keep it.
5. **Doctor Dashboard** — Partially built. Needs integration of all the above.
6. **Firestore Schema** — Needs a clean redesign (see Section 6).

### What This Does NOT Require
- WebRTC video calls
- E2EE encryption
- Federated learning
- FHIR compliance
- Outbreak analytics
- Dynamic intake agents
- Doctor matching algorithms

---

## 6. Ideal Firebase Schema

```
firestore/
├── patients/
│   └── {patientId}/
│       ├── profile: { name, age, gender, chiefComplaint, createdAt }
│       ├── consultations/
│       │   └── {consultationId}/
│       │       ├── timestamp
│       │       ├── doctorId
│       │       ├── skinImage: { storageUrl, yoloResult, confidence }
│       │       ├── vitals: { hr, spo2, temp, stsScores: { hr_sts, spo2_sts, temp_sts } }
│       │       ├── prescription: { ... extracted fields ... }
│       │       ├── clinicalNotes
│       │       └── status: "completed" | "follow_up"
│       └── prescriptions/
│           └── {prescriptionId}/
│               ├── ... (your existing schema, this is fine)
│               └── audit_logs/
│
├── doctors/
│   └── {doctorId}/
│       ├── profile: { name, specialty, available }
│       └── activeConsultations: [ consultationId ]
│
├── sts_readings/       ← Already working. Keep it.
│   └── {readingId}/
│
└── processing_queue/   ← Already working. Keep it.
    └── {ticketId}/
```

> [!TIP]
> This is intentionally flat. Firestore charges per document read, not per query complexity. Nested subcollections are fine for audit logs but avoid deep nesting for frequently queried data.

---

## 7. What a Capstone Review Panel Would Criticize

1. **"Where is the evaluation?"** — You have no quantitative results. No accuracy numbers, no Brier scores, no ablation tables. Your 6-week plan says "Week 6: Results Tables" but you have no data pipeline to generate them.

2. **"Your README claims IEEE JBHI as a target journal. Where is the paper?"** — The `amtsa-paper-draft.md` file doesn't exist. Every paper section is "🔴 Not started."

3. **"Layer 1 is empty. You claim IoT integration but have no hardware code."** — The simulated vitals streamer is acceptable for a software capstone, but you need to explicitly state it's simulated, not pretend hardware exists.

4. **"How many of these modules actually work?"** — The answer is: OCR pipeline, vitals streaming, and Firestore writes. That's roughly 25% of what the README claims. A panel member who clones your repo and runs it will discover this in 5 minutes.

5. **"You have 4 team members but only one person's code seems to be in the repo."** — Based on the commit history and the `TODO(saurabh)` comments still in place, it appears that most of the actual implementation was done by one person (you). This is a team project concern.

6. **"What is your novel contribution?"** — STS is novel. Everything else is integration of existing tools. Make sure STS is front and center in your presentation. Don't bury it under 14 features.

---

## 8. What a Startup CTO Would Prioritize

If I were your CTO and this was a seed-stage product:

### Week 1 (Now): Make the core loop work end-to-end
- Patient walks in → Helper registers → Image uploaded → YOLO runs → Doctor sees result → Prescription written → Stored in DB
- This is the **one flow** that proves the product has value

### Week 2: Make it reliable
- Handle errors gracefully (bad images, network drops, model failures)
- Add basic auth (Firebase Auth, even anonymous auth is fine)
- Make the dashboard actually usable (not just functional)

### Week 3: Make it measurable
- Log everything needed for your evaluation
- Generate the ablation comparison data (STS on vs off)
- Build the results table that proves your thesis

### What I Would Never Prioritize
- Encryption, FHIR, federated learning, outbreak analytics, conference paper submissions, TURN servers, Sophgo TPU benchmarking

---

## 9. What a Healthcare Deployment Would Require

> [!WARNING]
> None of these are needed for your capstone. But you should know what's missing if you claim "healthcare deployment readiness" in your paper.

1. **Regulatory Clearance**: India's CDSCO requires Class B medical device certification for any CDSS. Your YOLO model making skin disease predictions is technically a CDSS.
2. **Clinical Validation**: Your model must be validated on an Indian population dataset, not just SCIN (which is US-sourced).
3. **Data Privacy**: DISHA (Digital Information Security in Healthcare Act) requires explicit consent, data localization, and breach notification.
4. **Liability Framework**: Who is liable if the AI misclassifies a melanoma as benign? The doctor? The software? The clinic?
5. **Connectivity**: Rural India has 2G-3G coverage. Your Firebase real-time listeners assume persistent internet. You need a true offline-first architecture, not just "Firestore caches locally."
6. **Language**: India has 22 official languages. Hindi alone doesn't cover rural South India. Your UI must support at least the local state language.
7. **Training**: Rural health workers need physical training sessions. You can't just deploy software.

---

## 10. Where Your Team Currently Stands

### Maturity Assessment

| Dimension | Score | Evidence |
|-----------|-------|----------|
| **Architecture Design** | 8/10 | The 5-layer model is sound. Separation of concerns is good. |
| **Implementation Completeness** | 2/10 | ~25% of claimed features exist. Layer 1 is empty. RAG is a skeleton. WebRTC is dead code. |
| **Working End-to-End Demo** | 3/10 | OCR + Vitals work independently. They don't connect into a single patient flow. |
| **Evaluation / Results** | 0/10 | Zero quantitative results. No ablation data. No accuracy numbers. |
| **Paper / Documentation** | 1/10 | README is polished. Paper draft doesn't exist. |
| **Team Velocity** | 2/10 | Week 1 tasks are undelivered. Most code appears to be from one contributor. |
| **Demo Readiness** | 2/10 | Can show vitals streaming and OCR separately. Cannot demo a patient flow. |

### Overall: You are at **Prototype Stage**, not **MVP Stage**

You have isolated working components but no integrated system. The gap between what your documentation claims and what your code delivers is dangerously wide.

---

## Recommended Implementation Order (38 Days)

### Phase 1: Integrate What Works (Days 1–10)

| Priority | Task | Owner | Output |
|----------|------|-------|--------|
| P0 | Build patient registration form (Helper view) | Hameed | React form → Firestore `patients/` |
| P0 | Integrate YOLO skin disease inference | Vijay | Python script that takes image → returns prediction + confidence |
| P0 | Connect skin image upload to YOLO (via daemon pattern) | Haseeb | Same architecture as OCR daemon, new queue |
| P0 | Unify Doctor Dashboard: vitals + skin result + OCR + patient info | Haseeb | Single screen showing all data for one patient |
| P1 | Fix Firebase Storage rules so uploads actually work | Haseeb | 5-minute fix in Firebase Console |

### Phase 2: Generate Evidence (Days 11–20)

| Priority | Task | Owner | Output |
|----------|------|-------|--------|
| P0 | Run YOLO on SCIN test set, record accuracy with and without STS weighting | Vijay | CSV with mAP/sensitivity/specificity |
| P0 | Run 20 simulated sensor sessions with varying degradation | Haseeb | STS calibration data |
| P0 | Build ablation comparison script (STS on vs off) | Haseeb + Vijay | Brier Score + ECE numbers |
| P1 | RAG pipeline: implement FAISS retrieval (even if basic) | Saurabh | Working Q&A with source attribution |
| P1 | Log 50+ RAG queries with confidence scores | Saurabh | `rag_query_log.jsonl` dataset |

### Phase 3: Write the Paper (Days 21–30)

| Priority | Task | Owner | Output |
|----------|------|-------|--------|
| P0 | Write Sections 1-3 (Intro, Related Work, Framework) | Haseeb + Saurabh | Paper draft |
| P0 | Write Section 5 (Experiments) with real numbers | Vijay + Saurabh | Results tables |
| P0 | Write Section 4 (Architecture) with honest scope | Hameed | Architecture section |
| P0 | Record 3-minute demo video | All | Video file |

### Phase 4: Polish and Defend (Days 31–38)

| Priority | Task | Owner | Output |
|----------|------|-------|--------|
| P0 | Clean up README to reflect actual state (not aspirational state) | Haseeb | Honest README |
| P0 | Prepare presentation slides | Hameed | Slide deck |
| P0 | Practice defense with anticipated hard questions | All | Rehearsal |
| P0 | Tag `v1.0.0-capstone` on main branch | Vijay | Git tag |

---

## Final Verdict

> [!IMPORTANT]
> **You have a genuinely interesting thesis (STS), one working pipeline (OCR), and a mountain of aspirational architecture.** The path to a strong capstone is not adding more features. It is ruthlessly cutting scope, connecting what works into one demo flow, and generating the quantitative evidence that proves your thesis. 
> 
> **Stop building new things. Start connecting existing things. Start measuring.**

Your STS concept is the kind of contribution that, if properly evaluated and documented, could genuinely be published. But only if you stop trying to also build WebRTC encryption, federated learning, FHIR compliance, outbreak analytics, and a conference paper submission simultaneously.

**Ship the 3-screen demo. Generate the ablation table. Write the paper. Defend.**

Everything else is noise.
