import re

with open('firebase_hameed.ts', 'r', encoding='utf-16le') as f:
    text = f.read()

start_str = "// --- NEW COMMERCIAL REAL-TIME SYNC ENGINE ---"
parts = text.split(start_str)
if len(parts) > 1:
    content = parts[1]
    
    webrtc_split = content.split("WEBRTC SIGNALING via Firestore")
    target_content = webrtc_split[0]
    
    admin_split = content.split("ADMIN FUNCTIONS")
    admin_content = ""
    if len(admin_split) > 1:
        admin_content_raw = admin_split[1]
        admin_lines = admin_content_raw.splitlines()
        admin_content = "\n".join(admin_lines[1:])
        
    with open('src/utils/firebase.ts', 'a', encoding='utf-8') as out:
        out.write('\n\n// --- NEW COMMERCIAL REAL-TIME SYNC ENGINE ---\n')
        
        # Remove any leading 'G' gibberish lines 
        clean_lines = []
        for line in target_content.splitlines():
            if not line.startswith('// G'):
                clean_lines.append(line)
        out.write("\n".join(clean_lines))
        
        out.write('\n\n// --- ADMIN FUNCTIONS ---\n')
        clean_admin = []
        for line in admin_content.splitlines():
            if not line.startswith('G'):
                clean_admin.append(line)
        out.write("\n".join(clean_admin))
