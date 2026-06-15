"""
FHIR R4 Observation Resource — PHMDS 2.0
=========================================

Implements FHIR R4 Observation resource for vital signs and sensor readings.
Captures vitals with Sensor Trust Score (STS) for degradation-aware inference.

Owner: Hameed
Research context: AMTSA Section 3.1 — Sensor Trust Score attached to observations.
Reference: FHIR R4 Observation resource
           https://www.hl7.org/fhir/R4/observation.html
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from datetime import datetime
from typing import Optional
from uuid import uuid4

logger = logging.getLogger(__name__)

# Standard LOINC codes for vital signs (FHIR R4 recommended)
VITAL_CODES = {
    "blood-pressure": "85354-9",
    "heart-rate": "8867-4",
    "body-temperature": "8310-5",
    "oxygen-saturation": "3151-8",
    "respiratory-rate": "9279-1",
    "body-height": "8302-2",
    "body-weight": "29463-7",
}


@dataclass
class VitalValue:
    """Single vital sign reading with unit"""

    value: float
    unit: str  # e.g., "mmHg", "bpm", "Cel", "%", "/min"
    system: str = "http://unitsofmeasure.org"  # UCUM system

    def to_fhir(self) -> dict:
        """Convert to FHIR Quantity"""
        return {
            "value": self.value,
            "unit": self.unit,
            "system": self.system,
        }


@dataclass
class BloodPressureReading:
    """
    Blood Pressure (BP) reading with systolic and diastolic.
    FHIR convention: systolic is first component, diastolic is second.
    """

    systolic_mmhg: float  # Systolic BP in mmHg
    diastolic_mmhg: float  # Diastolic BP in mmHg
    sts_score: float  # Sensor Trust Score [0.0, 1.0]

    def to_fhir_component(self) -> dict:
        """
        Convert to FHIR Observation with BP components.

        Returns FHIR structure with systolic and diastolic as components.
        """
        return {
            "component": [
                {
                    "code": {
                        "coding": [
                            {
                                "system": "http://loinc.org",
                                "code": "8480-6",  # Systolic BP
                                "display": "Systolic blood pressure",
                            }
                        ]
                    },
                    "valueQuantity": {
                        "value": self.systolic_mmhg,
                        "unit": "mmHg",
                        "system": "http://unitsofmeasure.org",
                    },
                    "interpretation": self._interpret_systolic(),
                },
                {
                    "code": {
                        "coding": [
                            {
                                "system": "http://loinc.org",
                                "code": "8462-4",  # Diastolic BP
                                "display": "Diastolic blood pressure",
                            }
                        ]
                    },
                    "valueQuantity": {
                        "value": self.diastolic_mmhg,
                        "unit": "mmHg",
                        "system": "http://unitsofmeasure.org",
                    },
                    "interpretation": self._interpret_diastolic(),
                },
            ]
        }

    def _interpret_systolic(self) -> list[dict]:
        """
        FHIR Interpretation for systolic BP.
        Based on WHO guidelines: Normal <120, Elevated 120-129, High >=130
        """
        if self.systolic_mmhg < 120:
            return [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", "code": "N"}]}]
        elif self.systolic_mmhg < 130:
            return [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", "code": "H"}]}]
        else:
            return [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", "code": "H"}]}]

    def _interpret_diastolic(self) -> list[dict]:
        """FHIR Interpretation for diastolic BP."""
        if self.diastolic_mmhg < 80:
            return [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", "code": "N"}]}]
        else:
            return [{"coding": [{"system": "http://terminology.hl7.org/CodeSystem/v3-ObservationInterpretation", "code": "H"}]}]


class ObservationResource:
    """
    FHIR R4 Observation Resource Builder.

    Constructs vital sign observations with:
    - LOINC codes for standardization
    - Sensor Trust Score (STS) for degradation awareness
    - Timestamp of measurement
    - Reference to Patient resource
    - Status (final, preliminary, amended, etc.)

    AMTSA Innovation: Every observation MUST include STS score
    to enable degradation-aware inference downstream.

    Example:
        >>> obs = ObservationResource(
        ...     patient_id="patient-uuid",
        ...     vital_type="heart-rate",
        ...     value=72,
        ...     unit="bpm",
        ...     sts_score=0.95
        ... )
        >>> fhir_obs = obs.to_fhir_dict()
    """

    def __init__(
        self,
        patient_id: str,
        vital_type: str,  # "blood-pressure", "heart-rate", "body-temperature", etc.
        value: Optional[float] = None,
        unit: Optional[str] = None,
        sts_score: float = 1.0,  # Sensor Trust Score [0.0, 1.0]
        timestamp: Optional[datetime] = None,
        status: str = "final",  # final, preliminary, amended, cancelled
        resource_id: Optional[str] = None,
        bp_reading: Optional[BloodPressureReading] = None,  # For BP observations
    ):
        """
        Initialize Observation resource.

        Args:
            patient_id: Reference to Patient resource ID
            vital_type: Type of vital (key in VITAL_CODES dict)
            value: Numeric value of vital (for non-BP vitals)
            unit: Unit of measurement (e.g., "bpm", "Cel", "%")
            sts_score: Sensor Trust Score [0.0, 1.0] — higher = more reliable
            timestamp: ISO datetime of measurement (default: now)
            status: Observation status per FHIR R4
            resource_id: Custom resource ID (default: UUID v4)
            bp_reading: BloodPressureReading object (use for blood-pressure vitals)

        Raises:
            ValueError: If vital_type not in VITAL_CODES or invalid sts_score
        """
        if vital_type not in VITAL_CODES:
            raise ValueError(
                f"Unknown vital type '{vital_type}'. "
                f"Must be one of {list(VITAL_CODES.keys())}"
            )

        if not (0.0 <= sts_score <= 1.0):
            raise ValueError(f"STS score must be in [0.0, 1.0], got {sts_score}")

        self.resource_id = resource_id or str(uuid4())
        self.patient_id = patient_id
        self.vital_type = vital_type
        self.value = value
        self.unit = unit
        self.sts_score = sts_score
        self.timestamp = timestamp or datetime.utcnow()
        self.status = status
        self.bp_reading = bp_reading

        logger.info(
            f"Created Observation: {self.resource_id} "
            f"vital={vital_type}, sts={sts_score}, "
            f"timestamp={self.timestamp.isoformat()}"
        )

    def to_fhir_dict(self) -> dict:
        """
        Convert to FHIR R4 Observation JSON object.

        The AMTSA innovation: STS score is attached as an extension
        to enable degradation-aware inference.

        Returns:
            Dict matching FHIR R4 Observation resource structure.

        Reference:
            https://www.hl7.org/fhir/R4/observation.html

        Example (Heart Rate):
            {
                "resourceType": "Observation",
                "id": "obs-uuid",
                "status": "final",
                "category": [...],
                "code": {
                    "coding": [{
                        "system": "http://loinc.org",
                        "code": "8867-4",
                        "display": "Heart rate"
                    }]
                },
                "subject": {"reference": "Patient/patient-uuid"},
                "effectiveDateTime": "2026-06-15T10:30:00Z",
                "valueQuantity": {
                    "value": 72,
                    "unit": "bpm",
                    "system": "http://unitsofmeasure.org"
                },
                "extension": [{
                    "url": "https://phmds.local/fhir/ext/sensor-trust-score",
                    "valueDecimal": 0.95
                }]
            }
        """
        loinc_code = VITAL_CODES[self.vital_type]

        # Build base observation
        obs_dict = {
            "resourceType": "Observation",
            "id": self.resource_id,
            "status": self.status,
            "category": [
                {
                    "coding": [
                        {
                            "system": "http://terminology.hl7.org/CodeSystem/observation-category",
                            "code": "vital-signs",
                            "display": "Vital Signs",
                        }
                    ]
                }
            ],
            "code": {
                "coding": [
                    {
                        "system": "http://loinc.org",
                        "code": loinc_code,
                        "display": self._get_display_name(),
                    }
                ]
            },
            "subject": {"reference": f"Patient/{self.patient_id}"},
            "effectiveDateTime": self.timestamp.isoformat() + "Z",
        }

        # Add value or components
        if self.vital_type == "blood-pressure" and self.bp_reading:
            obs_dict.update(self.bp_reading.to_fhir_component())
        elif self.value is not None and self.unit is not None:
            obs_dict["valueQuantity"] = {
                "value": self.value,
                "unit": self.unit,
                "system": "http://unitsofmeasure.org",
            }

        # AMTSA Innovation: Attach Sensor Trust Score as FHIR extension
        obs_dict["extension"] = [
            {
                "url": "https://phmds.local/fhir/ext/sensor-trust-score",
                "valueDecimal": self.sts_score,
            }
        ]

        return obs_dict

    def _get_display_name(self) -> str:
        """Get human-readable name for vital type"""
        display_map = {
            "blood-pressure": "Blood Pressure",
            "heart-rate": "Heart Rate",
            "body-temperature": "Body Temperature",
            "oxygen-saturation": "Oxygen Saturation",
            "respiratory-rate": "Respiratory Rate",
            "body-height": "Body Height",
            "body-weight": "Body Weight",
        }
        return display_map.get(self.vital_type, self.vital_type)

    def validate(self) -> tuple[bool, Optional[str]]:
        """
        Validate Observation resource against FHIR R4 constraints.

        Checks:
        - Resource ID is non-empty
        - Vital type is recognized
        - STS score is in [0.0, 1.0]
        - Status is valid FHIR status
        - For non-BP vitals: value and unit present
        - For BP vitals: BP reading present

        Returns:
            Tuple of (is_valid: bool, error_message: Optional[str])
        """
        if not self.resource_id:
            return False, "Observation must have a non-empty ID"

        if self.vital_type not in VITAL_CODES:
            return False, f"Invalid vital type: {self.vital_type}"

        if not (0.0 <= self.sts_score <= 1.0):
            return False, f"STS score out of range [0.0, 1.0]: {self.sts_score}"

        valid_statuses = {"preliminary", "final", "amended", "cancelled"}
        if self.status not in valid_statuses:
            return False, f"Invalid status: {self.status}. Must be one of {valid_statuses}"

        if self.vital_type == "blood-pressure":
            if not self.bp_reading:
                return False, "Blood pressure observation requires bp_reading parameter"
        else:
            if self.value is None or self.unit is None:
                return False, f"Observation must have value and unit for vital {self.vital_type}"

        logger.info(
            f"Observation {self.resource_id} validation passed "
            f"(vital={self.vital_type}, sts={self.sts_score})"
        )
        return True, None
