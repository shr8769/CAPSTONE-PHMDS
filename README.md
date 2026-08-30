# PHMDS — Primary Healthcare Medical Decision Support System
## Tele-Dermatology Clinical Doctor Workstation

This repository contains the **PHMDS (Primary Healthcare Medical Decision Support System)** Tele-Dermatology portal. The doctor-side interface has been upgraded into an authentic, hospital-grade clinical workstation compliant with ABDM/DISHA tele-consultation workflows.

---

## 🏗️ Architecture & Layout Overview

The updated doctor portal (`src/components/Doctorportal.tsx`) implements a **3-column clinical workstation design**:

```
┌────────────────────────┬──────────────────────────────────────────┬────────────────────────┐
│  LEFT SIDEBAR          │  CENTER MAIN CONSOLE                     │  RIGHT SIDEBAR         │
│  (Triage & EHR Chart)  │  (AI Lesion Cam & Tele-Derm Viewport)    │  (Workspace Modules)   │
│                        │                                          │                        │
│  • Active Patient EMR  │  • Top HUD: Zoom (1x/2x/4x), Grid,       │  • Module 1:           │
│    - Demographics      │    Vascular Contrast, Freeze Frame       │    Patient Vitals      │
│    - Vital signs chip  │  • Central Viewport: AI YOLOv8 Bounding  │    (IoT Biometrics)    │
│    - Symptoms & tags   │    Box Detection & Macro Lesion Canvas   │                        │
│                        │  • Picture-in-Picture Patient Stream     │  • Module 2:           │
│  • Triage Queue        │  • Bottom Telemetry:                     │    Prescription & OCR  │
│    - Priority filter   │    - Differential Diagnosis Likelihood   │    (Handwritten Scan)  │
│    - Live incoming     │    - ABCDE Melanoma Screening Matrix     │                        │
│    - Accept / Reject   │    - ICD-10 Coding (L20.9, etc.)         │  • Module 3:           │
│                        │                                          │    Real Video Stream   │
│  • Historical Visits   │  *(Swaps dynamically when right cards    │    (WebRTC Studio)     │
│    - Past consults     │    are clicked)*                         │                        │
└────────────────────────┴──────────────────────────────────────────┴────────────────────────┘
```

---

## 🛠️ Summary of Recent Updates & New Components

| Component / File | Purpose & Features Added |
| :--- | :--- |
| **`src/components/Doctorportal.tsx`** | Complete clinical workstation overhaul, responsive 3-column triage/HUD/workspace layout, Firebase real-time sync listeners, encounter timer, and session controls. |
| **`src/components/PatientVitalsView.tsx`** | Real-time patient biometrics & IoT monitor featuring 4-channel metric cards (HR, $\text{SpO}_2$, NIBP, Core Temp), animated ECG plethysmograph waveform, and sensor trust integrity rating. |
| **`src/components/DoctorRMCPanel.tsx`** | Registered Medical Certificate generator for official statutory leave, medical fitness, and hospital referral memos with direct PDF export. |
| **`src/index.css`** | Custom clinical UI animation utilities (`animate-scan-line`, `animate-panel-expand`, `doctor-sidebar` custom scrollbars). |

---

## 📌 Developer Guide: Code Sections Requiring Backend / Hardware Integration

The frontend UI and state management are ready. When connecting real hardware, camera feeds, and ML backends, refer to the following code locations:

### 1. 📷 AI Camera Feed Integration (Patient Tele-Camera & YOLO Model)
* **File**: `src/components/Doctorportal.tsx`
* **Current State**: Simulates real-time YOLOv8 bounding box annotations (`Eczematous Plaque - 88.4%`), macro lesion zoom levels, and ABCDE screening criteria over a synthetic dermatology canvas.
* **Where to Change**:
  - Locate `<div className="w-[85%] h-[80%] ...">` in `Doctorportal.tsx`.
  - Replace the canvas element with your `<video>` element or `<AIStream>` WebRTC component connected to the patient's mobile/dermatoscope camera stream.
  - Bind the dynamic bounding box coordinates (`top`, `left`, `width`, `height`) and label confidence to your real YOLO inference WebSocket/API response.

### 2. 🫀 Patient Vitals & IoT Sensor Telemetry Integration
* **File**: `src/components/PatientVitalsView.tsx` and `src/utils/firebase.ts`
* **Current State**: Real-time Firestore listener via `listenToVitalsFromFirebase(sessionId, callback)` with automated baseline physiological fluctuation.
* **Where to Change**:
  - In `PatientVitalsView.tsx`, ensure your physical IoT edge device (e.g. ESP32, MAX30102 pulse oximeter, MLX90614 infrared temperature sensor) writes continuous payloads to the Firestore collection `sessions/{sessionId}/vitals` or MQTT broker.
  - The expected schema for real-time vitals:
    ```typescript
    interface Vitals {
      heartRate: number;       // e.g. 74 (BPM)
      spo2: number;            // e.g. 99 (%)
      temperature: number;     // e.g. 98.6 (°F)
      systolic?: number;       // e.g. 120 (mmHg)
      diastolic?: number;      // e.g. 80 (mmHg)
      heartRateSTS?: number;   // 0.0 to 1.0 (Sensor Trust Score)
      timestamp?: number;      // Epoch ms
    }
    ```

### 3. 📝 OCR Prescription Scanner Integration
* **File**: `src/components/Doctorportal.tsx` (under `handleOcrFileUpload`)
* **Current State**: Provides a full drag-and-drop file uploader with live scanning animation and mock structured extraction output into medicine cards.
* **Where to Change**:
  - In `handleOcrFileUpload(e)`: Replace the `setTimeout` mock extraction with your actual OCR backend endpoint (e.g., Google Cloud Vision API, Tesseract OCR, or custom TrOCR/PyTorch microservice).
  - Post the uploaded `File` / Base64 image payload to your OCR API and set the resulting parsed array into `setExtractedMedicines([...])`:
    ```typescript
    // Example backend connection:
    const formData = new FormData();
    formData.append("prescription_image", file);
    const response = await fetch("/api/ocr/extract-rx", { method: "POST", body: formData });
    const data = await response.json();
    setExtractedMedicines(data.medicines);
    ```

---

## 🚀 Running Locally

1. **Install Dependencies**:
   ```bash
   npm install
   ```
2. **Environment Variables**:
   Ensure `.env` exists in root with your Firebase credentials:
   ```env
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.firebasestorage.app
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```
3. **Start Dev Server**:
   ```bash
   npm run dev
   ```
4. Access the Doctor Portal at: **`http://localhost:5173/doctor`** (Sign in with UID code `DR-4192`).

---

## Clinical RAG on the hosted doctor portal

Firebase Hosting cannot run Streamlit or FAISS. The doctor chatbot (`RAGBotPopup`) talks to `/api/chat`:

1. **Production (same Firebase project)** — Hosting rewrites `/health` and `/api/**` to Cloud Function `ragapi` (Habif chunks + Groq). Requires Blaze.
2. **Fallback** — If the function is down, the browser calls Groq directly using `VITE_GROQ_API_KEY` (same key OCR already uses). The bot still answers on the live portal.
3. **Local** — `python services/clinical_assistant/server.py` on port 8000 (optional Docker: `docker compose up rag-api`).

```bash
# 1. Put GROQ_API_KEY and VITE_GROQ_API_KEY in .env
# 2. Production builds must NOT point VITE_RAG_API_URL at localhost
npm run build
firebase deploy --only functions,hosting
```

The function predeploy step exports the vectorstore into `functions/data/chunks.json` (not a public Hosting URL).

### Local Python API

```bash
python services/clinical_assistant/server.py
```

### Local Docker

```bash
docker compose up --build rag-api
```

### Optional Cloud Run instead of Functions

```bash
docker build -f services/clinical_assistant/Dockerfile -t gcr.io/YOUR_GCP_PROJECT/phmds-rag .
docker push gcr.io/YOUR_GCP_PROJECT/phmds-rag
gcloud run deploy phmds-rag --image gcr.io/YOUR_GCP_PROJECT/phmds-rag --region us-central1 --memory 2Gi --allow-unauthenticated --set-env-vars GROQ_API_KEY=YOUR_KEY
```

Then set `VITE_RAG_API_URL` to the Cloud Run URL **before** `npm run build`.
