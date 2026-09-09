import re

with open('src/components/PatientPortal.tsx', 'r', encoding='utf-8') as f:
    text = f.read()

buttons = re.findall(r'<Button[^>]*className=[\'\"`]([^\'\"`>]+)[\'\"`]', text)
for i, b in enumerate(buttons):
    print(f"Btn {i}: {b}")
