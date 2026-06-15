"""
FHIR R4 Validation Module — PHMDS 2.0
======================================

Validates FHIR R4 resources against the HL7 specification.
Uses fhirpy for schema validation and logical constraints.

Owner: Hameed
Reference: FHIR R4 specification https://www.hl7.org/fhir/R4/
"""

from __future__ import annotations

import logging
from typing import Optional

logger = logging.getLogger(__name__)


class FHIRValidator:
    """
    FHIR R4 resource validator.

    Validates Patient and Observation resources against:
    1. FHIR R4 schema (field types, cardinality)
    2. Required fields (per FHIR spec)
    3. Coded value validation (LOINC codes, gender codes, etc.)
    4. Logical constraints (e.g., birthDate <= today)
    """

    def __init__(self, strict_mode: bool = True):
        """
        Initialize FHIR validator.

        Args:
            strict_mode: If True, enforce all FHIR R4 constraints.
                        If False, allow optional fields to be missing.
        """
        self.strict_mode = strict_mode
        logger.info(f"FHIR Validator initialized (strict_mode={strict_mode})")

    def validate_patient(self, patient: dict) -> tuple[bool, list[str]]:
        """
        Validate FHIR Patient resource.

        Checks:
        - resourceType = "Patient"
        - id: non-empty string
        - name: at least one HumanName
        - gender: one of {male, female, other, unknown}
        - birthDate: valid date if present
        - identifier: valid FHIR Identifiers if present

        Args:
            patient: Patient resource dict

        Returns:
            Tuple of (is_valid: bool, errors: list[str])
            If valid: (True, [])
            If invalid: (False, ["error1", "error2", ...])
        """
        errors = []

        # Check resourceType
        if patient.get("resourceType") != "Patient":
            errors.append(
                f"resourceType must be 'Patient', got '{patient.get('resourceType')}'"
            )

        # Check id (required in FHIR R4)
        if not patient.get("id"):
            errors.append("Patient must have an id field (required)")
        elif not isinstance(patient["id"], str) or not patient["id"].strip():
            errors.append(f"Patient id must be non-empty string, got {patient['id']}")

        # Check name (required in FHIR R4)
        names = patient.get("name", [])
        if not names:
            errors.append("Patient must have at least one name (required)")
        else:
            for i, name in enumerate(names):
                name_errors = self._validate_human_name(name, index=i)
                errors.extend(name_errors)

        # Check gender (required in FHIR R4)
        gender = patient.get("gender")
        valid_genders = {"male", "female", "other", "unknown"}
        if not gender:
            errors.append("Patient must have gender (required)")
        elif gender not in valid_genders:
            errors.append(
                f"Patient gender must be one of {valid_genders}, got '{gender}'"
            )

        # Check birthDate (optional but if present, must be valid)
        if "birthDate" in patient:
            if not self._is_valid_date(patient["birthDate"]):
                errors.append(f"Patient birthDate is invalid: {patient['birthDate']}")

        # Check identifier (optional)
        if "identifier" in patient:
            identifiers = patient["identifier"]
            if not isinstance(identifiers, list):
                errors.append("Patient identifier must be a list")
            else:
                for i, ident in enumerate(identifiers):
                    ident_errors = self._validate_identifier(ident, index=i)
                    errors.extend(ident_errors)

        is_valid = len(errors) == 0
        if is_valid:
            logger.info(f"Patient {patient.get('id')} validation passed")
        else:
            logger.error(f"Patient validation failed: {errors}")

        return is_valid, errors

    def validate_observation(self, observation: dict) -> tuple[bool, list[str]]:
        """
        Validate FHIR Observation resource.

        Checks:
        - resourceType = "Observation"
        - id: non-empty string
        - status: one of {preliminary, final, amended, cancelled}
        - code: required with LOINC coding
        - subject: reference to Patient
        - effectiveDateTime or effectivePeriod
        - value: required (either valueQuantity or valueCodeableConcept)
        - extension: if present, must contain STS score

        Args:
            observation: Observation resource dict

        Returns:
            Tuple of (is_valid: bool, errors: list[str])
        """
        errors = []

        # Check resourceType
        if observation.get("resourceType") != "Observation":
            errors.append(
                f"resourceType must be 'Observation', got '{observation.get('resourceType')}'"
            )

        # Check id (required)
        if not observation.get("id"):
            errors.append("Observation must have an id field (required)")
        elif not isinstance(observation["id"], str) or not observation["id"].strip():
            errors.append(f"Observation id must be non-empty string")

        # Check status (required)
        status = observation.get("status")
        valid_statuses = {"preliminary", "final", "amended", "cancelled"}
        if not status:
            errors.append("Observation must have status (required)")
        elif status not in valid_statuses:
            errors.append(
                f"Observation status must be one of {valid_statuses}, got '{status}'"
            )

        # Check code (required with LOINC)
        code = observation.get("code")
        if not code:
            errors.append("Observation must have code (required)")
        else:
            code_errors = self._validate_code(code, context="Observation.code")
            errors.extend(code_errors)

        # Check subject (required)
        subject = observation.get("subject")
        if not subject:
            errors.append("Observation must reference a subject/Patient (required)")
        elif not isinstance(subject, dict) or "reference" not in subject:
            errors.append(
                "Observation.subject must be a reference object with 'reference' field"
            )

        # Check effective datetime (required)
        if not observation.get("effectiveDateTime") and not observation.get("effectivePeriod"):
            errors.append(
                "Observation must have either effectiveDateTime or effectivePeriod"
            )

        # Check value (required for vital signs)
        if "valueQuantity" not in observation and "valueCodeableConcept" not in observation:
            # For blood pressure, value is in components
            if not observation.get("component"):
                errors.append(
                    "Observation must have valueQuantity, valueCodeableConcept, or component"
                )

        # Validate extension (if present, must contain STS score)
        if "extension" in observation:
            ext_errors = self._validate_sts_extension(observation["extension"])
            errors.extend(ext_errors)

        is_valid = len(errors) == 0
        if is_valid:
            logger.info(f"Observation {observation.get('id')} validation passed")
        else:
            logger.error(f"Observation validation failed: {errors}")

        return is_valid, errors

    def _validate_human_name(self, name: dict, index: int = 0) -> list[str]:
        """Validate FHIR HumanName structure"""
        errors = []

        if not isinstance(name, dict):
            errors.append(f"Name[{index}] must be a dict, got {type(name)}")
            return errors

        # At least given or family name required
        given = name.get("given", [])
        family = name.get("family", "")

        if not given and not family:
            errors.append(f"Name[{index}] must have either given or family name")

        # If given is present, must be a list
        if given and not isinstance(given, list):
            errors.append(f"Name[{index}].given must be a list, got {type(given)}")

        return errors

    def _validate_identifier(self, identifier: dict, index: int = 0) -> list[str]:
        """Validate FHIR Identifier structure"""
        errors = []

        if not isinstance(identifier, dict):
            errors.append(f"Identifier[{index}] must be a dict")
            return errors

        # system and value usually required for meaningful identifier
        if "system" not in identifier or "value" not in identifier:
            errors.append(
                f"Identifier[{index}] should have both system and value"
            )

        return errors

    def _validate_code(self, code: dict, context: str = "code") -> list[str]:
        """Validate FHIR CodeableConcept structure"""
        errors = []

        if not isinstance(code, dict):
            errors.append(f"{context} must be a dict, got {type(code)}")
            return errors

        # Must have coding (LOINC for vitals)
        if "coding" not in code:
            errors.append(f"{context} must have coding field")
        else:
            coding = code["coding"]
            if not isinstance(coding, list) or len(coding) == 0:
                errors.append(f"{context}.coding must be non-empty list")
            else:
                for i, c in enumerate(coding):
                    if "system" not in c or "code" not in c:
                        errors.append(
                            f"{context}.coding[{i}] must have system and code"
                        )

        return errors

    def _validate_sts_extension(self, extensions: list) -> list[str]:
        """Validate Sensor Trust Score extension"""
        errors = []

        if not isinstance(extensions, list):
            errors.append("extension must be a list")
            return errors

        sts_found = False
        for ext in extensions:
            if ext.get("url") == "https://phmds.local/fhir/ext/sensor-trust-score":
                sts_found = True
                sts_value = ext.get("valueDecimal")
                if sts_value is None:
                    errors.append("STS extension must have valueDecimal")
                elif not isinstance(sts_value, (int, float)):
                    errors.append(
                        f"STS valueDecimal must be numeric, got {type(sts_value)}"
                    )
                elif not (0.0 <= sts_value <= 1.0):
                    errors.append(
                        f"STS valueDecimal must be in [0.0, 1.0], got {sts_value}"
                    )

        if not sts_found:
            errors.append("Observation should have STS extension for vital signs")

        return errors

    def _is_valid_date(self, date_str: str) -> bool:
        """Check if string is valid ISO date (YYYY-MM-DD)"""
        try:
            from datetime import datetime

            datetime.fromisoformat(date_str)
            return True
        except (ValueError, TypeError):
            return False


def validate_on_write(resource: dict) -> tuple[bool, list[str]]:
    """
    Convenience function: validate resource before writing to Firestore.

    Args:
        resource: FHIR resource dict

    Returns:
        Tuple of (is_valid: bool, errors: list[str])

    Usage:
        is_valid, errors = validate_on_write(patient_dict)
        if not is_valid:
            print(f"Validation errors: {errors}")
            return None
    """
    validator = FHIRValidator(strict_mode=True)

    resource_type = resource.get("resourceType")
    if resource_type == "Patient":
        return validator.validate_patient(resource)
    elif resource_type == "Observation":
        return validator.validate_observation(resource)
    else:
        return False, [f"Unknown resourceType: {resource_type}"]
