"""
FHIR R4 Resources — Patient and Observation
"""

from .observation import BloodPressureReading, ObservationResource
from .patient import PatientResource

__all__ = [
    "PatientResource",
    "ObservationResource",
    "BloodPressureReading",
]
