"""
Sensor Trust Score (STS) — AMTSA Core Component
=================================================

The STS is the primary novel contribution of AMTSA.
It quantifies per-sensor reliability in real-time and propagates
uncertainty through the diagnostic inference pipeline.

Owner: Haseeb
Research context: AMTSA Section 3.1
Paper target: IEEE JBHI — "AMTSA: Adaptive Multimodal Triage with
              Sensor-Degradation Awareness for Low-Resource Telemedicine"
"""

from __future__ import annotations

import logging
import time
from dataclasses import dataclass, field
from enum import Enum
from typing import Optional

import numpy as np
from scipy import signal as scipy_signal

logger = logging.getLogger(__name__)

# ── Ablation study flag ────────────────────────────────────────────────────────
# Set STS_ENABLED=false in .env to disable STS weighting for ablation experiments.
# When disabled, all STS scores return 1.0 (full trust).
import os
STS_ENABLED = os.getenv("STS_ENABLED", "true").lower() == "true"

# ── Threshold for Adaptive Query Generation trigger ────────────────────────────
AQG_TRIGGER_THRESHOLD = float(os.getenv("AQG_TRIGGER_THRESHOLD", "0.4"))


class SensorModality(str, Enum):
    HR_SENSOR = "hr_sensor"          # MAX30102 hardware
    SPO2_SENSOR = "spo2_sensor"      # MAX30102 hardware
    TEMP_SENSOR = "temp_sensor"      # DS18B20 or similar
    AI_CAMERA = "ai_camera"          # Sophgo AI camera (YOLO input)
    ECG = "ecg"                      # Optional ECG module


@dataclass
class STSReading:
    """
    A timestamped STS reading for a single sensor stream.

    This is the atomic unit stored in Firestore under the `sts_readings` collection.
    Every sensor value passed to the inference pipeline MUST be wrapped in an STSReading.
    """
    sensor_id: str
    modality: SensorModality
    raw_value: float
    sts_score: float                 # [0.0, 1.0]
    snr_db: float
    dropout_rate: float              # fraction of dropped samples in rolling window
    timestamp: float = field(default_factory=time.time)
    trigger_aqg: bool = False        # True when sts_score < AQG_TRIGGER_THRESHOLD

    def to_firestore_dict(self) -> dict:
        """Serialize for Firestore write. PII-free."""
        return {
            "sensor_id": self.sensor_id,
            "modality": self.modality.value,
            "raw_value": self.raw_value,
            "sts_score": round(self.sts_score, 4),
            "snr_db": round(self.snr_db, 2),
            "dropout_rate": round(self.dropout_rate, 4),
            "timestamp": self.timestamp,
            "trigger_aqg": self.trigger_aqg,
        }


def compute_snr(signal_array: np.ndarray, noise_window: int = 10) -> float:
    """
    Estimate signal-to-noise ratio in dB for a 1D sensor time series.

    Uses the ratio of signal power to estimated noise power (variance of
    high-pass filtered residual). Suitable for physiological signals (HR,
    SpO2, temp) that change slowly relative to noise frequency.

    Args:
        signal_array: Raw sensor readings, shape [N]. Must contain at least
                      2 * noise_window samples to produce a valid estimate.
        noise_window: Number of samples used for local noise estimation.

    Returns:
        SNR in dB. Returns 0.0 if signal is too short or degenerate.

    Notes:
        A healthy MAX30102 HR reading typically yields 15–25 dB.
        Below 8 dB, the reading is considered unreliable for clinical use.
    """
    if len(signal_array) < 2 * noise_window:
        logger.warning("Signal too short for SNR estimation, returning 0.0")
        return 0.0

    # High-pass filter to isolate noise component
    b, a = scipy_signal.butter(2, 0.1, btype="high")
    noise_component = scipy_signal.filtfilt(b, a, signal_array)

    signal_power = np.var(signal_array)
    noise_power = np.var(noise_component)

    if noise_power < 1e-12:
        return 60.0  # effectively noiseless

    snr = 10 * np.log10(signal_power / noise_power)
    return float(np.clip(snr, 0.0, 60.0))


def compute_dropout_rate(signal_array: np.ndarray, null_value: float = 0.0) -> float:
    """
    Compute the fraction of dropped/null samples in a sensor window.

    For IoT sensors in rural deployments, dropout is common due to power
    fluctuations, loose connections, and transmission loss over MQTT.

    Args:
        signal_array: Raw sensor readings, shape [N].
        null_value: The sentinel value used by the firmware for missing data.
                    Default is 0.0 (ESP32 firmware convention for PHMDS).

    Returns:
        Dropout rate in [0.0, 1.0]. 0.0 = no dropouts, 1.0 = all dropped.
    """
    if len(signal_array) == 0:
        return 1.0
    dropped = np.sum(np.isnan(signal_array) | (signal_array == null_value))
    return float(dropped / len(signal_array))


def compute_sensor_trust_score(
    signal: np.ndarray,
    window_seconds: int = 10,
    sampling_rate_hz: int = 50,
    weights: tuple[float, float] = (0.6, 0.4),
) -> float:
    """
    Compute the Sensor Trust Score (STS) for a single sensor stream.

    STS is a composite reliability score defined as a weighted combination
    of signal quality (SNR) and data completeness (dropout rate).

    Formula:
        STS = w₁ * norm(SNR) + w₂ * (1 - dropout_rate)

    Where:
        norm(SNR) = clamp(SNR_dB / 30.0, 0.0, 1.0)   [30 dB = full trust]
        w₁ + w₂ = 1.0

    Args:
        signal: Raw sensor time series, shape [N]. Sampled at `sampling_rate_hz`.
        window_seconds: Rolling window length for dropout calculation.
        sampling_rate_hz: Sensor sampling rate in Hz.
        weights: (w_snr, w_dropout). Must sum to 1.0.

    Returns:
        STS score in [0.0, 1.0].
        - 0.8–1.0: High trust. Use reading directly.
        - 0.4–0.79: Medium trust. Widen confidence intervals in DAI.
        - 0.0–0.39: Low trust. Trigger Adaptive Query Generation.

    Raises:
        ValueError: If weights do not sum to 1.0 (±0.01 tolerance).

    Example:
        >>> hr_readings = np.array([72, 73, 72, 0, 74, 73])  # 0 = dropout
        >>> sts = compute_sensor_trust_score(hr_readings)
        >>> assert 0.0 <= sts <= 1.0

    Research notes:
        - Weight defaults (0.6, 0.4) are a starting point.
          An ablation study comparing learned weights via gradient descent is planned for Week 4.
        - The 30 dB normalization constant for SNR should be validated
          against the PHMDS-India dataset once collected (Vijay, Week 4–5).
    """
    if not STS_ENABLED:
        return 1.0

    w_snr, w_dropout = weights
    if abs(w_snr + w_dropout - 1.0) > 0.01:
        raise ValueError(f"STS weights must sum to 1.0, got {w_snr + w_dropout:.3f}")

    window_samples = window_seconds * sampling_rate_hz
    windowed = signal[-window_samples:] if len(signal) > window_samples else signal

    snr_db = compute_snr(windowed)
    norm_snr = float(np.clip(snr_db / 30.0, 0.0, 1.0))

    dropout = compute_dropout_rate(windowed)
    completeness = 1.0 - dropout

    sts = w_snr * norm_snr + w_dropout * completeness
    return float(np.clip(sts, 0.0, 1.0))


def build_sts_reading(
    sensor_id: str,
    modality: SensorModality,
    raw_value: float,
    signal_window: np.ndarray,
) -> STSReading:
    """
    Convenience factory that computes STS and wraps everything into an STSReading.

    This is the main entry point called by the firmware bridge.
    Every sensor value entering the inference pipeline should go through this function.

    Args:
        sensor_id: Unique sensor identifier (from IoT device registry).
        modality: The sensor type (see SensorModality enum).
        raw_value: The current scalar reading to be diagnosed.
        signal_window: Recent history of this sensor's readings (for STS computation).

    Returns:
        STSReading ready for Firestore write and DAI input.
    """
    snr = compute_snr(signal_window)
    dropout = compute_dropout_rate(signal_window)
    sts = compute_sensor_trust_score(signal_window)

    reading = STSReading(
        sensor_id=sensor_id,
        modality=modality,
        raw_value=raw_value,
        sts_score=sts,
        snr_db=snr,
        dropout_rate=dropout,
        trigger_aqg=sts < AQG_TRIGGER_THRESHOLD,
    )

    if reading.trigger_aqg:
        logger.warning(
            "STS below AQG threshold: sensor=%s modality=%s sts=%.3f",
            sensor_id, modality.value, sts,
        )

    return reading
