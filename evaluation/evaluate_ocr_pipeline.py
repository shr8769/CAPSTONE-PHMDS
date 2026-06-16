import logging

logging.basicConfig(level=logging.INFO)
logger = logging.getLogger(__name__)

def evaluate_metrics(predictions, ground_truth):
    logger.info("Evaluating PHMDS Safety Metrics...")
    
    total = len(predictions)
    silently_wrong = 0
    correctly_flagged = 0
    
    for pred, gt in zip(predictions, ground_truth):
        is_wrong = pred["extracted"] != gt["truth"]
        is_flagged = pred["needs_human_review"]
        
        if is_wrong and not is_flagged:
            silently_wrong += 1
        elif is_wrong and is_flagged:
            correctly_flagged += 1
            
    print(f"\n--- EVALUATION RESULTS ---")
    print(f"Total Prescriptions Evaluated: {total}")
    print(f"Silently Wrong (High Confidence, Factually Incorrect): {silently_wrong}")
    print(f"Correctly Flagged (Low Confidence/LASA, Routed to Review): {correctly_flagged}")
    print("\nGOAL STATUS: " + ("PASS" if silently_wrong == 0 else "FAIL"))
    print("Explanation: 'Silently Wrong' must be exactly 0 for clinical safety approval.")

if __name__ == "__main__":
    # Mock evaluation data for the Capstone pipeline testing
    preds = [
        {"extracted": "Ceftriaxone", "needs_human_review": True},  # LASA Flagged correctly
        {"extracted": "Augmentin", "needs_human_review": False}     # Cleanly extracted correctly
    ]
    gt = [
        {"truth": "Cefotaxime"},
        {"truth": "Augmentin"}
    ]
    evaluate_metrics(preds, gt)
