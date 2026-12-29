"""Bekleyen kuponları Firebase'deki golKuponlar düğümüne yazar (site oradan okur)."""
import json, os, time, urllib.request
from math import prod
import kupon as K
from google.oauth2 import service_account
from google.auth.transport.requests import Request

BASE = os.path.dirname(os.path.abspath(__file__))
KINDS = {"guvenli", "gunluk2", "gunluk34", "ms"}

with open(os.path.join(BASE, "docs", "data", "kuponlar.json"), encoding="utf-8") as f:
    data = json.load(f)
# her türden yalnızca en son hazırlanan grup yayınlanır (eski çalıştırmaların kuponları gözükmez)
son = {}
for c in data.get("coupons", []):
    son[c.get("kind")] = max(son.get(c.get("kind"), 0), c.get("created", 0))
coupons = [
    {"kind": c["kind"], "odd": c["odd"], "p": c["p"], "status": c["status"],
     "legs": [{k: leg[k] for k in ("h", "a", "pick", "odd", "ts")} for leg in c["legs"]]}
    for c in data.get("coupons", [])
    if c.get("kind") in KINDS and c.get("status") == "bekliyor"
    and c.get("created", 0) == son[c.get("kind")]
    and all(leg["ts"] > time.time() for leg in c.get("legs", []))
]

# son 3 günün tutan kuponları (sohbette duyurulur)
kazanan = [{"kind": c["kind"], "odd": c["odd"],
            "legs": [{k: leg[k] for k in ("h", "a", "pick", "odd", "ts")} for leg in c["legs"]]}
           for c in data.get("coupons", [])
           if c.get("kind") in KINDS and c.get("status") == "kazandı" and c.get("legs")
           and time.time() - 3 * 86400 < max(leg["ts"] for leg in c["legs"]) < time.time() - 105 * 60]


def tum_lig_kuponlari(now):
    """Bültendeki TÜM liglerin, iddaa oranı olan tüm pazarlarından beklenen getirisi (olasılık x oran) en yüksek seçimler."""
    table = K.build_calib(K.load("fs_matches.json"), K.load("fs_odds.json"))
    events = K.with_ext([e for e in K.load("iddaa.json").values() if "fh" not in e and e.get("odds")],
                        [e for e in K.load("fs_upcoming.json").values() if e.get("odds")])
    # anahtarlar açıkça verilir ki İY KG de taransın
    keys = {k for g in K.groups() for k in g} | {"dc1x", "dc12", "dcx2"}
    cands = K.candidates(events, table, now + K.MIN_LEAD, now + 36 * 3600, 1.30, 15.0, min_n=100, keys=keys)
    cands = [c for c in cands if c["bk"] == "iddaa"]   # yalnızca iddaa'da oynanabilen
    out = []
    for kind, min_p in (("deger", 0.45), ("yuksekoran", 0.25)):
        value = lambda c: c["p"] * c["odd"]
        best = K.best_per_match([c for c in cands if c["p"] >= min_p and (kind == "deger" or c["odd"] >= 2.5)], value)[:5]
        if len(best) == 5:
            out.append({"kind": kind, "odd": round(prod(c["odd"] for c in best), 2),
                        "p": round(prod(c["p"] for c in best), 4), "status": "bekliyor",
                        "legs": [{k: c[k] for k in ("h", "a", "pick", "odd", "ts")} for c in best]})
    # İY/MS: 3 maç, en olası seçimler. iddaa oranı yoksa yabancı site oranı kullanılır ve işaretlenir.
    hf = K.candidates(events, table, now + K.MIN_LEAD, now + 36 * 3600, 1.70, 60.0, min_n=40,
                      keys={"hf" + x for x in K.HF})
    best = K.best_per_match(hf, lambda c: c["p"])[:3]
    if len(best) == 3:
        out.append({"kind": "iymstum", "odd": round(prod(c["odd"] for c in best), 2),
                    "p": round(prod(c["p"] for c in best), 4), "status": "bekliyor",
                    "legs": [{k: c[k] for k in ("h", "a", "pick", "odd", "ts", "bk")} for c in best]})
    return out


coupons = tum_lig_kuponlari(int(time.time())) + coupons
creds = service_account.Credentials.from_service_account_info(
    json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT_JSON"]),
    scopes=["https://www.googleapis.com/auth/firebase.database",
            "https://www.googleapis.com/auth/userinfo.email"])
creds.refresh(Request())
req = urllib.request.Request(
    os.environ["FIREBASE_DB_URL"].rstrip("/") + "/golKuponlar.json",
    data=json.dumps({"updated": int(time.time()), "coupons": coupons, "kazanan": kazanan}).encode("utf-8"),
    method="PUT",
    headers={"Authorization": "Bearer " + creds.token, "Content-Type": "application/json"})
urllib.request.urlopen(req, timeout=60).read()
print(f"{len(coupons)} kupon yazıldı")
