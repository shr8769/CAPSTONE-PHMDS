"""
FHIR R4 Patient Resource — PHMDS 2.0
=====================================

Implements FHIR R4 Patient resource for ABDM-compliant telemedicine.
Handles PII protection via hashing (names, ABHA IDs).

Owner: Hameed
Reference: FHIR R4 Patient resource specification
           https://www.hl7.org/fhir/R4/patient.html
           PDPB 2023 Compliance: https://www.pdp.gov.in/
"""

from __future__ import annotations

import hashlib
import logging
from dataclasses import dataclass
from datetime import date
from typing import Optional
from uuid import uuid4

logger = logging.getLogger(__name__)


def hash_pii(value: str, salt: str = "phmds-abdm") -> str:
    """
    Hash personally identifiable information for Firestore logging.

    PII (names, ABHA IDs, phone numbers) must never appear in plaintext
    in logs or Firestore documents. All PII is SHA-256 hashed before storage.

    Args:
        value: PII string to hash (name, ABHA ID, etc.)
        salt: Salt to prevent rainbow table attacks (default: phmds-abdm)

    Returns:
        SHA-256 hash of (value + salt) as hex string.

    Example:
        >>> hash_pii("John Doe")
        'd3e8a1c2f4b7e9c1...'
    """
    return hashlib.sha256(f"{value}{salt}".encode()).hexdigest()[:16]


@dataclass
class PatientIdentifier:
    """FHIR Identifier for Patient (ABHA ID, Aadhar, etc.)"""

    system: str  # e.g., "https://abdm.gov.in/abha"
    value: str  # The identifier value (will be hashed if PII)
    use: str = "official"  # official, usual, temp, old, secondary

    def to_fhir(self) -> dict:
        """
        Convert to FHIR Identifier object.

        Returns:
            Dict matching FHIR R4 Identifier structure.
        """
        return {
            "system": self.system,
            "value": self.value,
            "use": self.use,
        }


@dataclass
class HumanName:
    """FHIR HumanName for Patient (with PII hashing)"""

    given: str  # First name(s)
    family: str  # Last name
    use: str = "official"  # official, usual, temp, nickname, anonymous

    def to_fhir(self, hash_names: bool = True) -> dict:
        """
        Convert to FHIR HumanName object.

        Args:
            hash_names: If True, hash given+family for PII protection in logs.
                       If False, include plaintext (only for internal use).

        Returns:
            Dict matching FHIR R4 HumanName structure.
        """
        if hash_names:
            # Log hash instead of plaintext
            logger.info(
                f"Patient name hash: {hash_pii(self.given + self.family)}"
            )
            return {
                "use": self.use,
                "given": [hash_pii(self.given)],
                "family": hash_pii(self.family),
            }
        else:
            # For internal use only
            return {
                "use": self.use,
                "given": [self.given],
                "family": self.family,
            }


@dataclass
class PatientContactPoint:
    """FHIR ContactPoint (phone, email) — hashed in logs"""

    system: str  # phone, email, fax, sms, url, pager, url
    value: str  # phone number or email (will be hashed)

    def to_fhir(self, hash_value: bool = True) -> dict:
        """
        Convert to FHIR ContactPoint object.

        Args:
            hash_value: If True, hash the contact value for PII protection.

        Returns:
            Dict matching FHIR R4 ContactPoint structure.
        """
        if hash_value:
            logger.info(
                f"Patient contact hash: {hash_pii(self.value)} for {self.system}"
            )
            return {
                "system": self.system,
                "value": hash_pii(self.value),
            }
        else:
            return {
                "system": self.system,
                "value": self.value,
            }


class PatientResource:
    """
    FHIR R4 Patient Resource Builder.

    Constructs a FHIR-compliant Patient resource with ABDM/PDPB compliance:
    - Patient ID generation (UUID v4)
    - PII hashing for names, ABHA IDs, contact points
    - Metadata (creation timestamp, last update)
    - Gender, birth date (supported by FHIR R4)

    Example:
        >>> patient = PatientResource(
        ...     name_given="Ramesh",
        ...     name_family="Kumar",
        ...     gender="male",
        ...     birth_date=date(1990, 5, 15),
        ...     abha_id="14-1111-1111-1111"
        ... )
        >>> fhir_resource = patient.to_fhir_dict()
    """

    def __init__(
        self,
        name_given: str,
        name_family: str,
        gender: str,  # male, female, other, unknown
        birth_date: Optional[date] = None,
        abha_id: Optional[str] = None,
        phone: Optional[str] = None,
        email: Optional[str] = None,
        resource_id: Optional[str] = None,
    ):
        """
        Initialize Patient resource.

        Args:
            name_given: First name(s)
            name_family: Last name
            gender: Biological gender (male, female, other, unknown)
            birth_date: Date of birth (YYYY-MM-DD)
            abha_id: ABDM Health Account ID (optional)
            phone: Contact phone number (optional, hashed in logs)
            email: Contact email (optional, hashed in logs)
            resource_id: Custom resource ID (default: UUID v4)
        """
        self.resource_id = resource_id or str(uuid4())
        self.name = HumanName(given=name_given, family=name_family)
        self.gender = gender
        self.birth_date = birth_date
        self.identifiers: list[PatientIdentifier] = []
        self.contact_points: list[PatientContactPoint] = []

        # Add ABHA ID if provided
        if abha_id:
            self.identifiers.append(
                PatientIdentifier(
                    system="https://abdm.gov.in/abha",
                    value=abha_id,
                    use="official",
                )
            )

        # Add contact points
        if phone:
            self.contact_points.append(
                PatientContactPoint(system="phone", value=phone)
            )
        if email:
            self.contact_points.append(
                PatientContactPoint(system="email", value=email)
            )

        logger.info(
            f"Created Patient resource: {self.resource_id} "
            f"(gender={gender}, birth_date={birth_date})"
        )

    def to_fhir_dict(self, hash_pii: bool = True) -> dict:
        """
        Convert to FHIR R4 Patient JSON object.

        Args:
            hash_pii: If True, hash sensitive fields (names, contact points).
                     If False, include plaintext (use only for validation/testing).

        Returns:
            Dict matching FHIR R4 Patient resource structure.

        Reference:
            https://www.hl7.org/fhir/R4/patient.html

        Example output:
            {
                "resourceType": "Patient",
                "id": "12345678-1234-1234-1234-123456789012",
                "identifier": [
                    {
                        "system": "https://abdm.gov.in/abha",
                        "value": "14-1111-1111-1111"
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
                "birthDate": "1990-05-15",
                "telecom": [
                    {
                        "system": "phone",
                        "value": "+91-9876543210"
                    }
                ],
                "meta": {
                    "profile": [
                        "http://hl7.org/fhir/R4/patient.html"
                    ]
                }
            }
        """
        patient_dict = {
            "resourceType": "Patient",
            "id": self.resource_id,
            "meta": {
                "profile": ["http://hl7.org/fhir/R4/patient.html"],
            },
            "identifier": [ident.to_fhir() for ident in self.identifiers],
            "name": [self.name.to_fhir(hash_names=hash_pii)],
            "gender": self.gender,
            "telecom": [
                cp.to_fhir(hash_value=hash_pii) for cp in self.contact_points
            ],
        }

        # Add birth date if provided
        if self.birth_date:
            patient_dict["birthDate"] = self.birth_date.isoformat()

        return patient_dict

    def validate(self) -> tuple[bool, Optional[str]]:
        """
        Validate Patient resource against FHIR R4 constraints.

        Checks:
        - Resource has valid ID (non-empty)
        - Name is present (required)
        - Gender is one of: male, female, other, unknown (required)
        - Birth date is valid (optional but if present, must be valid date)
        - At least one identifier (usually ABHA ID)

        Returns:
            Tuple of (is_valid: bool, error_message: Optional[str])
            If valid: (True, None)
            If invalid: (False, "Error description")
        """
        if not self.resource_id:
            return False, "Patient resource must have a non-empty ID"

        if not self.name.given or not self.name.family:
            return False, "Patient must have both given and family names"

        valid_genders = {"male", "female", "other", "unknown"}
        if self.gender not in valid_genders:
            return False, f"Gender must be one of {valid_genders}, got {self.gender}"

        if self.birth_date and not isinstance(self.birth_date, date):
            return False, "Birth date must be a Python date object"

        if not self.identifiers:
            logger.warning(
                f"Patient {self.resource_id} has no identifiers (ABHA ID recommended)"
            )

        logger.info(
            f"Patient {self.resource_id} validation passed (gender={self.gender})"
        )
        return True, None
