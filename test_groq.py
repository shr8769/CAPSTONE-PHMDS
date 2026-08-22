import urllib.request, json, os, urllib.error
req = urllib.request.Request(
    'https://api.groq.com/openai/v1/chat/completions',
    headers={
        'Authorization': 'Bearer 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',
        'Content-Type': 'application/json'
    },
    data=json.dumps({
        'model': 'llama3-8b-8192',
        'messages': [{'role': 'user', 'content': 'health check'}]
    }).encode('utf-8')
)
try:
    urllib.request.urlopen(req)
except urllib.error.HTTPError as e:
    print("Code:", e.code)
    print("Body:", e.read().decode('utf-8'))
