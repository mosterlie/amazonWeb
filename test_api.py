import urllib.request
import urllib.error
import json

def test_api():
    base_url = "http://localhost:3000"
    api_key = "sk-ODJA9o9o0OYGmQ2HBjaye399NgZuHZKYevivm9WsztXwppMK"
    
    # We will try both the uppercase and lowercase model name.
    models = ["gpt-5.4"]
    
    headers = {
        "Authorization": f"Bearer {api_key}",
        "Content-Type": "application/json"
    }
    
    # We configure a urllib proxy handler that bypasses all proxies to prevent local proxy (like Clash) issues.
    proxy_handler = urllib.request.ProxyHandler({})
    opener = urllib.request.build_opener(proxy_handler)
    
    print("=== Testing API Status & Models ===")
    
    # 1. First let's check /v1/models to see what is available
    models_url = f"{base_url}/v1/models"
    req = urllib.request.Request(models_url, headers=headers, method="GET")
    try:
        with opener.open(req, timeout=10) as response:
            res_data = response.read().decode('utf-8')
            models_info = json.loads(res_data)
            available_models = [m.get("id") for m in models_info.get("data", [])]
            print(f"Successfully connected! Available models in API key: {available_models}\n")
    except Exception as e:
        print(f"Failed to fetch models list from {models_url}: {e}\n")
    
    # 2. Test chat completions
    chat_url = f"{base_url}/v1/chat/completions"
    
    for model in models:
        print(f"Testing model: {model} ...")
        payload = {
            "model": model,
            "messages": [
                {"role": "user", "content": "Hello, 你是什么模型.给我详细介绍你，以及具体的小版本是多少"}
            ],
            "temperature": 0.7
        }
        
        data = json.dumps(payload).encode('utf-8')
        req = urllib.request.Request(chat_url, data=data, headers=headers, method="POST")
        
        try:
            with opener.open(req, timeout=10) as response:
                status_code = response.getcode()
                res_data = response.read().decode('utf-8')
                result = json.loads(res_data)
                
                print(f"Status Code: {status_code}")
                print("Response JSON:")
                print(json.dumps(result, indent=2, ensure_ascii=False))
                
                content = result["choices"][0]["message"]["content"]
                print(f"\nSUCCESS! Reply from model '{model}': {content}\n")
                return  # Stop if successful
                
        except urllib.error.HTTPError as e:
            print(f"HTTP Error {e.code}: {e.reason}")
            try:
                error_body = e.read().decode('utf-8')
                error_json = json.loads(error_body)
                print("Error Details:")
                print(json.dumps(error_json, indent=2, ensure_ascii=False))
            except Exception:
                pass
        except Exception as e:
            print(f"Connection/Other Error: {e}")
        print("-" * 60)

if __name__ == "__main__":
    test_api()
