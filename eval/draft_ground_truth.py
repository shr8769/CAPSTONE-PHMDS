import os
import json
import csv
import base64
import requests
import time
from pathlib import Path
from dotenv import load_dotenv

load_dotenv()
api_key = os.environ.get('GROQ_API_KEY')

eval_dir = Path('eval')
images_dir = eval_dir / 'test_images'
csv_path = eval_dir / 'ground_truth.csv'

valid_exts = {'.jpg', '.jpeg', '.png', '.webp'}

def main():
    print('Drafting ground_truth.csv using Groq (Qwen 3.6 27B)...')
    
    with open(csv_path, 'w', newline='', encoding='utf-8') as f:
        writer = csv.writer(f)
        writer.writerow(['image_filename', 'drug_name', 'dose', 'frequency', 'duration'])
        
        image_files = [p for p in images_dir.iterdir() if p.suffix.lower() in valid_exts]
        
        for img_path in image_files:
            print(f'\nProcessing {img_path.name}...')
            try:
                with open(img_path, 'rb') as img_f:
                    b64 = base64.b64encode(img_f.read()).decode('utf-8')
                
                ext = img_path.suffix.lower()[1:]
                mime = f'image/{ext}'
                if ext == 'jpg': mime = 'image/jpeg'
                data_url = f'data:{mime};base64,{b64}'
                
                payload = {
                    'model': 'qwen/qwen3.6-27b',
                    'messages': [
                        {
                            'role': 'user',
                            'content': [
                                {'type': 'text', 'text': 'Extract every medicine you can read. Return ONLY a JSON object with a key "medicines" containing an array of objects with keys: name, dose, freq, duration. If a field is missing put N/A.'},
                                {'type': 'image_url', 'image_url': {'url': data_url}}
                            ]
                        }
                    ],
                    'response_format': {'type': 'json_object'},
                    'reasoning_effort': 'none',
                    'temperature': 0.1
                }
                
                headers = {'Authorization': f'Bearer {api_key}', 'Content-Type': 'application/json'}
                resp = requests.post('https://api.groq.com/openai/v1/chat/completions', headers=headers, json=payload)
                resp.raise_for_status()
                
                content = resp.json()['choices'][0]['message']['content']
                
                text = content.strip()
                if text.startswith('```json'): text = text[7:-3].strip()
                elif text.startswith('```'): text = text[3:-3].strip()
                
                try:
                    parsed = json.loads(text)
                    meds = parsed.get("medicines", [])
                except Exception as e:
                    print(f'  JSON Parse error: {text}')
                    continue
                
                if not meds:
                    writer.writerow([img_path.name, 'NO_MEDS_FOUND', 'N/A', 'N/A', 'N/A'])
                    print('  - NO_MEDS_FOUND')
                
                for med in meds:
                    writer.writerow([
                        img_path.name,
                        med.get('name', 'N/A'),
                        med.get('dose', 'N/A'),
                        med.get('freq', 'N/A'),
                        med.get('duration', 'N/A')
                    ])
                    med_name = med.get('name')
                    print(f'  - Added: {med_name}')
                    
            except Exception as e:
                print(f'  Error processing {img_path.name}: {e}')
                writer.writerow([img_path.name, f'ERROR: {str(e)}', 'N/A', 'N/A', 'N/A'])
            
            # Rate limiting for Groq vision models
            time.sleep(5)

    print(f'\nDone! Draft saved to {csv_path}')

if __name__ == "__main__":
    main()
