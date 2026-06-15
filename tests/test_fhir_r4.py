"""
Unit Tests for FHIR R4 Module — PHMDS 2.0
==========================================

Test Patient and Observation resources, validation, and schema.

Owner: Hameed
Run: pytest tests/test_fhir_r4.py -v
"""

import json
import logging
from datetime import date

import pytest

# Configure logging for tests
logging.basicConfig(level=logging.DEBUG)


class TestPatientResource:
    """Test Patient resource creation and validation"""

    def test_create_basic_patient(self):
        """Test creating a basic FHIR Patient"""
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        patient = PatientResource(
            name_given="Ramesh",
            name_family="Kumar",
            gender="male",
            birth_date=date(1990, 5, 15),
        )

        fhir = patient.to_fhir_dict(hash_pii=False)

        assert fhir["resourceType"] == "Patient"
        assert fhir["gender"] == "male"
        assert fhir["birthDate"] == "1990-05-15"
        assert len(fhir["name"]) == 1
        assert fhir["name"][0]["given"] == ["Ramesh"]
        assert fhir["name"][0]["family"] == "Kumar"

    def test_patient_with_abha_id(self):
        """Test creating Patient with ABHA ID"""
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        patient = PatientResource(
            name_given="Priya",
            name_family="Singh",
            gender="female",
            abha_id="14-1234-5678-9012",
        )

        fhir = patient.to_fhir_dict()

        assert len(fhir["identifier"]) == 1
        assert fhir["identifier"][0]["system"] == "https://abdm.gov.in/abha"
        assert fhir["identifier"][0]["value"] == "14-1234-5678-9012"

    def test_patient_with_contact_points(self):
        """Test creating Patient with phone and email"""
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        patient = PatientResource(
            name_given="Rajesh",
            name_family="Patil",
            gender="male",
            phone="+91-9876543210",
            email="rajesh@example.com",
        )

        fhir = patient.to_fhir_dict(hash_pii=False)

        assert len(fhir["telecom"]) == 2
        systems = {tp["system"] for tp in fhir["telecom"]}
        assert systems == {"phone", "email"}

    def test_patient_validation_success(self):
        """Test successful Patient validation"""
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        patient = PatientResource(
            name_given="Anita",
            name_family="Sharma",
            gender="female",
        )

        is_valid, error_msg = patient.validate()
        assert is_valid is True
        assert error_msg is None

    def test_patient_validation_missing_name(self):
        """Test Patient validation fails with missing name"""
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        patient = PatientResource(
            name_given="",
            name_family="",
            gender="male",
        )

        is_valid, error_msg = patient.validate()
        assert is_valid is False
        assert "name" in error_msg.lower()

    def test_patient_validation_invalid_gender(self):
        """Test Patient validation fails with invalid gender"""
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        patient = PatientResource(
            name_given="Test",
            name_family="Patient",
            gender="invalid_gender",
        )

        is_valid, error_msg = patient.validate()
        assert is_valid is False


class TestObservationResource:
    """Test Observation resource creation and validation"""

    def test_create_heart_rate_observation(self):
        """Test creating a heart rate Observation"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            ObservationResource,
        )

        obs = ObservationResource(
            patient_id="patient-123",
            vital_type="heart-rate",
            value=72,
            unit="bpm",
            sts_score=0.95,
        )

        fhir = obs.to_fhir_dict()

        assert fhir["resourceType"] == "Observation"
        assert fhir["status"] == "final"
        assert fhir["code"]["coding"][0]["code"] == "8867-4"  # LOINC code for HR
        assert fhir["valueQuantity"]["value"] == 72
        assert fhir["valueQuantity"]["unit"] == "bpm"
        assert fhir["extension"][0]["valueDecimal"] == 0.95  # STS score

    def test_create_temperature_observation(self):
        """Test creating a body temperature Observation"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            ObservationResource,
        )

        obs = ObservationResource(
            patient_id="patient-456",
            vital_type="body-temperature",
            value=37.5,
            unit="Cel",
            sts_score=0.88,
        )

        fhir = obs.to_fhir_dict()

        assert fhir["code"]["coding"][0]["code"] == "8310-5"  # LOINC for temp
        assert fhir["valueQuantity"]["value"] == 37.5

    def test_create_blood_pressure_observation(self):
        """Test creating a blood pressure Observation with components"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            BloodPressureReading,
            ObservationResource,
        )

        bp = BloodPressureReading(
            systolic_mmhg=130,
            diastolic_mmhg=85,
            sts_score=0.92,
        )

        obs = ObservationResource(
            patient_id="patient-789",
            vital_type="blood-pressure",
            sts_score=0.92,
            bp_reading=bp,
        )

        fhir = obs.to_fhir_dict()

        assert fhir["code"]["coding"][0]["code"] == "85354-9"  # LOINC for BP
        assert "component" in fhir
        assert len(fhir["component"]) == 2
        assert fhir["component"][0]["valueQuantity"]["value"] == 130
        assert fhir["component"][1]["valueQuantity"]["value"] == 85

    def test_observation_validation_success(self):
        """Test successful Observation validation"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            ObservationResource,
        )

        obs = ObservationResource(
            patient_id="patient-111",
            vital_type="heart-rate",
            value=75,
            unit="bpm",
            sts_score=0.90,
        )

        is_valid, error_msg = obs.validate()
        assert is_valid is True
        assert error_msg is None

    def test_observation_validation_invalid_sts(self):
        """Test Observation validation fails with invalid STS score"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            ObservationResource,
        )

        with pytest.raises(ValueError):
            ObservationResource(
                patient_id="patient-222",
                vital_type="heart-rate",
                value=80,
                unit="bpm",
                sts_score=1.5,  # Out of range!
            )

    def test_observation_invalid_vital_type(self):
        """Test Observation creation fails with invalid vital type"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            ObservationResource,
        )

        with pytest.raises(ValueError):
            ObservationResource(
                patient_id="patient-333",
                vital_type="invalid_vital",
                value=50,
                unit="units",
            )


class TestFHIRValidator:
    """Test FHIR R4 validation"""

    def test_validate_patient_success(self):
        """Test successful Patient validation"""
        from layer_3_trust_inference.fhir_r4.validator import FHIRValidator

        patient_dict = {
            "resourceType": "Patient",
            "id": "patient-123",
            "name": [
                {
                    "use": "official",
                    "given": ["John"],
                    "family": "Doe",
                }
            ],
            "gender": "male",
            "birthDate": "1990-01-15",
        }

        validator = FHIRValidator()
        is_valid, errors = validator.validate_patient(patient_dict)

        assert is_valid is True
        assert len(errors) == 0

    def test_validate_patient_missing_required_fields(self):
        """Test Patient validation fails with missing required fields"""
        from layer_3_trust_inference.fhir_r4.validator import FHIRValidator

        patient_dict = {
            "resourceType": "Patient",
            "id": "patient-456",
            # Missing name and gender!
        }

        validator = FHIRValidator()
        is_valid, errors = validator.validate_patient(patient_dict)

        assert is_valid is False
        assert len(errors) >= 2  # At least name and gender errors

    def test_validate_observation_success(self):
        """Test successful Observation validation"""
        from layer_3_trust_inference.fhir_r4.validator import FHIRValidator

        obs_dict = {
            "resourceType": "Observation",
            "id": "obs-123",
            "status": "final",
            "code": {
                "coding": [
                    {
                        "system": "http://loinc.org",
                        "code": "8867-4",
                    }
                ]
            },
            "subject": {"reference": "Patient/patient-123"},
            "effectiveDateTime": "2026-06-15T10:30:00Z",
            "valueQuantity": {
                "value": 72,
                "unit": "bpm",
            },
            "extension": [
                {
                    "url": "https://phmds.local/fhir/ext/sensor-trust-score",
                    "valueDecimal": 0.95,
                }
            ],
        }

        validator = FHIRValidator()
        is_valid, errors = validator.validate_observation(obs_dict)

        assert is_valid is True
        assert len(errors) == 0

    def test_validate_observation_invalid_sts(self):
        """Test Observation validation fails with invalid STS value"""
        from layer_3_trust_inference.fhir_r4.validator import FHIRValidator

        obs_dict = {
            "resourceType": "Observation",
            "id": "obs-456",
            "status": "final",
            "code": {"coding": [{"system": "http://loinc.org", "code": "8867-4"}]},
            "subject": {"reference": "Patient/patient-123"},
            "effectiveDateTime": "2026-06-15T10:30:00Z",
            "valueQuantity": {"value": 80, "unit": "bpm"},
            "extension": [
                {
                    "url": "https://phmds.local/fhir/ext/sensor-trust-score",
                    "valueDecimal": 1.5,  # Invalid: out of range!
                }
            ],
        }

        validator = FHIRValidator()
        is_valid, errors = validator.validate_observation(obs_dict)

        assert is_valid is False
        assert any("STS" in error or "valueDecimal" in error for error in errors)


class TestIntegration:
    """Integration tests: create Patient + Observations"""

    def test_patient_with_multiple_observations(self):
        """Test creating a Patient with multiple vital observations"""
        from layer_3_trust_inference.fhir_r4.resources.observation import (
            ObservationResource,
        )
        from layer_3_trust_inference.fhir_r4.resources.patient import PatientResource

        # Create patient
        patient = PatientResource(
            name_given="Priya",
            name_family="Desai",
            gender="female",
            birth_date=date(1992, 3, 10),
            abha_id="14-5555-5555-5555",
        )

        patient_fhir = patient.to_fhir_dict()
        patient_id = patient_fhir["id"]

        # Create multiple observations
        vitals = [
            ("heart-rate", 78, "bpm", 0.95),
            ("body-temperature", 37.2, "Cel", 0.88),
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
            obs_fhir = obs.to_fhir_dict()
            observations.append(obs_fhir)

        # Verify
        assert patient_fhir["gender"] == "female"
        assert len(patient_fhir["identifier"]) == 1
        assert len(observations) == 2
        assert all(obs["subject"]["reference"] == f"Patient/{patient_id}"
                  for obs in observations)
        assert all(obs["extension"][0]["valueDecimal"] > 0
                  for obs in observations)


if __name__ == "__main__":
    pytest.main([__file__, "-v", "--tb=short"])
