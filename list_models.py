import os
from google import genai

def main():
    root_dir = os.path.dirname(__file__)
    env_path = os.path.join(root_dir, '.env')
    if os.path.exists(env_path):
        with open(env_path, 'r', encoding='utf-8-sig') as f:
            for line in f:
                line = line.strip()
                if '=' in line and not line.startswith('#'):
                    k, v = line.split('=', 1)
                    os.environ[k.strip()] = v.strip()

    api_key = os.environ.get("GEMINI_API_KEY")
    print(f"Loaded API Key: {api_key[:10]}...")
    
    try:
        client = genai.Client(api_key=api_key)
        models = client.models.list()
        print("\nAvailable Models for generateContent:")
        for m in models:
            print(f" - {m.name}")
    except Exception as e:
        print(f"Error listing models: {e}")

if __name__ == "__main__":
    main()
