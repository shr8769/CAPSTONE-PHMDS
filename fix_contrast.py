import re

def update_file(filename):
    with open(filename, 'r', encoding='utf-8') as f:
        text = f.read()

    # Contrast bumps
    text = re.sub(r'text-slate-500', 'text-slate-400', text)
    text = re.sub(r'text-slate-600', 'text-slate-400', text)
    text = re.sub(r'border-slate-800', 'border-slate-700', text)

    # Make sure all LIVE badges are emerald-500 and not teal-500 or emerald-600
    text = re.sub(r'bg-teal-500', 'bg-emerald-500', text)
    text = re.sub(r'text-teal-400', 'text-emerald-400', text)
    text = re.sub(r'border-teal-500', 'border-emerald-500', text)

    # Change buttons that should be secondary
    # If there's a button with "variant='primary'" that says Scan Rx, change to secondary
    text = re.sub(r'variant="primary"([^>]*>.*?Scan Rx.*?</Button>)', r'variant="secondary"\1', text, flags=re.DOTALL)
    
    with open(filename, 'w', encoding='utf-8') as f:
        f.write(text)
        print(f'Done {filename}')

update_file('src/components/Doctorportal.tsx')
update_file('src/components/PatientPortal.tsx')
