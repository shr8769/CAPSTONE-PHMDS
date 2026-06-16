# PHMDS REPOSITORY GOVERNANCE RULES
**Status:** ACTIVE | **Version:** 1.0 (LOCKED)

## 1. Ownership Model
There is exactly ONE strict ownership model. No cross-ownership modifications allowed.

| Domain | Owner | Scope |
|--------|-------|-------|
| Edge AI, YOLO, IoT, STS | **Vijay** | `services/skin_inference/`, `services/vitals/` |
| OCR, WebRTC, Firebase, Integration | **Haseeb** | `services/ocr/`, `services/webrtc/`, `infrastructure/` |
| RAG, Clinical Assistant, Knowledge | **Saurabh**| `services/clinical_assistant/` |
| UI/UX, Doctor/Patient Dashboards | **Hameed** | `apps/doctor-dashboard/`, `apps/patient-dashboard/` |

## 2. Folder Responsibilities
- `apps/`: Frontend React applications (Next.js/Vite) consuming Firestore data.
- `services/`: Isolated Python/JS backend services running AI/ML or networking tasks.
- `infrastructure/`: System orchestration (Daemon) and Firebase configuration (Rules/Indexes).
- `docs/`: Governance, architecture truth, and paper drafts.

## 3. Integration Contracts
Teams MUST NOT integrate via direct API calls or direct code imports.
**Integration must exclusively occur via Firestore Queues.**
1. Component A writes to a specific Firestore Queue.
2. The Daemon routes the ticket.
3. Component B executes and writes the result back to Firestore.

## 4. Branching Strategy & Review
- Branch naming: `feature/<owner>/<feature-name>` (e.g., `feature/haseeb/webrtc-signaling`).
- `main` branch is PROTECTED.
- **Review Process:** 1 Approval required. The designated Owner of a directory must approve any PR touching their files.
