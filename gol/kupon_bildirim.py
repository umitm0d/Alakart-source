"""Biten kuponlar için push bildirimi (FCM). Her kupon için bir kez: golBildirim/{id}."""
import json
import os
import time
import urllib.request

from google.auth.transport.requests import Request
from google.oauth2 import service_account

from kupon import outcome

HERKESE = False  # True: güvenli/günün kuponu sonuçları bildirim açmış TÜM üyelere gider


def durum(legs, sonuc):
    """(durum, son biten maçın saati). durum: kazandi / kaybetti / None (henüz belli değil)."""
    r, saat = [], 0
    for l in legs:
        k, s = str(l.get("k", "")), sonuc(str(l.get("id")))
        t = outcome(k.replace("_", "."), s.get("fh"), s.get("fa"), s.get("hh"), s.get("ha")) if s and not k.startswith("x~") else None
        r.append(t)
        if t is not None:
            saat = max(saat, l.get("ts", 0))
    if False in r:
        return "kaybetti", saat
    return ("kazandi" if r and all(t is True for t in r) else None), saat


def main():
    info = json.loads(os.environ["FIREBASE_SERVICE_ACCOUNT_JSON"])
    creds = service_account.Credentials.from_service_account_info(info, scopes=[
        "https://www.googleapis.com/auth/firebase.database", "https://www.googleapis.com/auth/userinfo.email",
        "https://www.googleapis.com/auth/firebase.messaging"])
    creds.refresh(Request())
    base = os.environ["FIREBASE_DB_URL"].rstrip("/")

    def http(url, method="GET", veri=None):
        req = urllib.request.Request(url, method=method, data=None if veri is None else json.dumps(veri).encode(),
                                     headers={"Authorization": "Bearer " + creds.token, "Content-Type": "application/json"})
        return json.loads(urllib.request.urlopen(req, timeout=60).read() or b"null")

    def db(yol, *a):
        return http(f"{base}/{yol}.json", *a)

    def gonder(tokenlar, cid, baslik, metin):
        n = 0
        for t in tokenlar:
            try:
                http(f"https://fcm.googleapis.com/v1/projects/{info['project_id']}/messages:send", "POST", {"message": {
                    "token": t, "data": {"title": baslik, "body": metin, "clickId": "kupon-" + cid},
                    "webpush": {"headers": {"Urgency": "high"}}}})
                n += 1
            except Exception as ex:  # eski/geçersiz token
                print("! gönderilemedi:", getattr(ex, "code", type(ex).__name__))
        return n

    now, yapildi, onbellek, giden = time.time(), db("golBildirim") or {}, {}, 0

    def sonuc(i):
        if i not in onbellek:
            onbellek[i] = db("golSonuc/" + i) if i.isdigit() else None
        return onbellek[i]

    for cid, c in (db("kuponPaylasim") or {}).items():
        if cid in yapildi or c.get("ts", 0) / 1000 < now - 3 * 86400:
            continue
        legs = list((c.get("m") or {}).values()) if isinstance(c.get("m"), dict) else c.get("m") or []
        d, saat = durum(legs, sonuc)
        # tek maç kaldıysa ve diğerleri tuttuysa bir kez haber ver
        if not d and len(legs) > 1 and cid + "_son" not in yapildi:
            tek = [durum([l], sonuc)[0] for l in legs]
            kalan = [l for l, t in zip(legs, tek) if t != "kazandi"]
            if len(kalan) == 1 and kalan[0].get("ts", 0) > now - 2 * 3600:
                tokenlar = [v["token"] for v in (db(f"fcmTokens/{c.get('uid')}") or {}).values() if v.get("token")]
                giden += gonder(tokenlar, cid, "🔥 Son maç kaldı!", f"{kalan[0].get('h')} - {kalan[0].get('a')}")
                db("golBildirim/" + cid + "_son", "PUT", int(now))
        if not d or saat < now - 12 * 3600:
            continue
        tokenlar = [v["token"] for v in (db(f"fcmTokens/{c.get('uid')}") or {}).values() if v.get("token")]
        maclar = ", ".join(f"{l.get('h')} - {l.get('a')}" for l in legs)
        giden += gonder(tokenlar, cid, "🎉 Kuponun tuttu!" if d == "kazandi" else "Kuponun yattı", maclar[:180])
        db("golBildirim/" + cid, "PUT", int(now))

    if HERKESE:
        herkes = None
        for c in (db("golKuponlar/sonuclanan") or []):
            legs = c.get("legs") or []
            ad = {"guvenli": "Güvenli kupon", "gunluk2": "Günün kuponu"}.get(c.get("kind"))
            cid = f"{c.get('kind')}-" + "-".join(str(int(l["ts"])) for l in legs)
            if not ad or cid in yapildi or max(l["ts"] for l in legs) < now - 12 * 3600:
                continue
            if herkes is None:
                herkes = [v["token"] for u in (db("fcmTokens") or {}).values() for v in u.values() if v.get("token")]
            giden += gonder(herkes, cid, f"{ad} {'tuttu 🎉' if c['durum'] == 'kazandi' else 'yattı'}", f"Oran {c['odd']}")
            db("golBildirim/" + cid, "PUT", int(now))
    print(f"kupon bildirimi: {giden} gönderildi")


if __name__ == "__main__":
    main()
