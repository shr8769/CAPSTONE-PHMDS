"""
Vitals Streamer (Edge Bridge Mock)
==================================

Simulates reading vitals from the perception layer, computing the STS,
and streaming the output to Firestore via the STS Logger.
Includes a feature to inject noise to simulate sensor degradation.

Target: layer-2-edge-ai/vitals_streamer.py
Owner: Haseeb
"""

import time
import random
import logging
import numpy as np
import threading
import sys
import os

# Add parent directory and layer-4-cloud to path so we can import from dashed folders
sys.path.append(os.path.abspath(os.path.dirname(__file__)))
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..', 'layer-4-cloud')))

from sensor_trust_score import SensorModality, build_sts_reading
from sts_logger import log_sts_reading

logging.basicConfig(level=logging.INFO, format='%(asctime)s - %(levelname)s - %(message)s')
logger = logging.getLogger(__name__)

class VitalsStreamer:
    def __init__(self, sampling_rate_hz=50, window_seconds=10):
        self.sampling_rate_hz = sampling_rate_hz
        self.window_seconds = window_seconds
        self.window_size = sampling_rate_hz * window_seconds
        
        # Buffer to hold recent history
        self.hr_buffer = np.zeros(self.window_size)
        self.spo2_buffer = np.zeros(self.window_size)
        
        # Simulation state
        self.noise_level = 0.0
        self.dropout_prob = 0.0

    def generate_sample(self, base, noise_multiplier):
        """Generate a single sample with optional noise and dropout."""
        if random.random() < self.dropout_prob:
            return 0.0 # Simulate hardware dropout (sentinel 0.0)
            
        noise = random.gauss(0, self.noise_level * noise_multiplier)
        return max(0.0, base + noise)

    def stream_loop(self):
        """Main loop that generates, scores, and pushes vitals."""
        logger.info("Starting Vitals Streamer...")
        logger.info("Press Ctrl+C to stop.")
        
        step = 0
        try:
            while True:
                # 1. Generate Raw Data
                # Simulate a resting HR of 75 with minor natural variance
                raw_hr = self.generate_sample(75.0, 5.0) 
                
                # Simulate SpO2 around 98%
                raw_spo2 = self.generate_sample(98.0, 1.0) 
                
                # 2. Update sliding windows
                self.hr_buffer = np.roll(self.hr_buffer, -1)
                self.hr_buffer[-1] = raw_hr
                
                self.spo2_buffer = np.roll(self.spo2_buffer, -1)
                self.spo2_buffer[-1] = raw_spo2
                
                # 3. Compute STS and build reading (we only push to cloud every 1 second, not 50Hz)
                if step % self.sampling_rate_hz == 0:
                    hr_reading = build_sts_reading(
                        sensor_id="MAX30102_01",
                        modality=SensorModality.HR_SENSOR,
                        raw_value=raw_hr,
                        signal_window=self.hr_buffer
                    )
                    
                    spo2_reading = build_sts_reading(
                        sensor_id="MAX30102_01",
                        modality=SensorModality.SPO2_SENSOR,
                        raw_value=raw_spo2,
                        signal_window=self.spo2_buffer
                    )
                    
                    # 4. Push to Firestore
                    log_sts_reading(hr_reading.to_firestore_dict())
                    log_sts_reading(spo2_reading.to_firestore_dict())
                    
                    logger.info(f"Streamed -> HR: {raw_hr:.1f} (STS: {hr_reading.sts_score:.2f}) | SpO2: {raw_spo2:.1f} (STS: {spo2_reading.sts_score:.2f})")

                step += 1
                time.sleep(1.0 / self.sampling_rate_hz)
                
        except KeyboardInterrupt:
            logger.info("Streamer stopped by user.")

    def inject_noise_periodically(self):
        """Thread to simulate a sensor detaching/degrading periodically."""
        while True:
            time.sleep(15)
            logger.warning(">>> SIMULATING SENSOR DEGRADATION (High Noise & Dropout) <<<")
            self.noise_level = 5.0
            self.dropout_prob = 0.4
            
            time.sleep(15)
            logger.info(">>> SENSOR RECOVERED <<<")
            self.noise_level = 0.0
            self.dropout_prob = 0.0

if __name__ == "__main__":
    streamer = VitalsStreamer()
    
    # Start noise injector in background
    noise_thread = threading.Thread(target=streamer.inject_noise_periodically, daemon=True)
    noise_thread.start()
    
    # Start main streaming loop
    streamer.stream_loop()
