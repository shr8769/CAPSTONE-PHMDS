import os
import re

def process_directory(directory):
    for root, dirs, files in os.walk(directory):
        for file in files:
            if file.endswith('.tsx') or file.endswith('.ts'):
                path = os.path.join(root, file)
                with open(path, 'r', encoding='utf-8') as f:
                    content = f.read()
                
                original = content
                
                # Fix Badge variants that got incorrectly set to "ghost"
                content = content.replace('<Badge variant="ghost"', '<Badge variant="outline"')
                content = content.replace('<Badge variant={"ghost"}', '<Badge variant="outline"')
                
                # Fix Badge variants that got incorrectly set to "danger" instead of "critical"
                content = content.replace('<Badge variant="danger"', '<Badge variant="critical"')
                content = content.replace('variant={item.status === "cancelled" ? "danger"', 'variant={item.status === "cancelled" ? "critical"')
                
                # Fix Card hover={...} or hover={true} or hover
                content = re.sub(r'<Card\s+hover\b', '<Card', content)
                content = re.sub(r'hover=\{[^}]+\}', '', content)

                # Fix VitalCard color="blue" -> "indigo" and "red" -> "rose"
                content = content.replace('color="blue"', 'color="indigo"')
                content = content.replace('color="red"', 'color="rose"')

                # Remove Emojis (since it's Phase 1, strip all emojis again just in case the previous revert brought them back)
                emoji_pattern = re.compile(
                    "["
                    "\U0001f600-\U0001f64f"
                    "\U0001f300-\U0001f5ff"
                    "\U0001f680-\U0001f6ff"
                    "\U0001f1e0-\U0001f1ff"
                    "\U00002702-\U000027b0"
                    "\U000024c2-\U0001f251"
                    "]+", flags=re.UNICODE)
                content = emoji_pattern.sub(r'', content)
                
                if original != content:
                    with open(path, 'w', encoding='utf-8') as f:
                        f.write(content)
                    print(f"Updated {path}")

if __name__ == '__main__':
    process_directory('c:/phmds_capstone_final/src')
