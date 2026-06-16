# PHMDS — Team Work Division & Repository Cleanup Plan

> **Team:** Haseeb (Lead) · Vijay · Saurabh · Hameed  
> **Deadline:** July 24, 2026  
> **Repo:** `github.com/shr8769/CAPSTONE-PHMDS` (branch: `main`)  
> **Rule:** Everyone reads this entire document before touching any code.

---

## Section 0 — Current Repo State (READ THIS FIRST)

This is what actually exists right now. Every file. No fiction.

### What WORKS (tested, runs, produces real output)

| File | What It Does | Owner |
|------|-------------|-------|
| `layer-2-edge-ai/sensor_trust_score.py` | Computes STS from raw sensor signal (SNR + dropout). Novel contribution. | Haseeb |
| `layer-2-edge-ai/vitals_streamer.py` | Simulates IoT sensors, injects noise, streams to Firestore. | Haseeb |
| `layer-3-trust-inference/robust_prescription_parser.py` | Orchestrates the full OCR pipeline (image → structured JSON). | Haseeb |
| `layer-3-trust-inference/agents/ocr_stage.py` | Dual-engine OCR (PaddleOCR + EasyOCR) with cross-validation. | Haseeb |
| `layer-3-trust-inference/agents/cleanup_stage.py` | Medical text fuzzy matching against drug lexicon. | Haseeb |
| `layer-3-trust-inference/agents/parser_stage.py` | Regex grammar parser extracting (medicine, strength, frequency). | Haseeb |
| `layer-3-trust-inference/agents/confidence_engine.py` | Aggregate confidence from OCR + cleanup + parser scores. | Haseeb |
| `layer-3-trust-inference/agents/validator.py` | Routes low-confidence to `manual_review` status. | Haseeb |
| `layer-3-trust-inference/agents/llm_extractor.py` | Gemini 1.5 Flash fallback for messy prescriptions. Caps confidence at 0.6. | Haseeb |
| `layer-3-trust-inference/firestore_writer.py` | Writes to `patients/{id}/prescriptions/` + immutable audit logs. | Haseeb |
| `layer-3-trust-inference/scripts/firestore_daemon.py` | Background worker: listens to `processing_queue`, downloads images, runs pipeline. | Haseeb |
| `layer-4-cloud/sts_logger.py` | Writes STS readings to Firestore `sts_readings` collection. | Haseeb |
| `layer-5-presentation/doctor-dashboard/src/App.jsx` | React dashboard with vitals cards + upload + review queue. | Haseeb |
| `layer-5-presentation/doctor-dashboard/src/components/VitalsCard.jsx` | Displays HR/SpO2 with STS badge. | Haseeb |
| `layer-5-presentation/doctor-dashboard/src/components/UploadPrescription.jsx` | Upload to Firebase Storage + create queue ticket. (Blocked by Storage rules) | Haseeb |
| `layer-5-presentation/doctor-dashboard/src/components/HumanReviewQueue.jsx` | Live Firestore listener for `manual_review` prescriptions. | Haseeb |

### What is MOCK / SKELETON (code exists but doesn't do real work)

| File | Problem | Action Needed |
|------|---------|---------------|
| `layer-3-trust-inference/agents/image_quality_gate.py` | Always returns `"good"`. Never actually checks blur/skew. | **Saurabh:** Implement real Laplacian blur detection. |
| `layer-3-trust-inference/agents/interaction_checker.py` | Hardcodes exactly 1 drug pair ("Dolo" + "Enzoflam"). | **Saurabh:** Expand to 20+ rules from a JSON file. |
| `layer-3-trust-inference/rag_pipeline.py` | 269 lines. Every function is `NotImplementedError`. | **Archive.** Move to `docs/archive/`. Not demo-able. |
| `scripts/benchmarks/yolo_quantization_benchmark.py` | All core functions are `NotImplementedError`. | **Vijay:** Implement or archive. |

### What is DEAD CODE (written but never imported or used anywhere)

| File | Problem | Action |
|------|---------|--------|
| `layer-4-cloud/firebase_webrtc_signaling.js` | WebRTC signaling. Never imported by any React component. TURN URL is placeholder. | **Archive** → `docs/archive/` |
| `layer-4-cloud/e2ee_sframe.js` | AES-GCM encryption for WebRTC streams. Never imported. | **Archive** → `docs/archive/` |

### What is JUNK (should not be in the repo at all)

| File | Action |
|------|--------|
| `layer-1-perception/` (empty directory) | **Delete** |
| `test_paddle.py` | **Delete** |
| `test_read_firebase.py` | **Delete** |
| `test_out.txt` | **Delete** |
| `Screenshot 2026-06-16 105252.png` | **Move** → `data/test_images/` |
| `Screenshot 2026-06-16 114905.png` | **Move** → `data/test_images/` |
| `desktop.ini` | **Delete** + add to `.gitignore` |
| `package.json` (root, 55 bytes) | **Delete** (stray file; dashboard has its own) |
| `package-lock.json` (root) | **Delete** |
| `node_modules/` (root) | **Delete** (dashboard has its own) |

### What is REFERENCE (useful but not code)

| File | Status |
|------|--------|
| `PHMDS_Brutal_Research_Critique_Redesign_Blueprint.pdf` | **Move** → `docs/reference/` |
| `docs/research/6-week-plan.md` | **Rewrite** to reflect actual plan |
| `.env.example` | **Keep** but update env var list |

---

## Section 1 — Repo Cleanup (HASEEB DOES THIS FIRST)

> [!IMPORTANT]
> **Haseeb executes ALL of these steps BEFORE anyone else starts working.** This is a one-time cleanup. Once pushed, everyone does `git pull` and starts from the clean state.

### Step 1: Delete junk files
```bash
# From repo root
rm -f test_paddle.py test_read_firebase.py test_out.txt desktop.ini
rm -f package.json package-lock.json
rm -rf node_modules/   # root-level only, NOT the dashboard one
rmdir layer-1-perception   # empty directory
```

### Step 2: Organize test images
```bash
mkdir -p data/test_images
mv "Screenshot 2026-06-16 105252.png" data/test_images/prescription_sample_1.png
mv "Screenshot 2026-06-16 114905.png" data/test_images/prescription_sample_2.png
```

### Step 3: Archive dead code (preserve, don't delete)
```bash
mkdir -p docs/archive
mv layer-3-trust-inference/rag_pipeline.py docs/archive/rag_pipeline.py
mv layer-4-cloud/firebase_webrtc_signaling.js docs/archive/firebase_webrtc_signaling.js
mv layer-4-cloud/e2ee_sframe.js docs/archive/e2ee_sframe.js
mv PHMDS_Brutal_Research_Critique_Redesign_Blueprint.pdf docs/reference/
```

### Step 4: Create directories for new work
```bash
# Vijay's YOLO service
mkdir -p layer-3-trust-inference/agents/skin_inference
mkdir -p layer-3-trust-inference/agents/skin_inference/models

# Evaluation directory
mkdir -p evaluation/results

# Data directories
mkdir -p data/test_images
mkdir -p data/scin_test_set
```

### Step 5: Update .gitignore
Add these lines:
```
desktop.ini
data/test_images/*.png
data/scin_test_set/
layer-3-trust-inference/agents/skin_inference/models/
*.pt
*.onnx
```

### Step 6: Commit and push
```bash
git add -A
git commit -m "Repo cleanup: remove junk, archive dead code, organize structure"
git push
```

### Step 7: Tell the team
Message in group chat:
> "Repo cleaned up. Everyone do `git pull`. Read the WORK_DIVISION.md before starting anything. Your branch names and file locations are listed there."

---

## Section 2 — Branching Strategy

```
main                    ← stable, demo-ready
  ├── vijay/yolo        ← Vijay's YOLO integration
  ├── saurabh/evaluate  ← Saurabh's Evaluation & Dataset work
  ├── hameed/dashboard  ← Hameed's frontend work
  └── haseeb/integrate  ← Haseeb's OCR and integration work
```

**Rules:**
1. Create your branch: `git checkout -b yourname/branch`
2. Push to your branch: `git push -u origin yourname/branch`
3. When done, open a Pull Request targeting `main`
4. At least 1 other team member reviews before merge
5. **NEVER push directly to `main`** (except Haseeb for the initial cleanup)

---

## Section 3 — Work Division by Person

---

### 🔵 VIJAY — AI/ML Lead

**Branch:** `vijay/yolo`

**Your Job:** Make YOLO skin disease detection work and produce the accuracy numbers for the paper.

#### Task 1: Create YOLO inference service
**File:** `layer-3-trust-inference/agents/skin_inference/yolo_inference.py`  
**What to build:**
```python
class SkinInferenceService:
    def __init__(self, model_path="models/yolo11n.pt"):
        # Load YOLO model using ultralytics
        
    def predict(self, image_path: str) -> dict:
        # Run inference on a skin image
        # Return:
        # {
        #   "prediction": "eczema",        # top predicted class
        #   "confidence": 0.78,            # confidence score [0-1]
        #   "all_classes": [               # all predictions ranked
        #     {"class": "eczema", "confidence": 0.78},
        #     {"class": "psoriasis", "confidence": 0.12},
        #   ],
        #   "inference_time_ms": 45.2
        # }
```

**Acceptance criteria:**
- [ ] `python yolo_inference.py --image test.jpg` prints a JSON result
- [ ] Works on SCIN test set images
- [ ] Model weights are in `.gitignore` (do NOT commit .pt files)

#### Task 2: Create YOLO evaluation script
**File:** `evaluation/evaluate_yolo.py`  
**What to build:**
- Load all images from `data/scin_test_set/`
- Run YOLO on each
- Compute per-class accuracy, sensitivity, specificity
- Output results to `evaluation/results/yolo_results.csv`

**Acceptance criteria:**
- [ ] CSV file with real numbers exists
- [ ] At least 5 skin condition classes evaluated

#### Task 3: STS Ablation evaluation
**File:** `evaluation/evaluate_sts_ablation.py`  
**What to build:**
- Run YOLO predictions twice: once with STS weighting, once without
- Compare Brier Scores and ECE (Expected Calibration Error)
- Output to `evaluation/results/ablation_results.csv`

**Acceptance criteria:**
- [ ] Table showing measurable difference between STS-weighted and unweighted predictions
- [ ] This table goes directly into Section 5 of the paper

#### Task 4: Paper sections
**Files:** `docs/research/paper-sections/section5_experiments.md`, `section6_results.md`

**Deadline breakdown:**
| Task | Deadline |
|------|----------|
| YOLO inference service | Day 3 (June 19) |
| YOLO evaluation CSV | Day 10 (June 26) |
| STS ablation evaluation | Day 18 (July 4) |
| Paper sections 5-6 | Day 30 (July 16) |

---

### 🟢 SAURABH — Evaluation & Datasets Lead

**Branch:** `saurabh/evaluate`

**Your Job:** Build the evaluation datasets, run the final metrics for the paper, and build the pre-processing gates (Image Quality, Drug Interactions).

#### Task 1: Implement real image quality gate
**File:** `layer-3-trust-inference/agents/image_quality_gate.py`  
**What to build:**
```python
import cv2

class ImageQualityGate:
    def evaluate(self, image_path: str) -> dict:
        # 1. Load image with cv2.imread()
        # 2. Compute Laplacian variance for blur detection
        #    laplacian_var = cv2.Laplacian(gray, cv2.CV_64F).var()
        #    if laplacian_var < 100: status = "bad", issues.append("blurry")
        # 3. Check image dimensions (too small = bad)
        # 4. Check contrast (std deviation of grayscale)
        # Return same dict format as current mock
```

**Acceptance criteria:**
- [ ] Blurry images are rejected with `status: "bad"`
- [ ] Clear images pass with `status: "good"`
- [ ] Test with at least 5 blurry and 5 clear images

#### Task 2: Expand drug interaction checker
**File:** `layer-3-trust-inference/agents/interaction_checker.py`  
**New file:** `layer-3-trust-inference/data/drug_interactions.json`  
**What to build:**
- Create a JSON file with 20+ common Indian prescription drug interaction rules
- Load from JSON instead of hardcoding
- Each rule: `{"drug_a": "...", "drug_b": "...", "severity": "high|medium", "warning": "..."}`

**Acceptance criteria:**
- [ ] `interaction_checker.py` loads rules from JSON
- [ ] At least 20 drug interaction pairs documented
- [ ] Covers NSAID combinations, antibiotic conflicts, common Indian brands

#### Task 3: Build OCR evaluation gold set
**Directory:** `layer-3-trust-inference/data/gold_set/`  
**What to build:**
- Collect 20 real prescription images (from the team or public domain)
- For each image, create a ground truth JSON:
  ```
  gold_set/
    img_001.jpg
    img_001_truth.json  ← {"medicines": [{"name": "Augmentin", "strength": "625mg", ...}]}
    img_002.jpg
    img_002_truth.json
    ...
  ```

**Acceptance criteria:**
- [ ] 20 image+truth pairs exist
- [ ] Truth JSONs match the pipeline's output schema

#### Task 4: Run OCR pipeline evaluation
**File:** `evaluation/evaluate_ocr_pipeline.py`  
**What to build:**
- Load all images from `gold_set/`
- Run `robust_prescription_parser.py` on each
- Compare extracted output vs ground truth
- Compute: extraction accuracy, "silently wrong" count, "correctly flagged" count
- Output to `evaluation/results/ocr_results.csv`

**Acceptance criteria:**
- [ ] "Silently wrong" count is documented (ideally 0)
- [ ] Results table ready for paper

#### Task 5: Paper sections
**Files:** `docs/research/paper-sections/section2_related_work.md`

**Deadline breakdown:**
| Task | Deadline |
|------|----------|
| Image quality gate (real) | Day 3 (June 19) |
| Drug interaction JSON + checker | Day 5 (June 21) |
| Gold set (20 images + truths) | Day 10 (June 26) |
| OCR evaluation script + results | Day 16 (July 2) |
| Paper section 2 | Day 28 (July 14) |

---

### 🟠 HAMEED — Frontend Lead

**Branch:** `hameed/dashboard`

**Your Job:** Build the two frontend screens that make the demo work.

#### Task 1: Patient Registration Form (Helper View)
**File:** `layer-5-presentation/doctor-dashboard/src/pages/HelperView.jsx`  
**What to build:**
- A form with fields: Name, Age, Gender, Chief Complaint (dropdown or free text)
- On submit: write to Firestore `patients/{generatedId}/profile`
- After submit: show options to "Upload Skin Image" and "Upload Prescription"
- Reuse existing `UploadPrescription.jsx` component
- Create new image upload for skin images (similar pattern, different queue type)

**Acceptance criteria:**
- [ ] Fill form → click submit → document appears in Firestore `patients/` collection
- [ ] Can upload skin image after registration
- [ ] Clean, professional UI (not just a raw form)

#### Task 2: Unified Doctor Dashboard
**File:** `layer-5-presentation/doctor-dashboard/src/pages/DoctorDashboard.jsx`  
**What to build:**
One screen with 4 panels:
1. **Patient Summary** (top) — name, age, complaint, loaded from Firestore
2. **Skin Image + AI Result** (left) — uploaded image + YOLO prediction + confidence score
3. **Vitals + STS** (right) — existing VitalsCard components, already working
4. **Prescription** (bottom) — existing HumanReviewQueue or PrescriptionCard showing extracted meds

**Acceptance criteria:**
- [ ] All 4 panels render on one screen
- [ ] Data loads from Firestore (not hardcoded)
- [ ] YOLO result displays as "Possible: {class} ({confidence}%)" — never says "Diagnosed"
- [ ] Responsive layout that doesn't break on laptop screens

#### Task 3: Skin Result Display Component
**File:** `layer-5-presentation/doctor-dashboard/src/components/SkinResult.jsx`  
**What to build:**
- Shows the uploaded skin image
- Shows YOLO prediction with confidence bar
- Label always says "AI Suggestion" or "Possible" — NEVER "Diagnosis"
- If confidence < 60%: show warning "Low confidence — clinical judgment required"

**Acceptance criteria:**
- [ ] Renders correctly with test data
- [ ] Safety language is correct (no "diagnosis" anywhere)

#### Task 4: Extract shared Firebase config
**File:** `layer-5-presentation/doctor-dashboard/src/firebase.js`  
**What to build:**
- Extract the Firebase config + `initializeApp` from `App.jsx` into a shared module
- All components import `db`, `storage` from this file instead of initializing their own

**Acceptance criteria:**
- [ ] Single source of truth for Firebase config
- [ ] No duplicate `initializeApp()` calls across components

#### Task 5: Paper sections + Slides
**Files:** `docs/research/paper-sections/section4_architecture.md`, presentation slides

**Deadline breakdown:**
| Task | Deadline |
|------|----------|
| Firebase config extraction | Day 1 (June 17) |
| Patient Registration Form | Day 4 (June 20) |
| SkinResult component | Day 6 (June 22) |
| Unified Doctor Dashboard | Day 8 (June 24) |
| Paper section 4 | Day 28 (July 14) |
| Presentation slides | Day 34 (July 20) |

---

### 🔴 HASEEB — OCR & Integration Lead

**Branch:** `haseeb/integrate`

**Your Job:** Own the core OCR pipeline, connect everyone's work together via the Daemon, write the core paper sections, record the demo.

#### Task 1: Repo cleanup (Section 1 above)
Do this FIRST, before anyone starts.

#### Task 2: Extend daemon for skin inference
**File:** `layer-3-trust-inference/scripts/firestore_daemon.py`  
**What to build:**
- When a queue ticket has `type: "skin"`, route to Vijay's `SkinInferenceService`
- Write result back to `patients/{id}/consultations/{id}/skinResult`
- When ticket has `type: "prescription"`, route to existing OCR pipeline (already working)

**Depends on:** Vijay's `yolo_inference.py` being done (Day 3)

#### Task 3: Fix Firebase Storage rules
- Go to Firebase Console → Storage → Rules
- Set `allow read, write: if true;` for demo
- This unblocks the frontend uploads

#### Task 4: STS evaluation data
**File:** `evaluation/evaluate_sts_calibration.py`  
**What to build:**
- Run `vitals_streamer.py` for 20 sessions with varying degradation
- Log STS scores vs actual noise level
- Show that STS correctly tracks sensor quality

#### Task 5: Integration testing
- Once Vijay, Saurabh, and Hameed submit PRs, merge and test full flow:
  1. Register patient (Hameed's HelperView)
  2. Upload skin image → YOLO result appears (Vijay's service + Hameed's SkinResult)
  3. Upload prescription → OCR extraction appears (existing pipeline)
  4. Vitals stream with STS (existing)
  5. Doctor reviews everything on one screen (Hameed's DoctorDashboard)

#### Task 6: Paper + Demo
- Write Sections 1, 3, 7, 8 (Abstract, Intro, Framework, Discussion, Conclusion)
- Record 3-minute demo video
- Final README rewrite

**Deadline breakdown:**
| Task | Deadline |
|------|----------|
| Repo cleanup + push | Day 1 (June 16 — TODAY) |
| Fix Firebase Storage rules | Day 1 (June 16 — TODAY) |
| Extend daemon for skin queue | Day 5 (June 21) |
| STS evaluation data | Day 18 (July 4) |
| Integration testing | Day 16-20 (July 2-6) |
| Paper sections 1,3,7,8 | Day 32 (July 18) |
| Demo video | Day 34 (July 20) |
| README rewrite + tag v1.0.0 | Day 37 (July 23) |

---

## Section 4 — What Each Person Does NOT Touch

> [!WARNING]
> This is as important as knowing what to build. Stepping on each other's code wastes days.

| Person | DO NOT TOUCH |
|--------|-------------|
| **Vijay** | Dashboard components, Firestore daemon, OCR pipeline agents |
| **Saurabh** | Dashboard components, YOLO code, vitals streamer, core OCR models |
| **Hameed** | Python backend code, YOLO models, OCR pipeline agents |
| **Haseeb** | YOLO model training, evaluation gold set creation, related work paper section |

**If you need something from another person's domain, create a GitHub Issue and tag them.** Do not modify their files directly.

---

## Section 5 — Shared Contracts (API Agreements)

These are the JSON formats that connect everyone's code. Agree on these BEFORE building.

### Skin Inference Result (Vijay → Haseeb → Hameed)
```json
{
  "prediction": "eczema",
  "confidence": 0.78,
  "all_classes": [
    {"class": "eczema", "confidence": 0.78},
    {"class": "psoriasis", "confidence": 0.12}
  ],
  "inference_time_ms": 45.2
}
```

### Processing Queue Ticket (Hameed → Haseeb)
```json
{
  "patient_id": "abc123",
  "image_url": "https://firebasestorage...",
  "storage_path": "uploads/abc123/timestamp_file.jpg",
  "type": "skin",
  "status": "pending",
  "timestamp": "<server timestamp>"
}
```
> The `type` field is NEW. Values: `"skin"` or `"prescription"`. Hameed must set this when uploading.

### Patient Profile (Hameed → Firestore)
```json
{
  "name": "John Doe",
  "age": 35,
  "gender": "male",
  "chiefComplaint": "Skin rash on left arm",
  "createdAt": "<server timestamp>"
}
```
> Stored at: `patients/{generatedId}/profile`

### Consultation Record (Haseeb → Firestore → Hameed)
```json
{
  "doctorId": "test-doctor-001",
  "skinResult": { "prediction": "...", "confidence": 0.78 },
  "vitals": { "hr": 75, "spo2": 98, "sts_scores": { "hr": 0.92, "spo2": 0.95 } },
  "prescription": { "...existing OCR output..." },
  "status": "completed",
  "timestamp": "<server timestamp>"
}
```
> Stored at: `patients/{patientId}/consultations/{consultationId}`

---

## Section 6 — Timeline Overview

```
         June 16        June 22        June 28        July 4         July 10        July 16        July 22    July 24
           │               │               │              │               │              │              │         │
  ─────────┼───────────────┼───────────────┼──────────────┼───────────────┼──────────────┼──────────────┼─────────┤
           │   PHASE 1     │   PHASE 2     │   PHASE 3   │   PHASE 3    │   PHASE 4   │   PHASE 4   │  FREEZE │
           │  Foundation   │  Integration  │  Evaluation  │  Evaluation  │    Paper    │    Paper    │         │
           │               │               │              │               │   + Slides  │   + Demo    │ DEFENSE │
           │               │               │              │               │              │              │         │
  Haseeb:  │ Cleanup+Fix   │ Wire daemon   │ STS eval     │ Integration  │ Sec 1,3     │ Sec 7,8     │ README  │
  Vijay:   │ YOLO service  │ YOLO eval     │ Ablation     │ Ablation     │ Sec 5,6     │ Review      │ Tag     │
  Saurabh: │ ImgGate+Drugs │ Gold set      │ OCR eval     │ OCR eval     │ Sec 2       │ Review      │         │
  Hameed:  │ Firebase+Form │ Dashboard     │ Polish UI    │ Polish UI    │ Sec 4       │ Slides      │ Slides  │
```

---

## Section 7 — Definition of Done (For the Capstone Demo)

The capstone is **successful** if, during the live defense, we can demonstrate:

1. ✅ Helper opens the app, registers a patient (name, age, complaint)
2. ✅ Helper uploads a skin image from their phone/camera
3. ✅ Within seconds, the Doctor Dashboard shows:
   - Patient summary
   - Uploaded skin image + YOLO prediction ("Possible: Eczema, 78%")
   - Live vitals with STS trust badges (simulated is fine)
4. ✅ Doctor writes/uploads a prescription
5. ✅ OCR pipeline extracts structured data (medicine, dosage, frequency)
6. ✅ If confidence is low, prescription appears in Human Review Queue
7. ✅ Doctor clicks "Sign Off" to approve
8. ✅ Everything is stored in Firestore with immutable audit logs
9. ✅ We can show an ablation table: STS-weighted vs unweighted predictions
10. ✅ We can show the "silently wrong" count is 0 on our gold set

**That's it. That's the entire demo. No WebRTC. No federated learning. No FHIR. No encryption.**

If this flow works flawlessly and the numbers are real, you will pass.
