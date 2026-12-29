"""Bekleyen kuponları Firebase'deki golKuponlar düğümüne yazar (site oradan okur)."""
import json, os, time, urllib.request
from google.oauth2 import service_account
from google.auth.transport.requests import Request

BASE = os.path.dirname(os.path.abspath(__file__))
KINDS = {"guvenli", "gunluk2", "gunluk34", "ms"}

with open(os.path.join(BASE, "docs", "data", "kuponlar.json"), encoding="utf-8") as f:
    data = json.load(f)
coupons = [
    {"kind": c["kind"], "odd": c["odd"], "p": c["p"], "status": c["status"],
     "legs": [{k: leg[k] for k in ("h", "a", "pick", "odd", "ts")} for leg in c["legs"]]}
    for c in data.get("coupons", [])
    if c.get("kind") in KINDS and c.get("status") == "bekliyor"
    and all(leg["ts"] > time.time() for leg in c.get("legs", []))
]
creds = service_account.Credentials.from_service_account_info(
    json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT_JSON"]),
    scopes=["https://www.googleapis.com/auth/firebase.database",
            "https://www.googleapis.com/auth/userinfo.email"])
creds.refresh(Request())
req = urllib.request.Request(
    os.environ["FIREBASE_DB_URL"].rstrip("/") + "/golKuponlar.json",
    data=json.dumps({"updated": int(time.time()), "coupons": coupons}).encode("utf-8"),
    method="PUT",
    headers={"Authorization": "Bearer " + creds.token, "Content-Type": "application/json"})
urllib.request.urlopen(req, timeout=60).read()
print(f"{len(coupons)} kupon yazıldı")
