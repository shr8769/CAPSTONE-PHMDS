# PHMDS 2.0 — 6-Week Research Plan

**Deadline:** July 24, 2026 (internal: July 15, 2026)  
**Paper target:** IEEE JBHI — "AMTSA: Adaptive Multimodal Triage with Sensor-Degradation Awareness"

---

## Research Hypothesis (Falsifiable)

> In low-resource rural IoT telemedicine deployments, explicitly modeling per-sensor reliability as an input feature to the diagnostic pipeline improves diagnostic confidence calibration — measured by Brier Score and Expected Calibration Error (ECE) — by a statistically significant margin (p < 0.05, paired Wilcoxon test) compared to a baseline system that treats all sensor output as ground truth.

---

## Minimum Dataset Requirements for Paper Submission

| Dataset | Size | Responsible | Deadline |
|---|---|---|---|
| rPPG subjects (Fitzpatrick 3-6, varied lighting) | 20 subjects | Saurabh + Vijay | Week 3 |
| SCIN test set (skin conditions, 5 classes) | existing | Vijay | Week 1 |
| STS sensor sessions (varied degradation conditions) | 20 sessions | Haseeb | Week 3 |
| RAG query log (annotated by doctor) | 100 queries | Saurabh | Week 4 |
| Drug interaction test set (from pharmacist) | 50 prescriptions | Hameed | Week 4 |

---

## Minimum Ablation Requirements

All three ablation conditions must be tested and documented:

1. **STS only** — STS weighting active, AQG disabled, RAG gating disabled
2. **AQG only** — AQG active, STS disabled, RAG gating disabled  
3. **Full AMTSA** — All three active

Set via environment variables: `STS_ENABLED`, `AQG_ENABLED`, `RAG_CONFIDENCE_GATING_ENABLED`

---

## Paper Sections & Owners

| Section | Owner | Draft Due | Status |
|---|---|---|---|
| Abstract | Haseeb | Week 5 | 🔴 Not started |
| 1. Introduction | Haseeb | Week 4 | 🔴 Not started |
| 2. Related Work | Saurabh | Week 4 | 🔴 Not started |
| 3. AMTSA Framework | Haseeb + Saurabh | Week 4 | 🔴 Not started |
| 4. System Architecture | Hameed | Week 4 | 🔴 Not started |
| 5. Experiments | Vijay + Saurabh | Week 5 | 🔴 Not started |
| 6. Results | Vijay | Week 6 | 🔴 Not started |
| 7. Discussion | Haseeb | Week 6 | 🔴 Not started |
| 8. Conclusion | Haseeb | Week 6 | 🔴 Not started |
| References | All | Week 6 | 🔴 Not started |

Paper draft lives in: `docs/research/amtsa-paper-draft.md` (Overleaf sync TBD)

---

## Key Papers to Cite (Related Work)

### IoT Telemedicine
- Jiang et al., "IoT-Based Remote Patient Monitoring," IEEE IoTJ 2021
- Bhatt et al., "Telemedicine in Rural India," Lancet Digital Health 2022
- eSanjeevani technical reports (NIC India)

### rPPG
- De Haan & Jeanne, "Robust Pulse Rate From Chrominance-Based rPPG," IEEE TBME 2013 (CHROM)
- Wang et al., "Algorithmic Principles of Remote PPG," IEEE TBME 2017 (POS)
- rPPG-toolbox (CVPR 2023)

### Edge AI Quantization
- Nagel et al., "Data-Free Quantization," CVPR 2020
- Sophgo BM1684X documentation

### RAG for Medical Q&A
- Singhal et al., "Large Language Models Encode Clinical Knowledge," Nature 2023 (Med-PaLM)
- Lewis et al., "Retrieval-Augmented Generation," NeurIPS 2020

### Federated Learning
- McMahan et al., "Communication-Efficient Learning," AISTATS 2017 (FedAvg)
- Beutel et al., "Flower: A Friendly Federated Learning Framework," 2020

### Sensor Reliability / Uncertainty
- Gal & Ghahramani, "Dropout as a Bayesian Approximation," ICML 2016
- Lakshminarayanan et al., "Simple and Scalable Predictive Uncertainty Estimation," NeurIPS 2017
