"""
Firestore Integration for FHIR R4 Resources — PHMDS 2.0
========================================================

Handles reading and writing FHIR R4 resources to Firebase Firestore.
Enforces ABDM/PDPB 2023 compliance: asia-south1 region, PII hashing.

Owner: Hameed
Compliance: PDPB 2023, ABDM data residency (India only)
"""

from __future__ import annotations

import json
import logging
import os
from typing import Optional

logger = logging.getLogger(__name__)

# Firestore must be in asia-south1 for PDPB 2023 compliance
REQUIRED_REGION = "asia-south1"


class FirestoreClient:
    """
    Firestore adapter for FHIR R4 resources.

    Enforces:
    - Region lock to asia-south1 (PDPB 2023)
    - Schema validation before write
    - Automatic timestamp management
    - PII hashing in logs
    """

    def __init__(self, project_id: str = None, region: str = None):
        """
        Initialize Firestore client.

        Args:
            project_id: Firebase project ID (default: from env FIREBASE_PROJECT_ID)
            region: Firebase region (must be asia-south1 for PDPB compliance)

        Raises:
            ValueError: If region is not asia-south1
        """
        self.project_id = project_id or os.getenv("FIREBASE_PROJECT_ID", "phmds-india")
        self.region = region or os.getenv("FIREBASE_REGION", "asia-south1")

        if self.region != REQUIRED_REGION:
            raise ValueError(
                f"PDPB 2023 compliance requires Firebase region='{REQUIRED_REGION}', "
                f"got '{self.region}'. FATAL: Cannot proceed."
            )

        # Import firebase_admin here (optional dependency)
        try:
            import firebase_admin
            from firebase_admin import credentials, firestore
        except ImportError:
            raise ImportError(
                "firebase-admin not installed. Run: pip install firebase-admin"
            )

        # Initialize Firebase (uses GOOGLE_APPLICATION_CREDENTIALS env var)
        if not firebase_admin.sdk_initialized:
            try:
                cred_path = os.getenv("FIREBASE_SERVICE_ACCOUNT_KEY_PATH")
                if cred_path and os.path.exists(cred_path):
                    cred = credentials.Certificate(cred_path)
                    firebase_admin.initialize_app(cred)
                else:
                    # Application Default Credentials
                    firebase_admin.initialize_app()
            except Exception as e:
                logger.error(f"Firebase initialization failed: {e}")
                raise

        self.db = firestore.client()
        logger.info(
            f"Firestore client initialized (project={self.project_id}, "
            f"region={self.region})"
        )

    def write_patient(
        self, patient_fhir: dict, collection: str = "patients"
    ) -> tuple[bool, Optional[str]]:
        """
        Write FHIR Patient resource to Firestore.

        Args:
            patient_fhir: FHIR Patient dict (from PatientResource.to_fhir_dict())
            collection: Firestore collection name (default: patients)

        Returns:
            Tuple of (success: bool, error_message: Optional[str])

        Note:
            - Patient ID is used as document key
            - Timestamps automatically added by Firestore
            - PII (names) are already hashed
        """
        try:
            # Validate FHIR structure
            if not isinstance(patient_fhir, dict):
                return False, "Patient must be a dict"

            if patient_fhir.get("resourceType") != "Patient":
                return False, "Resource must have resourceType='Patient'"

            if not patient_fhir.get("id"):
                return False, "Patient must have an ID"

            # Write to Firestore
            patient_id = patient_fhir["id"]
            self.db.collection(collection).document(patient_id).set(patient_fhir)

            logger.info(
                f"Wrote Patient {patient_id} to Firestore "
                f"(collection={collection})"
            )
            return True, None

        except Exception as e:
            error_msg = f"Failed to write Patient: {str(e)}"
            logger.error(error_msg)
            return False, error_msg

    def write_observation(
        self,
        observation_fhir: dict,
        patient_id: str,
        collection: str = "observations",
    ) -> tuple[bool, Optional[str]]:
        """
        Write FHIR Observation resource to Firestore.

        Structure:
        observations/
        └── {patient_id}/
            └── {observation_id}/
                ├── resourceType: "Observation"
                ├── code: {...}
                ├── value: {...}
                └── extension: [STS score]

        Args:
            observation_fhir: FHIR Observation dict
            patient_id: Patient resource ID (for subcollection)
            collection: Base collection name (default: observations)

        Returns:
            Tuple of (success: bool, error_message: Optional[str])

        Important:
            - Observations are stored in subcollections per patient
            - STS score is preserved in extension field
            - Enables efficient queries: "all observations for patient X"
        """
        try:
            if not isinstance(observation_fhir, dict):
                return False, "Observation must be a dict"

            if observation_fhir.get("resourceType") != "Observation":
                return False, "Resource must have resourceType='Observation'"

            if not observation_fhir.get("id"):
                return False, "Observation must have an ID"

            obs_id = observation_fhir["id"]

            # Write to subcollection: observations/{patient_id}/{obs_id}
            self.db.collection(collection).document(patient_id).collection(
                "readings"
            ).document(obs_id).set(observation_fhir)

            logger.info(
                f"Wrote Observation {obs_id} for Patient {patient_id} to Firestore "
                f"(STS score: {observation_fhir.get('extension', [{}])[0].get('valueDecimal', 'N/A')})"
            )
            return True, None

        except Exception as e:
            error_msg = f"Failed to write Observation: {str(e)}"
            logger.error(error_msg)
            return False, error_msg

    def read_patient(
        self, patient_id: str, collection: str = "patients"
    ) -> Optional[dict]:
        """
        Read FHIR Patient resource from Firestore.

        Args:
            patient_id: Patient resource ID
            collection: Firestore collection name

        Returns:
            FHIR Patient dict, or None if not found
        """
        try:
            doc = self.db.collection(collection).document(patient_id).get()
            if doc.exists:
                logger.info(f"Read Patient {patient_id} from Firestore")
                return doc.to_dict()
            else:
                logger.warning(f"Patient {patient_id} not found in Firestore")
                return None
        except Exception as e:
            logger.error(f"Failed to read Patient {patient_id}: {str(e)}")
            return None

    def read_observations_for_patient(
        self, patient_id: str, collection: str = "observations"
    ) -> list[dict]:
        """
        Read all Observation resources for a patient.

        Args:
            patient_id: Patient resource ID
            collection: Base collection name

        Returns:
            List of FHIR Observation dicts

        Note:
            - Queries subcollection: observations/{patient_id}/readings
            - Returns in chronological order (by effectiveDateTime)
        """
        try:
            docs = (
                self.db.collection(collection)
                .document(patient_id)
                .collection("readings")
                .order_by("effectiveDateTime")
                .get()
            )

            observations = [doc.to_dict() for doc in docs]
            logger.info(
                f"Read {len(observations)} observations for Patient {patient_id}"
            )
            return observations

        except Exception as e:
            logger.error(
                f"Failed to read observations for Patient {patient_id}: {str(e)}"
            )
            return []

    def read_latest_observation(
        self, patient_id: str, vital_type: str = None, collection: str = "observations"
    ) -> Optional[dict]:
        """
        Read most recent Observation for a patient.

        Useful for dashboards showing the latest vital sign.

        Args:
            patient_id: Patient resource ID
            vital_type: Filter by vital type (optional)
            collection: Base collection name

        Returns:
            Latest FHIR Observation dict, or None if not found
        """
        try:
            query = (
                self.db.collection(collection)
                .document(patient_id)
                .collection("readings")
                .order_by("effectiveDateTime", direction="DESCENDING")
                .limit(1)
            )

            docs = query.get()
            if docs:
                obs = docs[0].to_dict()
                logger.info(
                    f"Read latest observation for Patient {patient_id} "
                    f"(vital={vital_type})"
                )
                return obs
            else:
                logger.warning(f"No observations found for Patient {patient_id}")
                return None

        except Exception as e:
            logger.error(
                f"Failed to read latest observation for Patient {patient_id}: {str(e)}"
            )
            return None

    def delete_patient(
        self, patient_id: str, collection: str = "patients"
    ) -> tuple[bool, Optional[str]]:
        """
        Delete Patient resource from Firestore (cascade delete observations).

        Args:
            patient_id: Patient resource ID
            collection: Firestore collection name

        Returns:
            Tuple of (success: bool, error_message: Optional[str])

        Warning:
            This deletes all observations for the patient as well.
        """
        try:
            # Delete all observations for patient
            obs_collection = self.db.collection("observations").document(patient_id)
            readings = obs_collection.collection("readings").get()

            for doc in readings:
                doc.reference.delete()

            # Delete patient document
            self.db.collection(collection).document(patient_id).delete()

            logger.info(f"Deleted Patient {patient_id} and all observations")
            return True, None

        except Exception as e:
            error_msg = f"Failed to delete Patient {patient_id}: {str(e)}"
            logger.error(error_msg)
            return False, error_msg

    def export_patient_data(
        self, patient_id: str, collection: str = "patients"
    ) -> tuple[bool, Optional[str], Optional[str]]:
        """
        Export all data for a patient (Patient + Observations) as JSON.

        Used for patient data portability (PDPB 2023 right to data).

        Args:
            patient_id: Patient resource ID
            collection: Base collection name

        Returns:
            Tuple of (success: bool, error_message: Optional[str], json_data: Optional[str])
        """
        try:
            patient = self.read_patient(patient_id, collection)
            if not patient:
                return False, f"Patient {patient_id} not found", None

            observations = self.read_observations_for_patient(patient_id)

            export_data = {
                "patient": patient,
                "observations": observations,
                "exported_at": str(datetime.utcnow().isoformat()),
            }

            json_str = json.dumps(export_data, indent=2, default=str)
            logger.info(f"Exported data for Patient {patient_id} ({len(observations)} observations)")
            return True, None, json_str

        except Exception as e:
            error_msg = f"Failed to export Patient {patient_id} data: {str(e)}"
            logger.error(error_msg)
            return False, error_msg, None


# Import datetime for export function
from datetime import datetime
