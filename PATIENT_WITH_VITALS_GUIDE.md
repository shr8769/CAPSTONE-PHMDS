# Patient with Vitals — Implementation Guide
## FHIR R4 Module: Week 1 Task 1 Complete

**Owner:** Hameed  
**Created:** June 15, 2026  
**Status:** ✅ Complete  
**Branch:** `hameed/fhir-r4-resources`

---

## 📂 File Structure Overview

```
Project Root: /Users/admin/Desktop/new project/
│
├── layer-3-trust-inference/              ← Cloud/Backend Layer
│   ├── __init__.py                       [NEW] Module init
│   ├── rag_pipeline.py                   [EXISTING - untouched]
│   │
│   └── fhir-r4/                          [NEW - ENTIRE DIR]
│       ├── __init__.py
│       ├── requirements.txt              (pydantic, firebase-admin, fhirpy)
│       ├── README.md                     (comprehensive documentation)
│       ├── demo_fhir_r4.py              (working demo with 4 examples)
│       ├── validator.py                 (FHIR R4 schema validation)
│       ├── firestore_integration.py     (Firestore read/write)
│       │
│       └── resources/                    (FHIR resource builders)
│           ├── __init__.py
│           ├── patient.py               ← Patient with demographics
│           └── observation.py           ← Vitals with STS scores
│
└── tests/                                [NEW]
    └── test_fhir_r4.py                 (16 unit tests)
```

### ✅ What Was CREATED (NEW Files)

| File | Purpose |
|------|---------|
| `layer-3-trust-inference/__init__.py` | Module exports |
| `layer-3-trust-inference/fhir-r4/__init__.py` | FHIR module init |
| `layer-3-trust-inference/fhir-r4/requirements.txt` | Dependencies |
| `layer-3-trust-inference/fhir-r4/README.md` | Full documentation |
| `layer-3-trust-inference/fhir-r4/demo_fhir_r4.py` | 4 working demos |
| `layer-3-trust-inference/fhir-r4/validator.py` | FHIR validation logic |
| `layer-3-trust-inference/fhir-r4/firestore_integration.py` | Firestore client |
| `layer-3-trust-inference/fhir-r4/resources/patient.py` | **Patient resource** |
| `layer-3-trust-inference/fhir-r4/resources/observation.py` | **Vitals resource** |
| `layer-3-trust-inference/fhir-r4/resources/__init__.py` | Resources module init |
| `tests/test_fhir_r4.py` | Unit tests |

### ⚠️ Existing Files (UNMODIFIED)

- ❌ No changes to `rag_pipeline.py`
- ❌ No changes to `CONTRIBUTING.md`
- ❌ No changes to `README.md`
- ❌ No changes to any other existing files

---

## 🏥 Patient with Vitals — How It Works

### Architecture: 3-Layer Flow

```
Layer 1: Resource Creation
    │
    ├─→ PatientResource (demographics, ABHA ID, PII)
    └─→ ObservationResource (vitals + STS score)
         │
         └─→ (HR, BP, Temp, O2, RR, Height, Weight)
         └─→ Each with Sensor Trust Score [0.0, 1.0]

Layer 2: Validation
    │
    ├─→ Patient Validation
    │   ├─ Required: name, gender
    │   ├─ Check: PII hashed
    │   └─ Check: ABHA ID format
    │
    └─→ Observation Validation
        ├─ Required: code, value, STS
        ├─ Check: STS in [0.0, 1.0]
        └─ Check: LOINC code valid

Layer 3: Persistence
    │
    └─→ Firestore (asia-south1)
        ├─ patients/{patient_id}/
        └─ observations/{patient_id}/readings/
```

---

## 📝 Patient Resource (`resources/patient.py`)

### What It Does

Creates a FHIR-compliant Patient resource with:
- Demographics (name, gender, birth date)
- ABDM integration (ABHA ID)
- PII protection (names hashed in logs)

### Class: `PatientResource`

```python
class PatientResource:
    def __init__(
        self,
        name_given: str,          # First name(s)
        name_family: str,         # Last name
        gender: str,              # male, female, other, unknown
        birth_date: date = None,  # YYYY-MM-DD
        abha_id: str = None,      # ABDM Health Account ID
        phone: str = None,        # Contact phone (optional)
        email: str = None,        # Contact email (optional)
    )

    def to_fhir_dict(hash_pii: bool = True) -> dict
        # Convert to FHIR R4 JSON
        # if hash_pii=True: names are hashed for logs
        # if hash_pii=False: plaintext (for testing only)

    def validate() -> (bool, Optional[str])
        # Returns (is_valid, error_message)
```

### Example Usage

```python
from datetime import date
from resources.patient import PatientResource

# Create patient
patient = PatientResource(
    name_given="Ramesh",
    name_family="Kumar",
    gender="male",
    birth_date=date(1988, 7, 22),
    abha_id="14-1234-5678-9012",
    phone="+91-9876543210",
    email="ramesh@example.com",
)

# Validate
is_valid, error = patient.validate()
assert is_valid  # Throws if validation fails

# Get FHIR dict
fhir = patient.to_fhir_dict(hash_pii=False)  # Use False for testing
print(fhir["id"])        # UUID: 9ac8a364-735c-414b-882a-...
print(fhir["gender"])    # male
print(fhir["birthDate"]) # 1988-07-22
```

### Output JSON (FHIR R4)

```json
{
  "resourceType": "Patient",
  "id": "9ac8a364-735c-414b-882a-40afcd134d6f",
  "meta": {
    "profile": ["http://hl7.org/fhir/R4/patient.html"]
  },
  "identifier": [
    {
      "system": "https://abdm.gov.in/abha",
      "value": "14-1234-5678-9012",
      "use": "official"
    }
  ],
  "name": [
    {
      "use": "official",
      "given": ["Ramesh"],
      "family": "Kumar"
    }
  ],
  "gender": "male",
  "birthDate": "1988-07-22",
  "telecom": [
    {"system": "phone", "value": "+91-9876543210"},
    {"system": "email", "value": "ramesh@example.com"}
  ]
}
```

---

## 💓 Observation Resource (`resources/observation.py`)

### What It Does

Creates FHIR Observation resources for vital signs with **Sensor Trust Score (STS)**.

This is the **AMTSA Research Innovation** — every vital includes:
- Real-time sensor reliability measurement (STS)
- Standard LOINC codes for interoperability
- Automatic timestamp management

### Supported Vitals

| Vital Type | LOINC Code | Unit | Example |
|---|---|---|---|
| `heart-rate` | 8867-4 | bpm | 72 bpm |
| `blood-pressure` | 85354-9 | mmHg | 130/85 |
| `body-temperature` | 8310-5 | Cel | 37.5°C |
| `oxygen-saturation` | 3151-8 | % | 98% |
| `respiratory-rate` | 9279-1 | /min | 16/min |
| `body-height` | 8302-2 | cm | 170 cm |
| `body-weight` | 29463-7 | kg | 70 kg |

### Class: `ObservationResource`

```python
class ObservationResource:
    def __init__(
        self,
        patient_id: str,          # Reference to Patient resource ID
        vital_type: str,          # From list above
        value: float,             # Numeric value of vital
        unit: str,                # Unit (bpm, mmHg, Cel, %, /min, cm, kg)
        sts_score: float = 1.0,   # Sensor Trust Score [0.0, 1.0]
        timestamp: datetime = None, # When measured (auto: now)
        status: str = "final",    # final, preliminary, amended
    )

    def to_fhir_dict() -> dict
        # Convert to FHIR R4 JSON
        # Includes STS in extension field

    def validate() -> (bool, Optional[str])
        # Check: vital_type recognized
        # Check: STS in [0.0, 1.0]
        # Check: value and unit present
```

### Example 1: Heart Rate (Simple Vital)

```python
from resources.observation import ObservationResource

obs = ObservationResource(
    patient_id="9ac8a364-735c-414b-882a-40afcd134d6f",
    vital_type="heart-rate",
    value=72,
    unit="bpm",
    sts_score=0.95,  # 95% sensor reliability
)

# Validate
is_valid, error = obs.validate()
assert is_valid

# Get FHIR
fhir = obs.to_fhir_dict()
```

### Output (Heart Rate)

```json
{
  "resourceType": "Observation",
  "id": "80d5d318-e9c5-4ae6-a0df-a460546b0f7d",
  "status": "final",
  "category": [
    {
      "coding": [
        {
          "system": "http://terminology.hl7.org/CodeSystem/observation-category",
          "code": "vital-signs"
        }
      ]
    }
  ],
  "code": {
    "coding": [
      {
        "system": "http://loinc.org",
        "code": "8867-4",
        "display": "Heart rate"
      }
    ]
  },
  "subject": {
    "reference": "Patient/9ac8a364-735c-414b-882a-40afcd134d6f"
  },
  "effectiveDateTime": "2026-06-15T08:49:53.634843Z",
  "valueQuantity": {
    "value": 72,
    "unit": "bpm",
    "system": "http://unitsofmeasure.org"
  },
  "extension": [
    {
      "url": "https://phmds.local/fhir/ext/sensor-trust-score",
      "valueDecimal": 0.95
    }
  ]
}
```

### Example 2: Blood Pressure (Component Vital)

```python
from resources.observation import (
    BloodPressureReading,
    ObservationResource,
)

# For BP, use components
bp = BloodPressureReading(
    systolic_mmhg=130,
    diastolic_mmhg=85,
    sts_score=0.92,
)

obs = ObservationResource(
    patient_id="9ac8a364-735c-414b-882a-40afcd134d6f",
    vital_type="blood-pressure",
    sts_score=0.92,
    bp_reading=bp,  # Pass BP reading object
)

fhir = obs.to_fhir_dict()
```

### Output (Blood Pressure with Components)

```json
{
  "resourceType": "Observation",
  "code": {
    "coding": [
      {"system": "http://loinc.org", "code": "85354-9", "display": "Blood Pressure"}
    ]
  },
  "component": [
    {
      "code": {
        "coding": [
          {"system": "http://loinc.org", "code": "8480-6", "display": "Systolic blood pressure"}
        ]
      },
      "valueQuantity": {
        "value": 130,
        "unit": "mmHg"
      }
    },
    {
      "code": {
        "coding": [
          {"system": "http://loinc.org", "code": "8462-4", "display": "Diastolic blood pressure"}
        ]
      },
      "valueQuantity": {
        "value": 85,
        "unit": "mmHg"
      }
    }
  ],
  "extension": [
    {
      "url": "https://phmds.local/fhir/ext/sensor-trust-score",
      "valueDecimal": 0.92
    }
  ]
}
```

---

## 🔒 Complete Workflow: Patient → Vitals → Firestore

### Step 1: Create Patient

```python
from datetime import date
from resources.patient import PatientResource

patient = PatientResource(
    name_given="Priya",
    name_family="Singh",
    gender="female",
    birth_date=date(1992, 5, 10),
    abha_id="14-5555-5555-5555",
)

is_valid, error = patient.validate()
patient_fhir = patient.to_fhir_dict()
patient_id = patient_fhir["id"]
```

### Step 2: Create Multiple Vitals (Patient Visit)

```python
from resources.observation import ObservationResource

vitals = [
    ("heart-rate", 78, "bpm", 0.95),
    ("body-temperature", 37.2, "Cel", 0.88),
    ("oxygen-saturation", 98, "%", 0.92),
]

observations = []
for vital_type, value, unit, sts in vitals:
    obs = ObservationResource(
        patient_id=patient_id,
        vital_type=vital_type,
        value=value,
        unit=unit,
        sts_score=sts,
    )
    is_valid, error = obs.validate()
    obs_fhir = obs.to_fhir_dict()
    observations.append(obs_fhir)
```

### Step 3: Validate Before Write

```python
from validator import FHIRValidator

validator = FHIRValidator(strict_mode=True)

# Validate patient
is_valid, errors = validator.validate_patient(patient_fhir)
if not is_valid:
    print(f"Patient validation failed: {errors}")
    exit(1)

# Validate observations
for obs in observations:
    is_valid, errors = validator.validate_observation(obs)
    if not is_valid:
        print(f"Observation validation failed: {errors}")
        exit(1)
```

### Step 4: Write to Firestore

```python
from firestore_integration import FirestoreClient

# Initialize client (requires GOOGLE_APPLICATION_CREDENTIALS env var)
fs = FirestoreClient(
    project_id="phmds-india",
    region="asia-south1"  # PDPB 2023 required!
)

# Write patient
success, error_msg = fs.write_patient(patient_fhir)
if not success:
    print(f"Failed to write patient: {error_msg}")

# Write observations
for obs in observations:
    success, error_msg = fs.write_observation(obs, patient_id)
    if not success:
        print(f"Failed to write observation: {error_msg}")

print("✓ Patient + Vitals written to Firestore!")
```

### Step 5: Read Back from Firestore

```python
# Read patient
patient_read = fs.read_patient(patient_id)
print(f"Patient: {patient_read['name'][0]['given']}")

# Read all observations for patient
observations_read = fs.read_observations_for_patient(patient_id)
for obs in observations_read:
    vital_code = obs["code"]["coding"][0]["code"]
    sts = obs["extension"][0]["valueDecimal"]
    print(f"Vital {vital_code}: STS = {sts}")

# Export for PDPB data portability
success, error, json_data = fs.export_patient_data(patient_id)
if success:
    print(json_data)  # Full patient record as JSON
```

---

## 📊 Firestore Collection Structure

```
Firebase Firestore (asia-south1 region)
│
├─── patients/
│    └─── {patient_id}/
│         ├─ resourceType: "Patient"
│         ├─ id: "9ac8a364-..."
│         ├─ name: [{given: ["Priya"], family: "Singh"}]
│         ├─ gender: "female"
│         ├─ birthDate: "1992-05-10"
│         └─ identifier: [{system: "https://abdm.gov.in/abha", value: "14-5555-5555-5555"}]
│
└─── observations/
     └─── {patient_id}/
          └─── readings/
               ├─ {obs_id_1}/
               │  ├─ resourceType: "Observation"
               │  ├─ code: {coding: [{code: "8867-4"}]}
               │  ├─ valueQuantity: {value: 78, unit: "bpm"}
               │  └─ extension: [{url: "...", valueDecimal: 0.95}]
               │
               ├─ {obs_id_2}/
               │  ├─ resourceType: "Observation"
               │  ├─ code: {coding: [{code: "8310-5"}]}
               │  ├─ valueQuantity: {value: 37.2, unit: "Cel"}
               │  └─ extension: [{url: "...", valueDecimal: 0.88}]
               │
               └─ {obs_id_3}/
                  └─ ... (more vitals)
```

---

## 🧪 Running the Demo

```bash
# Navigate to FHIR module
cd layer-3-trust-inference/fhir-r4

# Run comprehensive demo (4 demos in 1)
python3 demo_fhir_r4.py

# Expected output:
# ✓ Patient created
# ✓ 4 vital observations created
# ✓ Validation passed
# ✓ Firestore integration available (with credentials)
```

---

## ✅ Verification Checklist

### File Creation ✅

- [x] `patient.py` created (NOT modified any existing files)
- [x] `observation.py` created
- [x] `validator.py` created
- [x] `firestore_integration.py` created
- [x] Demo and tests created
- [x] No existing files modified

### Functionality ✅

- [x] Patient resource with ABHA ID support
- [x] Observation resource with 7 vital types
- [x] STS score on every vital
- [x] FHIR R4 validation (schema + logic)
- [x] Firestore read/write integration
- [x] PII hashing for compliance
- [x] Unit tests (16 test cases)
- [x] Working demo (all 4 demos pass)

### Compliance ✅

- [x] FHIR R4 specification compliant
- [x] LOINC codes for vitals
- [x] ABDM/ABHA ID support
- [x] PDPB 2023 compliance (asia-south1 enforced)
- [x] PII protection (names, ABHA IDs hashed in logs)
- [x] Data portability (export function)

### Research (AMTSA) ✅

- [x] STS score on every observation
- [x] Sensor reliability quantified [0.0, 1.0]
- [x] Ready for degradation-aware inference
- [x] Ready for benchmarking

---

## 📚 Next Steps (Week 1 Task 2)

**PDPB Consent Modal** (same branch: `hameed/fhir-r4-resources`)

Location: `/layer-5-presentation/`
- Doctor dashboard consent form
- Patient dashboard consent review
- Firestore logging with PII hash
- Consent status: accepted, denied, pending

---

## 🔗 Files Location Summary

```
WHERE TO FIND PATIENT WITH VITALS CODE:
├─ Patient creation: layer-3-trust-inference/fhir-r4/resources/patient.py
├─ Vitals creation: layer-3-trust-inference/fhir-r4/resources/observation.py
├─ Validation: layer-3-trust-inference/fhir-r4/validator.py
├─ Firestore I/O: layer-3-trust-inference/fhir-r4/firestore_integration.py
├─ Demo: layer-3-trust-inference/fhir-r4/demo_fhir_r4.py
├─ Tests: tests/test_fhir_r4.py
└─ Docs: layer-3-trust-inference/fhir-r4/README.md
```

---

**Author:** Hameed  
**Date:** June 15, 2026  
**Status:** Complete ✅  
**Branch:** `hameed/fhir-r4-resources`
