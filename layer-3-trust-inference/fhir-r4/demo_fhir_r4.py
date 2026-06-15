#!/usr/bin/env python3
"""
FHIR R4 Module Demo — PHMDS 2.0
================================

Demonstrates the complete FHIR R4 workflow:
1. Create Patient resource
2. Create Observation resources (vitals) with Sensor Trust Scores
3. Validate resources
4. (Optional) Write to Firestore

Run: python demo_fhir_r4.py

Author: Hameed
"""

import json
import logging
import sys
from datetime import date
from pathlib import Path

# Add parent directories to path for imports
sys.path.insert(0, str(Path(__file__).parent.parent.parent))

# Configure logging
logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s | %(name)s | %(levelname)s | %(message)s",
)
logger = logging.getLogger(__name__)


def demo_patient_creation():
    """Demo 1: Create Patient resource"""
    logger.info("=" * 70)
    logger.info("DEMO 1: Creating Patient Resource")
    logger.info("=" * 70)

    from resources.patient import PatientResource

    # Create a patient
    patient = PatientResource(
        name_given="Ramesh",
        name_family="Kumar",
        gender="male",
        birth_date=date(1988, 7, 22),
        abha_id="14-1234-5678-9012",
        phone="+91-9876543210",
        email="ramesh.kumar@example.com",
    )

    # Validate
    is_valid, error_msg = patient.validate()
    logger.info(f"✓ Patient validation: {is_valid}")
    if error_msg:
        logger.error(f"  Error: {error_msg}")
        return None

    # Convert to FHIR
    fhir_dict = patient.to_fhir_dict(hash_pii=False)
    logger.info(f"✓ Generated FHIR Patient resource (ID: {fhir_dict['id']})")
    logger.info(f"  - Name: {fhir_dict['name'][0]['given'][0]} {fhir_dict['name'][0]['family']}")
    logger.info(f"  - Gender: {fhir_dict['gender']}")
    logger.info(f"  - Birth Date: {fhir_dict['birthDate']}")
    logger.info(f"  - ABHA ID: {fhir_dict['identifier'][0]['value']}")
    logger.info(f"  - Contact Points: {len(fhir_dict['telecom'])} (phone, email)")

    # Pretty print
    print("\nFHIR Patient JSON:")
    print(json.dumps(fhir_dict, indent=2))

    return fhir_dict


def demo_observations_creation(patient_fhir):
    """Demo 2: Create Observation resources with vitals and STS scores"""
    logger.info("\n" + "=" * 70)
    logger.info("DEMO 2: Creating Observation Resources (Vitals with STS)")
    logger.info("=" * 70)

    from resources.observation import (
        BloodPressureReading,
        ObservationResource,
    )

    patient_id = patient_fhir["id"]
    observations = []

    # Create heart rate observation
    obs_hr = ObservationResource(
        patient_id=patient_id,
        vital_type="heart-rate",
        value=72,
        unit="bpm",
        sts_score=0.95,  # Excellent sensor reliability
    )
    is_valid, error_msg = obs_hr.validate()
    logger.info(f"✓ Heart Rate observation (STS=0.95): {is_valid}")
    obs_hr_fhir = obs_hr.to_fhir_dict()
    observations.append(obs_hr_fhir)

    # Create temperature observation (with lower STS = degraded sensor)
    obs_temp = ObservationResource(
        patient_id=patient_id,
        vital_type="body-temperature",
        value=37.2,
        unit="Cel",
        sts_score=0.65,  # Sensor degrading (high noise)
    )
    is_valid, error_msg = obs_temp.validate()
    logger.info(f"✓ Body Temperature observation (STS=0.65): {is_valid}")
    obs_temp_fhir = obs_temp.to_fhir_dict()
    observations.append(obs_temp_fhir)

    # Create blood pressure observation (with components)
    bp_reading = BloodPressureReading(
        systolic_mmhg=130,
        diastolic_mmhg=85,
        sts_score=0.92,
    )
    obs_bp = ObservationResource(
        patient_id=patient_id,
        vital_type="blood-pressure",
        sts_score=0.92,  # High reliability multimodal sensor
        bp_reading=bp_reading,
    )
    is_valid, error_msg = obs_bp.validate()
    logger.info(f"✓ Blood Pressure observation (STS=0.92): {is_valid}")
    obs_bp_fhir = obs_bp.to_fhir_dict()
    observations.append(obs_bp_fhir)

    # Create oxygen saturation observation (with missing STS - fallback behavior)
    obs_o2 = ObservationResource(
        patient_id=patient_id,
        vital_type="oxygen-saturation",
        value=98,
        unit="%",
        sts_score=0.88,
    )
    is_valid, error_msg = obs_o2.validate()
    logger.info(f"✓ Oxygen Saturation observation (STS=0.88): {is_valid}")
    obs_o2_fhir = obs_o2.to_fhir_dict()
    observations.append(obs_o2_fhir)

    logger.info(f"\n✓ Created {len(observations)} vital observations")

    # Show AMTSA innovation: STS attached to each observation
    print("\nAMTSA Innovation: STS Scores on Observations")
    print("-" * 70)
    for obs in observations:
        vital_code = obs["code"]["coding"][0]["code"]
        sts_score = obs["extension"][0]["valueDecimal"]
        logger.info(f"  Vital {vital_code}: STS = {sts_score}")

    # Pretty print first observation
    print("\nExample: Heart Rate Observation with STS Extension")
    print(json.dumps(observations[0], indent=2))

    return observations


def demo_validation():
    """Demo 3: Validate resources against FHIR R4 schema"""
    logger.info("\n" + "=" * 70)
    logger.info("DEMO 3: FHIR R4 Validation")
    logger.info("=" * 70)

    from validator import FHIRValidator

    validator = FHIRValidator(strict_mode=True)

    # Valid Patient
    valid_patient = {
        "resourceType": "Patient",
        "id": "pat-valid-123",
        "name": [{"given": ["John"], "family": "Doe"}],
        "gender": "male",
    }

    is_valid, errors = validator.validate_patient(valid_patient)
    logger.info(f"✓ Valid Patient resource: {is_valid} (errors: {len(errors)})")

    # Invalid Patient (missing gender)
    invalid_patient = {
        "resourceType": "Patient",
        "id": "pat-invalid-456",
        "name": [{"given": ["Jane"], "family": "Smith"}],
        # Missing gender!
    }

    is_valid, errors = validator.validate_patient(invalid_patient)
    logger.info(f"✗ Invalid Patient resource: {is_valid}")
    for error in errors:
        logger.info(f"  - {error}")

    # Valid Observation with STS
    valid_obs = {
        "resourceType": "Observation",
        "id": "obs-valid-789",
        "status": "final",
        "code": {"coding": [{"system": "http://loinc.org", "code": "8867-4"}]},
        "subject": {"reference": "Patient/pat-valid-123"},
        "effectiveDateTime": "2026-06-15T10:30:00Z",
        "valueQuantity": {"value": 75, "unit": "bpm"},
        "extension": [
            {
                "url": "https://phmds.local/fhir/ext/sensor-trust-score",
                "valueDecimal": 0.95,
            }
        ],
    }

    is_valid, errors = validator.validate_observation(valid_obs)
    logger.info(f"✓ Valid Observation (with STS): {is_valid} (errors: {len(errors)})")

    # Invalid Observation (STS out of range)
    invalid_obs = {
        "resourceType": "Observation",
        "id": "obs-invalid-101",
        "status": "final",
        "code": {"coding": [{"system": "http://loinc.org", "code": "8867-4"}]},
        "subject": {"reference": "Patient/pat-valid-123"},
        "effectiveDateTime": "2026-06-15T10:30:00Z",
        "valueQuantity": {"value": 80, "unit": "bpm"},
        "extension": [
            {
                "url": "https://phmds.local/fhir/ext/sensor-trust-score",
                "valueDecimal": 1.5,  # INVALID: > 1.0!
            }
        ],
    }

    is_valid, errors = validator.validate_observation(invalid_obs)
    logger.info(f"✗ Invalid Observation (bad STS): {is_valid}")
    for error in errors:
        logger.info(f"  - {error}")


def demo_firestore_integration(patient_fhir, observations):
    """Demo 4: (Optional) Write to Firestore"""
    logger.info("\n" + "=" * 70)
    logger.info("DEMO 4: Firestore Integration (Optional)")
    logger.info("=" * 70)

    try:
        from firestore_integration import FirestoreClient
    except ImportError:
        logger.warning("firebase-admin not installed. Skipping Firestore demo.")
        logger.info("Install with: pip install firebase-admin")
        return

    try:
        # Initialize Firestore client
        fs_client = FirestoreClient(region="asia-south1")

        # Write Patient
        success, error_msg = fs_client.write_patient(patient_fhir)
        if success:
            logger.info(f"✓ Wrote Patient to Firestore: {patient_fhir['id']}")
        else:
            logger.error(f"✗ Failed to write Patient: {error_msg}")

        # Write Observations
        patient_id = patient_fhir["id"]
        for i, obs in enumerate(observations):
            success, error_msg = fs_client.write_observation(obs, patient_id)
            if success:
                logger.info(f"  ✓ Observation {i+1}: {obs['id']}")
            else:
                logger.error(f"  ✗ Observation {i+1}: {error_msg}")

        # Read back Patient
        logger.info("\nReading Patient back from Firestore...")
        patient_read = fs_client.read_patient(patient_id)
        if patient_read:
            logger.info(f"✓ Read Patient: {patient_read['id']}")
            logger.info(f"  - Gender: {patient_read['gender']}")

        # Read all observations
        logger.info("Reading Observations back from Firestore...")
        obs_read = fs_client.read_observations_for_patient(patient_id)
        logger.info(f"✓ Read {len(obs_read)} observations")

    except Exception as e:
        logger.error(f"Firestore integration demo failed: {e}")
        logger.info("(This is expected if Firebase credentials are not configured)")


def main():
    """Run complete demo"""
    logger.info("\n")
    logger.info("╔══════════════════════════════════════════════════════════════════╗")
    logger.info("║                   FHIR R4 Module Demo — PHMDS 2.0                 ║")
    logger.info("║                                                                  ║")
    logger.info("║  Creating Patient + Observation resources with AMTSA STS scores  ║")
    logger.info("╚══════════════════════════════════════════════════════════════════╝")
    logger.info("\n")

    # Run demos
    patient_fhir = demo_patient_creation()
    if patient_fhir:
        observations = demo_observations_creation(patient_fhir)
        demo_validation()
        demo_firestore_integration(patient_fhir, observations)

    logger.info("\n" + "=" * 70)
    logger.info("Demo Complete!")
    logger.info("=" * 70)
    logger.info("\nNext Steps:")
    logger.info("1. Review the FHIR module structure: layer-3-trust-inference/fhir-r4/")
    logger.info("2. Run tests: pytest tests/test_fhir_r4.py -v")
    logger.info("3. Configure Firebase credentials for Firestore integration")
    logger.info("4. Integrate into dashboard code (Week 1+ tasks)")
    logger.info("\n")


if __name__ == "__main__":
    main()
