import requests
import json
from pathlib import Path
import time



config_path = Path(__file__).resolve().parent / "config.json"
lastlogin = 0
id_token = None

with open(config_path, "r", encoding="utf-8") as file:
    config = json.load(file)

def login(config):
    try: 
        response = requests.post(
                f"https://identitytoolkit.googleapis.com/v1/accounts:signInWithPassword?key={config["apiKey"]}",
                json={"email" : config["email"], "password": config["password"], "returnSecureToken": True},
                timeout=10
        )
    except:
        print("Sem conexão")
        return None
    
    if (response.status_code == 200):
        dados = response.json()
        print("LOGIN COM SUCESSO")
        return dados["idToken"]
    else:
        return None

def HeartBeat(config, idToken, isOnline = True):

    try:
        response = requests.put(
                f"{config["databaseURL"]}/pc/status.json?auth={idToken}",
                json={"online": isOnline, "lastHeartBeat": {".sv": "timestamp"}},
                timeout=10
        )
    except:
        print("SEM CONEXÃO")
        return None

    
    print(response.status_code)
    if (response.status_code == 200):
        return response.status_code
    elif (response.status_code == 401):
        return response.status_code

# Monotic returns the time passed after computer has started in seconds
try:
    while True:
        if (not id_token or time.monotonic() - lastlogin >= 55 * 60):
            id_token = login(config)
            lastlogin = time.monotonic()
        if (id_token):
            status = HeartBeat(config, id_token)
            if (status == 401) :
                id_token = login(config)
        time.sleep(30)
except KeyboardInterrupt:
    if (id_token):
        HeartBeat(config, id_token, False)

