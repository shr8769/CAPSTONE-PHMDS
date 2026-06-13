"""
YOLO11n Quantization Benchmark — FP32 vs FP16 vs INT8
======================================================

Measures mAP@0.5, FPS, latency, and power draw across precision levels
on the Sophgo TPU. Results feed directly into the paper's results tables.

Owner: Vijay
Paper section: Section 5.2 — Edge AI Quantization Study
Target: 3 tables of results (sufficient for 4-page IEEE EMBC paper)
Deadline: Week 1 complete, Week 3 cross-dataset validation

Usage:
    python scripts/benchmarks/yolo_quantization_benchmark.py \
        --model yolo11n \
        --dataset data/scin_test_set/ \
        --hardware sophgo  # or: rpi4, cpu, jetson_nano
"""

from __future__ import annotations

import argparse
import csv
import json
import logging
import time
from datetime import date
from pathlib import Path
from typing import Literal

import numpy as np

logger = logging.getLogger(__name__)
logging.basicConfig(level=logging.INFO, format="%(asctime)s %(levelname)s %(message)s")

RESULTS_CSV = Path(__file__).parent / "results.csv"
PRECISION_LEVELS = ["fp32", "fp16", "int8"]

HardwareTarget = Literal["sophgo", "rpi4", "cpu", "jetson_nano"]


def load_scin_test_set(dataset_path: str) -> list[dict]:
    """
    Load SCIN test set images and ground-truth labels.

    Expected directory structure:
        data/scin_test_set/
            images/
                img_001.jpg
                ...
            labels/
                img_001.txt   (YOLO format: class cx cy w h)
            classes.txt

    Returns:
        List of {"image_path": str, "labels": list[dict]} dicts.
    """
    raise NotImplementedError(
        "Vijay: Implement SCIN loader. "
        "SCIN dataset download: https://github.com/google-research-datasets/scin "
        "Use standard YOLO label format (class_id cx cy w h normalized)."
    )


def run_yolo_inference(
    model_path: str,
    images: list[dict],
    precision: str,
    hardware: HardwareTarget,
) -> dict:
    """
    Run YOLO11n inference and collect performance metrics.

    Args:
        model_path: Path to the YOLO model weights.
        images: Test set from load_scin_test_set().
        precision: One of "fp32", "fp16", "int8".
        hardware: Target hardware for inference.

    Returns:
        {
            "map_at_0.5": float,
            "fps": float,
            "latency_ms": float,
            "power_watts": float | None,  # None if hardware can't measure
            "per_class_results": {class_name: {"ap": float, "sensitivity": float, "specificity": float}}
        }

    TODO(vijay): Implement using Ultralytics YOLO API.
    For Sophgo: use the ONNX → MLIR → INT8 pipeline (see docs/architecture/sophgo-pipeline.md).
    For CPU: use ultralytics predict() directly.
    """
    raise NotImplementedError(
        "Vijay: Implement YOLO inference runner. "
        "Use ultralytics: `from ultralytics import YOLO; model = YOLO(model_path)`. "
        "Measure FPS with time.perf_counter() around the inference loop. "
        "For Sophgo, measure wall-clock time including TPU overhead."
    )


def compute_map(predictions: list, ground_truth: list, iou_threshold: float = 0.5) -> float:
    """
    Compute mean Average Precision at a given IoU threshold.

    TODO(vijay): Implement or use torchmetrics.detection.mean_ap.MeanAveragePrecision.
    """
    raise NotImplementedError("Vijay: Use torchmetrics MAP implementation.")


def update_results_csv(row: dict) -> None:
    """
    Append or update a benchmark result row in results.csv.

    Matches on (component, metric, hardware) and overwrites if found,
    appends if not found.
    """
    rows = []
    if RESULTS_CSV.exists():
        with open(RESULTS_CSV) as f:
            reader = csv.DictReader(f)
            rows = list(reader)

    # Find matching row to update
    key = (row["component"], row["metric"], row["hardware"])
    updated = False
    for i, existing in enumerate(rows):
        if (existing["component"], existing["metric"], existing["hardware"]) == key:
            rows[i] = row
            updated = True
            break

    if not updated:
        rows.append(row)

    with open(RESULTS_CSV, "w", newline="") as f:
        fieldnames = ["component", "metric", "baseline_value", "amtsa_value",
                      "improvement_pct", "date", "hardware", "dataset", "notes"]
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(rows)

    logger.info("Updated results.csv: component=%s metric=%s", row["component"], row["metric"])


def run_full_benchmark(
    model_name: str,
    dataset_path: str,
    hardware: HardwareTarget,
) -> None:
    """
    Run the complete FP32 vs FP16 vs INT8 benchmark suite.

    Produces 3 rows in results.csv per metric (mAP, FPS, latency, power).
    Saves detailed per-class results to scripts/benchmarks/<hardware>_<date>_full.json.
    """
    logger.info("Starting quantization benchmark: model=%s hardware=%s", model_name, hardware)

    test_images = load_scin_test_set(dataset_path)
    logger.info("Loaded %d test images from %s", len(test_images), dataset_path)

    all_results = {}

    for precision in PRECISION_LEVELS:
        model_path = f"models/{model_name}_{precision}.pt"  # adjust for Sophgo MLIR
        logger.info("Running inference: precision=%s", precision)

        metrics = run_yolo_inference(model_path, test_images, precision, hardware)
        all_results[precision] = metrics

        logger.info(
            "  precision=%s mAP=%.3f fps=%.1f latency_ms=%.1f",
            precision,
            metrics["map_at_0.5"],
            metrics["fps"],
            metrics["latency_ms"],
        )

    # Log mAP comparison: INT8 vs FP32 baseline
    fp32_map = all_results["fp32"]["map_at_0.5"]
    int8_map = all_results["int8"]["map_at_0.5"]
    improvement = ((int8_map - fp32_map) / fp32_map) * 100  # negative = accuracy drop

    update_results_csv({
        "component": "yolo_int8_quantization",
        "metric": "mAP@0.5",
        "baseline_value": fp32_map,
        "amtsa_value": int8_map,
        "improvement_pct": improvement,
        "date": str(date.today()),
        "hardware": hardware,
        "dataset": "SCIN test set",
        "notes": f"INT8 vs FP32. FP16={all_results['fp16']['map_at_0.5']:.3f}",
    })

    # Save full results for paper tables
    output_path = Path("scripts/benchmarks") / f"{hardware}_{date.today()}_full.json"
    with open(output_path, "w") as f:
        json.dump(all_results, f, indent=2)
    logger.info("Full results saved to %s", output_path)

    # Print paper-ready table
    print("\n=== QUANTIZATION BENCHMARK RESULTS ===")
    print(f"{'Precision':<12} {'mAP@0.5':<10} {'FPS':<8} {'Latency (ms)':<14} {'Power (W)':<10}")
    print("-" * 60)
    for p in PRECISION_LEVELS:
        r = all_results[p]
        power = f"{r['power_watts']:.1f}" if r.get("power_watts") else "N/A"
        print(f"{p:<12} {r['map_at_0.5']:<10.3f} {r['fps']:<8.1f} {r['latency_ms']:<14.1f} {power:<10}")
    print(f"\nINT8 mAP drop vs FP32: {improvement:.1f}%")


if __name__ == "__main__":
    parser = argparse.ArgumentParser(description="YOLO11n quantization benchmark")
    parser.add_argument("--model", default="yolo11n")
    parser.add_argument("--dataset", default="data/scin_test_set/")
    parser.add_argument(
        "--hardware",
        choices=["sophgo", "rpi4", "cpu", "jetson_nano"],
        default="sophgo",
    )
    args = parser.parse_args()
    run_full_benchmark(args.model, args.dataset, args.hardware)
