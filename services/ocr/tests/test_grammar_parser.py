import pytest
import os
import sys

# Add layer 3 to path
sys.path.append(os.path.abspath(os.path.join(os.path.dirname(__file__), '..')))
from agents.parser_stage import PrescriptionGrammarParser

@pytest.fixture
def parser():
    return PrescriptionGrammarParser()

def test_numeric_triplets(parser):
    cleanup_mock = {"cleaned_text": "1-0-1", "matched_meds": ["Augmentin"], "overall_confidence": 0.9}
    res = parser.parse(cleanup_mock)
    assert res["prescriptions"][0]["frequency"] == "Twice daily"

def test_fractions(parser):
    # Testing that it doesn't crash on unicode fractions
    cleanup_mock = {"cleaned_text": "½-0-1", "matched_meds": ["Augmentin"], "overall_confidence": 0.9}
    res = parser.parse(cleanup_mock)
    assert res["prescriptions"] is not None

def test_missing_duration(parser):
    # Missing duration is valid for chronic meds, must not crash
    cleanup_mock = {"cleaned_text": "1-0-0", "matched_meds": ["Pan D"], "overall_confidence": 0.9}
    res = parser.parse(cleanup_mock)
    assert res["prescriptions"][0]["duration"] is None
    
def test_ocr_confusion_normalization(parser):
    # 'l' instead of '1', 'O' instead of '0'
    cleanup_mock = {"cleaned_text": "l-O-l", "matched_meds": ["Augmentin"], "overall_confidence": 0.9}
    res = parser.parse(cleanup_mock)
    assert res["prescriptions"][0]["frequency"] == "Twice daily"
