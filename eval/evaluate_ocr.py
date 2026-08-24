#!/usr/bin/env python3
"""
PHMDS Prescription OCR Evaluation Harness
==========================================
Measures extraction accuracy against a manually-labelled ground truth set.

Usage:
    python eval/evaluate_ocr.py                  # run all images
    python eval/evaluate_ocr.py --limit 5        # test on first 5 images only
    python eval/evaluate_ocr.py --images-dir /path/to/custom/images

This script is READ-ONLY. It does not modify any production code or data.
It ports the exact API call from src/utils/geminiOcr.ts so we are measuring
the real production configuration.
"""

import argparse
import base64
import csv
import json
import os
import re
import sys
import time
from collections import defaultdict
from pathlib import Path

import requests
from rapidfuzz import fuzz

# ---------------------------------------------------------------------------
# Config — mirrors src/utils/geminiOcr.ts exactly
# ---------------------------------------------------------------------------
GROQ_API_URL = "https://api.groq.com/openai/v1/chat/completions"
PRIMARY_MODEL = os.environ.get("VITE_GROQ_VISION_MODEL", "qwen/qwen3.6-27b")
FALLBACK_MODEL = "qwen/qwen3.6-27b"

# Fuzzy match threshold for drug name matching (same as production cleanup_stage.py)
DRUG_MATCH_THRESHOLD = 80

# Supported image extensions
IMAGE_EXTENSIONS = {".jpg", ".jpeg", ".png", ".webp", ".bmp"}

EVAL_DIR = Path(__file__).parent
TEST_IMAGES_DIR = EVAL_DIR / "test_images"
GROUND_TRUTH_CSV = EVAL_DIR / "ground_truth.csv"
RESULTS_CSV = EVAL_DIR / "results.csv"

# ---------------------------------------------------------------------------
# Extraction prompt — exact copy from src/utils/geminiOcr.ts callGroqVision()
# ---------------------------------------------------------------------------
EXTRACTION_PROMPT = """You are a medical transcription AI. Extract all medicines from this handwritten prescription image.

Output a JSON array of medicines. Each element must have exactly these fields:
{"name":"string","dose":"string","freq":"string","duration":"string"}

Rules:
- Extract every medicine visible in the image
- If a field is not readable, use "N/A"
- If no medicines found, return []
- Do not add any explanation, prose, or code fences — output only the JSON array"""


# ---------------------------------------------------------------------------
# Defensive JSON parser — mirrors safeJsonParse() in geminiOcr.ts
# ---------------------------------------------------------------------------
def safe_json_parse(raw: str) -> list:
    """
    Handles three known failure modes from Groq qwen models:
    1. <think>...</think> blocks before JSON
    2. ```json ... ``` code fence wrapping
    3. Prose prefix/suffix around the JSON array
    """
    # Layer 1: strip <think> blocks
    cleaned = re.sub(r"<think>[\s\S]*?</think>", "", raw, flags=re.IGNORECASE).strip()

    # Layer 2: strip markdown code fences
    if cleaned.startswith("```json"):
        cleaned = cleaned[7:]
    elif cleaned.startswith("```"):
        cleaned = cleaned[3:]
    if cleaned.endswith("```"):
        cleaned = cleaned[:-3]
    cleaned = cleaned.strip()

    # Layer 3: find the JSON array even if prose surrounds it
    array_start = cleaned.find("[")
    array_end = cleaned.rfind("]")
    if array_start != -1 and array_end != -1:
        cleaned = cleaned[array_start:array_end + 1]

    parsed = json.loads(cleaned)
    if not isinstance(parsed, list):
        raise ValueError(f"Expected JSON array, got {type(parsed).__name__}")

    return [
        {
            "name": m.get("name") or m.get("medicine_name") or "Unknown",
            "dose": m.get("dose") or m.get("dosage") or m.get("strength") or "N/A",
            "freq": m.get("freq") or m.get("frequency") or "N/A",
            "duration": m.get("duration") or "N/A",
        }
        for m in parsed
    ]


# ---------------------------------------------------------------------------
# Groq API call — exact port of callGroqVision() + extractMedicinesFromImage()
# ---------------------------------------------------------------------------
def image_to_data_url(image_path: Path) -> str:
    suffix = image_path.suffix.lower()
    mime_map = {".jpg": "image/jpeg", ".jpeg": "image/jpeg", ".png": "image/png",
                ".webp": "image/webp", ".bmp": "image/bmp"}
    mime = mime_map.get(suffix, "image/jpeg")
    with open(image_path, "rb") as f:
        b64 = base64.b64encode(f.read()).decode("utf-8")
    return f"data:{mime};base64,{b64}"


def call_groq_vision(data_url: str, api_key: str, model: str) -> requests.Response:
    return requests.post(
        GROQ_API_URL,
        headers={
            "Content-Type": "application/json",
            "Authorization": f"Bearer {api_key}",
        },
        json={
            "model": model,
            "reasoning_effort": "none",          # disables <think> for qwen3 models
            "response_format": {"type": "json_object"},  # Groq JSON mode
            "messages": [
                {
                    "role": "user",
                    "content": [
                        {"type": "text", "text": EXTRACTION_PROMPT},
                        {"type": "image_url", "image_url": {"url": data_url}},
                    ],
                }
            ],
            "temperature": 0.1,
            "max_tokens": 1024,
        },
        timeout=30,
    )


def extract_medicines(image_path: Path, api_key: str, model: str = PRIMARY_MODEL) -> list:
    """
    Mirrors extractMedicinesFromImage() including the model_decommissioned fallback.
    Returns list of dicts or raises on failure.
    """
    data_url = image_to_data_url(image_path)
    resp = call_groq_vision(data_url, api_key, model)

    if not resp.ok:
        try:
            err_body = resp.json()
        except Exception:
            err_body = {"error": {"message": resp.text[:200]}}

        err_code = err_body.get("error", {}).get("code", "")
        err_msg = err_body.get("error", {}).get("message", str(err_body)[:200])

        if err_code == "model_decommissioned" and model != FALLBACK_MODEL:
            print(f"    [WARN] Model '{model}' decommissioned — retrying with '{FALLBACK_MODEL}'")
            return extract_medicines(image_path, api_key, FALLBACK_MODEL)

        raise RuntimeError(f"Groq API error {resp.status_code}: {err_msg}")

    data = resp.json()
    text = data.get("choices", [{}])[0].get("message", {}).get("content", "")
    if not text.strip():
        raise ValueError("Empty response from Groq Vision")

    return safe_json_parse(text)


# ---------------------------------------------------------------------------
# Matching logic — fuzzy drug name match, then field-level exact match
# ---------------------------------------------------------------------------
def normalize(s: str) -> str:
    """Lowercase + strip whitespace for field comparison."""
    return s.lower().strip() if s else ""


def match_drugs(extracted: list, ground_truth_drugs: list) -> list:
    """
    For each GT drug, find the best fuzzy match in extracted list (threshold=80).
    Returns list of (gt_drug, matched_extraction_or_None, name_matched: bool).
    Used extractions are consumed (one-to-one matching).
    """
    remaining = list(extracted)
    matches = []

    for gt in ground_truth_drugs:
        gt_name = gt["drug_name"]
        best_score = 0
        best_idx = -1

        for i, ext in enumerate(remaining):
            score = fuzz.WRatio(normalize(gt_name), normalize(ext["name"]))
            if score > best_score:
                best_score = score
                best_idx = i

        if best_score >= DRUG_MATCH_THRESHOLD and best_idx != -1:
            matched_ext = remaining.pop(best_idx)
            matches.append((gt, matched_ext, True))
        else:
            matches.append((gt, None, False))  # missed / false negative

    return matches


# ---------------------------------------------------------------------------
# Load ground truth CSV
# ---------------------------------------------------------------------------
def load_ground_truth(csv_path: Path) -> dict:
    """Returns {image_filename: [{'drug_name', 'dose', 'frequency', 'duration'}]}"""
    gt = defaultdict(list)
    with open(csv_path, newline="", encoding="utf-8") as f:
        reader = csv.DictReader(f)
        required = {"image_filename", "drug_name", "dose", "frequency", "duration"}
        if not required.issubset(set(reader.fieldnames or [])):
            missing = required - set(reader.fieldnames or [])
            raise ValueError(f"ground_truth.csv missing columns: {missing}")
        for row in reader:
            filename = row["image_filename"].strip()
            if filename:
                gt[filename].append({
                    "drug_name": row["drug_name"].strip(),
                    "dose": row["dose"].strip(),
                    "frequency": row["frequency"].strip(),
                    "duration": row["duration"].strip(),
                })
    return dict(gt)


# ---------------------------------------------------------------------------
# Main evaluation loop
# ---------------------------------------------------------------------------
def run_evaluation(args):
    api_key = os.environ.get("GROQ_API_KEY") or os.environ.get("VITE_GROQ_API_KEY")
    if not api_key:
        print("ERROR: GROQ_API_KEY environment variable is not set.")
        print("       Set it with: $env:GROQ_API_KEY='gsk_...'")
        sys.exit(1)

    images_dir = Path(args.images_dir)
    if not images_dir.exists():
        print(f"ERROR: Test images directory not found: {images_dir}")
        sys.exit(1)

    if not GROUND_TRUTH_CSV.exists():
        print(f"ERROR: Ground truth CSV not found: {GROUND_TRUTH_CSV}")
        sys.exit(1)

    # Load ground truth
    ground_truth = load_ground_truth(GROUND_TRUTH_CSV)

    # Collect image files that have ground truth entries
    all_images = sorted(
        p for p in images_dir.iterdir()
        if p.suffix.lower() in IMAGE_EXTENSIONS
    )

    if not all_images:
        print(f"ERROR: No images found in {images_dir}")
        print("       Add .jpg/.png prescription photos and fill in ground_truth.csv")
        sys.exit(1)

    # Filter to only images that have GT (warn on extras)
    eval_images = [p for p in all_images if p.name in ground_truth]
    skipped = [p.name for p in all_images if p.name not in ground_truth]

    if skipped:
        print(f"[INFO] {len(skipped)} image(s) have no ground truth entry — skipping: {skipped}")

    if not eval_images:
        print("ERROR: None of the images in test_images/ have entries in ground_truth.csv")
        print("       Check that filenames match exactly (case-sensitive).")
        sys.exit(1)

    # Apply --limit flag
    if args.limit and args.limit > 0:
        eval_images = eval_images[:args.limit]
        print(f"[INFO] --limit {args.limit}: evaluating {len(eval_images)} of {len(all_images)} images")

    # ---------------------------------------------------------------------------
    # Per-image evaluation
    # ---------------------------------------------------------------------------
    per_image_results = []

    total_images = len(eval_images)
    valid_extractions = 0
    total_gt_drugs = 0
    matched_drug_count = 0
    total_fields = 0       # dose + frequency + duration per matched drug = 3 each
    correct_fields = 0
    false_negatives = 0

    print(f"\nEvaluating {total_images} images against ground truth...\n")
    print(f"{'Image':<35} {'GT Drugs':>8} {'Extracted':>9} {'Matched':>7} {'Fields':>6}")
    print("-" * 70)

    for image_path in eval_images:
        gt_drugs = ground_truth[image_path.name]
        n_gt = len(gt_drugs)
        total_gt_drugs += n_gt

        # Call production API
        extraction_ok = False
        extracted = []
        error_msg = ""

        try:
            extracted = extract_medicines(image_path, api_key)
            extraction_ok = True
            valid_extractions += 1
        except Exception as e:
            error_msg = str(e)[:120]
            print(f"  [FAIL] {image_path.name}: {error_msg}")

        # Match extracted to GT
        matches = match_drugs(extracted, gt_drugs)

        img_matched = 0
        img_correct_fields = 0
        img_total_fields = 0

        per_drug_rows = []
        for gt, ext, name_matched in matches:
            if name_matched and ext:
                matched_drug_count += 1
                img_matched += 1

                # Field-level exact match (strict, after normalize)
                fields = [
                    ("dose", gt["dose"], ext.get("dose", "N/A")),
                    ("frequency", gt["frequency"], ext.get("freq", "N/A")),
                    ("duration", gt["duration"], ext.get("duration", "N/A")),
                ]
                for field_name, gt_val, ext_val in fields:
                    total_fields += 1
                    img_total_fields += 1
                    if normalize(gt_val) == normalize(ext_val):
                        correct_fields += 1
                        img_correct_fields += 1

                per_drug_rows.append({
                    "image": image_path.name,
                    "gt_drug": gt["drug_name"],
                    "gt_dose": gt["dose"],
                    "gt_frequency": gt["frequency"],
                    "gt_duration": gt["duration"],
                    "ext_drug": ext.get("name", ""),
                    "ext_dose": ext.get("dose", ""),
                    "ext_frequency": ext.get("freq", ""),
                    "ext_duration": ext.get("duration", ""),
                    "name_matched": "YES",
                    "dose_correct": "YES" if normalize(gt["dose"]) == normalize(ext.get("dose","")) else "NO",
                    "freq_correct": "YES" if normalize(gt["frequency"]) == normalize(ext.get("freq","")) else "NO",
                    "dur_correct": "YES" if normalize(gt["duration"]) == normalize(ext.get("duration","")) else "NO",
                })
            else:
                false_negatives += 1
                per_drug_rows.append({
                    "image": image_path.name,
                    "gt_drug": gt["drug_name"],
                    "gt_dose": gt["dose"],
                    "gt_frequency": gt["frequency"],
                    "gt_duration": gt["duration"],
                    "ext_drug": "MISSED",
                    "ext_dose": "",
                    "ext_frequency": "",
                    "ext_duration": "",
                    "name_matched": "NO",
                    "dose_correct": "NO",
                    "freq_correct": "NO",
                    "dur_correct": "NO",
                })

        field_acc_str = (
            f"{img_correct_fields}/{img_total_fields}"
            if img_total_fields > 0 else "—"
        )

        status = "OK" if extraction_ok else "ERR"
        print(f"  [{status}] {image_path.name:<30} {n_gt:>8} {len(extracted):>9} {img_matched:>7}  {field_acc_str:>6}")

        per_image_results.extend(per_drug_rows)

        # Respect API rate limits
        time.sleep(0.5)

    # ---------------------------------------------------------------------------
    # Write results.csv
    # ---------------------------------------------------------------------------
    results_csv_path = EVAL_DIR / "results.csv"
    fieldnames = [
        "image", "gt_drug", "gt_dose", "gt_frequency", "gt_duration",
        "ext_drug", "ext_dose", "ext_frequency", "ext_duration",
        "name_matched", "dose_correct", "freq_correct", "dur_correct"
    ]
    with open(results_csv_path, "w", newline="", encoding="utf-8") as f:
        writer = csv.DictWriter(f, fieldnames=fieldnames)
        writer.writeheader()
        writer.writerows(per_image_results)

    # ---------------------------------------------------------------------------
    # Console summary
    # ---------------------------------------------------------------------------
    json_rate_pct = round(valid_extractions / total_images * 100) if total_images else 0
    drug_acc_pct = round(matched_drug_count / total_gt_drugs * 100) if total_gt_drugs else 0
    field_acc_pct = round(correct_fields / total_fields * 100) if total_fields else 0

    print("\n" + "=" * 50)
    print("=== OCR Evaluation Results (strict exact-match) ===")
    print("=" * 50)
    print(f"Images tested:               {total_images}")
    print(f"Valid JSON extraction rate:  {json_rate_pct}% ({valid_extractions}/{total_images})")
    print(f"Drug name accuracy:          {drug_acc_pct}% ({matched_drug_count}/{total_gt_drugs} drugs correctly identified)")
    print(f"Field-level accuracy:        {field_acc_pct}% ({correct_fields}/{total_fields} fields correct)")
    print(f"Missed drugs (false neg):    {false_negatives}")
    print(f"\nNote: Field accuracy uses strict exact-match after lowercasing/whitespace trim.")
    print(f"      Synonyms (e.g. 'BD' vs 'twice daily') count as incorrect.")
    print(f"\nSee {results_csv_path} for per-image breakdown.")
    print("=" * 50)


# ---------------------------------------------------------------------------
# Entry point
# ---------------------------------------------------------------------------
if __name__ == "__main__":
    parser = argparse.ArgumentParser(
        description="Evaluate PHMDS Prescription OCR accuracy against ground truth."
    )
    parser.add_argument(
        "--limit",
        type=int,
        default=0,
        metavar="N",
        help="Only evaluate the first N images (0 = all). Use for quick smoke tests.",
    )
    parser.add_argument(
        "--images-dir",
        type=str,
        default=str(TEST_IMAGES_DIR),
        metavar="PATH",
        help=f"Path to test images directory (default: {TEST_IMAGES_DIR})",
    )
    args = parser.parse_args()
    run_evaluation(args)
