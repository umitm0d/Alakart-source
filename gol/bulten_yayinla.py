"""iddaa futbol bültenini golBulten'e, biten maç skorlarını golSonuc'a yazar (mağaza oradan okur)."""
import json
import os
import time
import urllib.request
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

from google.auth.transport.requests import Request
from google.oauth2 import service_account

from iddaa_collect import SB, ST, TR, get_json, market_odds

HORIZON = 48 * 3600
KEYS = {"1", "X", "2", "dc1x", "dc12", "dcx2", "o1.5", "u1.5", "o2.5", "u2.5", "o3.5", "u3.5",
        "kgv", "kgy", "i1", "iX", "i2"} | {"hf" + a + b for a in "102" for b in "102"}


def bulten():
    js = get_json(f"{SB}/events", {"st": 1, "type": 0, "version": 0})
    if not js or not js.get("isSuccess"):
        raise SystemExit("iddaa bülteni alınamadı")  # eski bülten yerinde kalsın
    comps = get_json(f"{SB}/competitions") or {}
    cname = {c["i"]: c["n"] for c in comps.get("data") or []}
    now = time.time()
    events = [e for e in js["data"]["events"] if 0 < e.get("d", 0) - now < HORIZON]

    def detail(e):
        d = get_json(f"{SB}/event/{e['i']}")
        ok = d and d.get("isSuccess") and d.get("data")
        return e, d["data"].get("m") if ok else e.get("m")

    out = {}
    with ThreadPoolExecutor(6) as ex:
        for e, markets in ex.map(detail, events):
            # Firebase anahtarında nokta olamaz: o2.5 -> o2_5
            o = {k.replace(".", "_"): v for k, v in market_odds(markets).items() if k in KEYS and v > 1}
            if o:
                out[str(e["i"])] = {"ts": e["d"], "lg": cname.get(e.get("ci"), ""),
                                    "h": e.get("hn", ""), "a": e.get("an", ""), "o": o}
    return out


def sonuclar():
    out = {}
    today = datetime.now(TR).date()
    for back in range(4):
        js = get_json(f"{ST}/live-results", {"sportId": 1, "date": (today - timedelta(days=back)).isoformat()})
        if not js or not js.get("isSuccess"):
            continue
        for eid, s in (js["data"].get("sc") or {}).items():
            h, a = s.get("ht") or {}, s.get("at") or {}
            if s.get("s") != 6 or "c" not in h or "c" not in a:
                continue
            out[str(eid)] = {k: v for k, v in (("fh", h["c"]), ("fa", a["c"]),
                                               ("hh", h.get("ht")), ("ha", a.get("ht"))) if v is not None}
    return out


def main():
    creds = service_account.Credentials.from_service_account_info(
        json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT_JSON"]),
        scopes=["https://www.googleapis.com/auth/firebase.database",
                "https://www.googleapis.com/auth/userinfo.email"])
    creds.refresh(Request())
    base = os.environ["FIREBASE_DB_URL"].rstrip("/")

    def yaz(path, method, data):
        req = urllib.request.Request(
            f"{base}/{path}.json", data=json.dumps(data).encode(), method=method,
            headers={"Authorization": "Bearer " + creds.token, "Content-Type": "application/json"})
        urllib.request.urlopen(req, timeout=60).read()

    s = sonuclar()
    if s:
        yaz("golSonuc", "PATCH", s)  # PATCH: eski sonuçlar silinmez
    b = bulten()
    yaz("golBulten", "PUT", {"updated": int(time.time()), "maclar": b})
    print(f"{len(b)} maç, {len(s)} sonuç yazıldı")


if __name__ == "__main__":
    main()
