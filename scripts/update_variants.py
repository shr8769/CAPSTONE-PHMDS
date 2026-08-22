import os

def process_directory(directory):
    for root, dirs, files in os.walk(directory):
        for file in files:
            if file.endswith('.tsx') or file.endswith('.ts'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                original = content
                
                # Button variant
                content = content.replace('variant="outline"', 'variant="ghost"')
                # Badge variant
                content = content.replace('variant="danger"', 'variant="critical"')
                # VitalCard colors
                content = content.replace('color="blue"', 'color="indigo"')
                content = content.replace('color="red"', 'color="rose"')
                
                # Card hover attr
                content = content.replace('<Card hover', '<Card')
                content = content.replace(' hover>', '>')
                
                if original != content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(content)
                    print(f"Updated {path}")

if __name__ == '__main__':
    process_directory('c:/phmds_capstone_final/src')
