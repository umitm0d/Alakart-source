"""Bekleyen kuponları Firebase'deki golKuponlar düğümüne yazar (site oradan okur)."""
import hashlib, json, os, time, urllib.request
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
def ayak(leg):
    return {**{k: leg[k] for k in ("h", "a", "pick", "odd", "ts", "id", "r", "score") if k in leg},
               **({"k": leg["k"].replace(".", "_")} if leg.get("k") else {})}


coupons = [
    {"kind": c["kind"], "odd": c["odd"], "p": c["p"], "status": c["status"],
     "legs": [ayak(leg) for leg in c["legs"]]}
    for c in data.get("coupons", [])
    if c.get("kind") in KINDS and c.get("status") == "bekliyor"
    and c.get("created", 0) == son[c.get("kind")]
    and all(leg["ts"] > time.time() for leg in c.get("legs", []))
]
# Güvenli ve günün kuponundan yalnızca en olası 1'er tane (önceden hazırlanmış fazlalar da gizlenir)
TEK = ("guvenli", "gunluk2")
en_iyi = {c["kind"]: c for c in sorted(coupons, key=lambda c: c["p"])}
coupons = [c for c in coupons if c["kind"] not in TEK or c is en_iyi[c["kind"]]]

from analiz import kupon_analizi

for c in coupons:
    for leg in c["legs"]:
        _, satirlar, yeterli = kupon_analizi(leg["h"], leg["a"], leg["ts"])
        if yeterli:  # iki takımda da en az 3 maç yoksa analiz gösterme
            leg["an"] = satirlar


def anahtar(c):
    """Kuponun değişmeyen kimliği: tür + maçlar + seçimler."""
    ham = json.dumps([c["kind"], sorted([l["h"], l["a"], l["pick"], l["ts"]] for l in c["legs"])])
    return hashlib.sha1(ham.encode("utf-8")).hexdigest()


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
                        "legs": [{k: c[k] for k in ("id", "k", "h", "a", "pick", "odd", "ts") if k in c} for c in best]})
    # İY/MS: 3 maç, en olası seçimler. iddaa oranı yoksa yabancı site oranı kullanılır ve işaretlenir.
    hf = K.candidates(events, table, now + K.MIN_LEAD, now + 36 * 3600, 1.70, 60.0, min_n=40,
                      keys={"hf" + x for x in K.HF})
    best = K.best_per_match(hf, lambda c: c["p"])[:3]
    if len(best) == 3:
        out.append({"kind": "iymstum", "odd": round(prod(c["odd"] for c in best), 2),
                    "p": round(prod(c["p"] for c in best), 4), "status": "bekliyor",
                    "legs": [{k: c[k] for k in ("id", "k", "h", "a", "pick", "odd", "ts", "bk") if k in c} for c in best]})
    return out


yayinda = coupons  # sitede maçlardan önce gösterilenler
coupons = tum_lig_kuponlari(int(time.time())) + coupons
creds = service_account.Credentials.from_service_account_info(
    json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT_JSON"]),
    scopes=["https://www.googleapis.com/auth/firebase.database",
            "https://www.googleapis.com/auth/userinfo.email"])
creds.refresh(Request())


def db(yol, method="GET", veri=None):
    req = urllib.request.Request(
        os.environ["FIREBASE_DB_URL"].rstrip("/") + yol, method=method,
        data=None if veri is None else json.dumps(veri).encode("utf-8"),
        headers={"Authorization": "Bearer " + creds.token, "Content-Type": "application/json"})
    return json.loads(urllib.request.urlopen(req, timeout=60).read() or b"null")


# Sonuç yalnızca daha önce sitede yayınlanmış kupon için duyurulur: kazanan da kaybeden de.
yayinlanan = db("/golYayinlanan.json") or {}
now = time.time()
sonuclanan = {}
for c in data.get("coupons", []):
    status = c.get("status") or ""
    durum = "kazandi" if status == "kazandı" else "kaybetti" if status.startswith("kayb") else None
    if not durum or c.get("kind") not in KINDS or not c.get("legs") or anahtar(c) not in yayinlanan:
        continue
    if now - 3 * 86400 < max(l["ts"] for l in c["legs"]) < now - 105 * 60:
        sonuclanan[anahtar(c)] = {"kind": c["kind"], "odd": c["odd"], "durum": durum,
                                  "legs": [{k: l[k] for k in ("h", "a", "pick", "odd", "ts", "r", "score") if k in l} for l in c["legs"]]}

# canlı takip: daha önce yayınlanmış, maçı başlamış ve son 24 saate ait kuponlar
takip = [{"kind": c["kind"], "odd": c["odd"], "p": c["p"], "legs": [ayak(l) for l in c["legs"]]}
         for c in data.get("coupons", [])
         if c.get("kind") in KINDS and c.get("legs") and anahtar(c) in yayinlanan
         and min(l["ts"] for l in c["legs"]) <= now and max(l["ts"] for l in c["legs"]) > now - 86400]

# karne: yayınlanmış ve sonuçlanmış kuponlar golKarne'de birikir
yeni_sonuc = {anahtar(c): {"kind": c["kind"], "odd": c["odd"], "ts": int(max(l["ts"] for l in c["legs"])),
                           "w": c["status"] == "kazandı"}
              for c in data.get("coupons", [])
              if c.get("kind") in KINDS and c.get("legs") and anahtar(c) in yayinlanan
              and (c.get("status") == "kazandı" or str(c.get("status")).startswith("kayb"))}
if yeni_sonuc:
    db("/golKarne.json", "PATCH", yeni_sonuc)
gecmis_kupon = (db("/golKarne.json") or {}).values()
karne = {}
for kind in sorted(KINDS):
    for gun in (7, 30):
        l = [x for x in gecmis_kupon if x["kind"] == kind and x["ts"] > now - gun * 86400]
        if l:  # n: kupon, w: tutan, don: her kupona 100 TL yatırılsaydı 100 TL başına dönüş
            karne.setdefault(kind, {})[f"g{gun}"] = {
                "n": len(l), "w": sum(x["w"] for x in l),
                "don": round(100 * sum(x["odd"] for x in l if x["w"]) / len(l))}

if gecmis_kupon:
    karne["ilk"] = int(min(x["ts"] for x in db("/golKarne.json").values()))
db("/golKuponlar.json", "PUT", {"karne": karne, "updated": int(now), "takip": takip, "coupons": coupons, "sonuclanan": list(sonuclanan.values())})
yeni = {anahtar(c): int(now) for c in yayinda if anahtar(c) not in yayinlanan}
if yeni:
    db("/golYayinlanan.json", "PATCH", yeni)
print(f"{len(coupons)} kupon yazıldı")
