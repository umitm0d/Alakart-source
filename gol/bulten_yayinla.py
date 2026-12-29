"""iddaa futbol bültenini golBulten'e, biten maç skorlarını golSonuc'a yazar (mağaza oradan okur)."""
import json
import os
import re
import time
import unicodedata
import urllib.request
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from datetime import datetime, timedelta

import requests
from google.auth.transport.requests import Request
from google.oauth2 import service_account

from iddaa_collect import SB, ST, TR, UA, get_json, market_odds

HORIZON = 7 * 24 * 3600
KEYS = {"1", "X", "2", "dc1x", "dc12", "dcx2", "o1.5", "u1.5", "o2.5", "u2.5", "o3.5", "u3.5",
        "kgv", "kgy", "i1", "iX", "i2"} | {"hf" + a + b for a in "102" for b in "102"}
KEYS |= {"o0.5", "u0.5", "o4.5", "u4.5", "o5.5", "u5.5", "io0.5", "iu0.5", "io1.5", "iu1.5", "io2.5", "iu2.5", "ikgv", "ikgy"}
KEYS |= {f"ics{a}-{b}" for a in range(10) for b in range(10)}  # ilk yarı skoru


def market_adlari():
    """iddaa market adları: {"t_st": ad}. Alınamazsa boş döner, bülten yine yazılır."""
    out = {}

    def gez(x):
        if isinstance(x, dict):
            for k, v in x.items():
                if re.fullmatch(r"\d+_\d+", str(k)) and isinstance(v, dict) and isinstance(v.get("n"), str):
                    out[k] = v["n"]
                gez(v)
        elif isinstance(x, list):
            for v in x:
                gez(v)

    gez(get_json(f"{SB}/get_market_config"))
    return out


def secenekler(m, adlar):
    """Bir iddaa marketinin golBulten 'o' anahtarları: (anahtar, seçenek no, oran).
    Bilinen kodu olmayanlar "x~market~seçenek" olur; kupona eklenir, sonucu otomatik hesaplanmaz."""
    def temiz(t):  # Firebase anahtarında . $ # [ ] / olamaz
        return re.sub(r"[$#\[\]~\x00-\x1f\x7f]", " ", str(t)).replace(".", ",").replace("/", "\u2215").strip()

    bilinen = market_odds([m])
    ek = not (bilinen and all(k in KEYS for k in bilinen))
    ad = adlar.get(f"{m.get('t')}_{m.get('st')}") or f"Market {m.get('t')}-{m.get('st')}"
    sov = str(m.get("sov") or "")
    if sov:
        ad, n = re.subn(r"\{[^}]*\}", sov, ad)
        if not n:
            ad = f"{ad} ({sov})"
    for i, o in enumerate(m.get("o") or [], 1):
        no, odd = o.get("no") or i, float(o.get("odd") or 0)
        for k in market_odds([{**m, "o": [o]}]):
            if k in KEYS:  # Firebase anahtarında nokta olamaz: o2.5 -> o2_5
                yield k.replace(".", "_"), no, round(odd, 2)
        if ek and o.get("n"):
            yield f"x~{temiz(ad)}~{temiz(o['n'])}", no, round(odd, 2)


def sade(ad):
    ad = str(ad or "").replace("İ", "i").lower().replace("ı", "i")
    ad = unicodedata.normalize("NFD", ad).encode("ascii", "ignore").decode()
    return [w for w in re.split(r"[^a-z0-9]+", ad) if w and w not in ("fc", "afc", "sc", "fk", "sk", "cf", "ac")]


def benzer(a, b):
    y = sade(b)
    return any(len(w) >= 4 and any(len(z) >= 4 and w[:4] == z[:4] for z in y) for w in sade(a))


def market_kimligi(t, st, sov):
    try:
        sov = float(sov or 0)
    except ValueError:
        sov = str(sov)
    return str(t), str(st), sov


def tekil(liste, kimlik):
    """Aynı kimlikten birden fazla olan marketleri at (hangisi olduğu belirsiz)."""
    say = Counter(map(kimlik, liste))
    return {kimlik(m): m for m in liste if say[kimlik(m)] == 1}


def nesine_marketleri(markets, nesine, adlar):
    """Maç sonucu dışındaki Nesine oranları: {o anahtarı: oran}.
    Nesine (MT, MST, SOV, N) = iddaa (t, st, sov, no)."""
    nm = tekil(nesine, lambda m: market_kimligi(m.get("MT"), m.get("MST"), m.get("SOV")))
    im = tekil(markets or [], lambda m: market_kimligi(m.get("t"), m.get("st"), m.get("sov")))
    out = {}
    for kimlik, m in im.items():
        if kimlik not in nm:
            continue
        no = {x.get("N"): float(x.get("O") or 0) for x in nm[kimlik].get("OCA") or []}
        idd = list(secenekler(m, adlar))
        if set(no) != {n for _, n, _ in idd}:
            continue
        cift = [(k, no[n], odd) for k, n, odd in idd if no[n] > 1 and odd > 1]
        # Oranlar birbirinden çok uzaksa yanlış eşleşmedir, gösterme
        if all(0.75 <= a / b <= 1.33 for _, a, b in cift):
            out.update({k: a for k, a, _ in cift if k not in ("1", "X", "2")})
    return out


def nesine_ekle(out, ham, adlar):
    """Eşleşen maçlara Nesine oranlarını ekler: "ns": [1, X, 2], "no": {anahtar: oran}.
    Hata olursa bülten aynen kalır."""
    try:
        js = requests.get("https://cdnbulten.nesine.com/api/bulten/getprebultenfull", timeout=40,
                          headers={**UA, "Referer": "https://www.nesine.com/"}).json()
        maclar = []
        for e in js["sg"]["EA"]:
            for m in e.get("MA") or []:
                o = {x.get("N"): x.get("O") for x in m.get("OCA") or []}
                if m.get("MTID") == 1 and all((o.get(n) or 0) > 1 for n in (1, 2, 3)):
                    # Nesine ESD milisaniye, iddaa ts saniye
                    maclar.append(((e.get("ESD") or 0) / 1000, e.get("HN"), e.get("AN"), [o[1], o[2], o[3]], e["MA"]))
        n = ek = 0
        for eid, r in out.items():
            es = [x for x in maclar if abs(x[0] - r["ts"]) <= 600 and benzer(r["h"], x[1]) and benzer(r["a"], x[2])]
            if len(es) == 1:  # emin değilsek oran gösterme
                r["ns"] = es[0][3]
                n += 1
                no = nesine_marketleri(ham[eid], es[0][4], adlar)
                if no:
                    r["no"] = no
                    ek += len(no)
        print(f"nesine: {len(maclar)} maç alındı, {n} maç eşleşti, {ek} ek oran eklendi")
        if not n:  # nedenini log'dan görebilmek için birer örnek
            print("nesine örnek:", json.dumps((js["sg"]["EA"] or [{}])[0], ensure_ascii=False)[:600])
            r = next(iter(out.values()), {})
            print("iddaa örnek:", r.get("ts"), r.get("h"), "-", r.get("a"))
        elif not ek:
            print("nesine market örnek:", json.dumps(maclar[0][4][:4], ensure_ascii=False)[:900])
            print("iddaa market örnek:", json.dumps(next(iter(ham.values()))[:4], ensure_ascii=False)[:900])
    except Exception as ex:
        print("! nesine oranları alınamadı:", repr(ex))


def bulten():
    js = get_json(f"{SB}/events", {"st": 1, "type": 0, "version": 0})
    if not js or not js.get("isSuccess"):
        raise SystemExit("iddaa bülteni alınamadı")  # eski bülten yerinde kalsın
    comps = get_json(f"{SB}/competitions") or {}
    cname = {c["i"]: c["n"] for c in comps.get("data") or []}
    now = time.time()
    adlar = market_adlari()
    if not adlar:
        print("! market adları alınamadı, ek marketler kod numarasıyla yazılacak")
    events = [e for e in js["data"]["events"] if 0 < e.get("d", 0) - now < HORIZON]

    def detail(e):
        d = get_json(f"{SB}/event/{e['i']}")
        ok = d and d.get("isSuccess") and d.get("data")
        return e, d["data"].get("m") if ok else e.get("m")

    out, ham = {}, {}
    with ThreadPoolExecutor(6) as ex:
        for e, markets in ex.map(detail, events):
            o = {k: odd for m in markets or [] for k, _, odd in secenekler(m, adlar) if odd > 1}
            if o:
                ham[str(e["i"])] = markets
                out[str(e["i"])] = {"ts": e["d"], "lg": cname.get(e.get("ci"), ""),
                                    "h": e.get("hn", ""), "a": e.get("an", ""), "o": o}
    nesine_ekle(out, ham, adlar)
    try:
        from analiz import oneri_ekle
        oneri_ekle(out)
    except Exception as ex:  # analiz bozulsa da bülten yazılsın
        print("! analiz yapılamadı:", repr(ex))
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


def ozet(m):
    """Liste için hafif kopya: yalnız maç sonucu ve önerilen bahis. Tamamı golBulten/maclar/{id}'de."""
    tut = {"1", "X", "2", (m.get("an") or {}).get("k")}
    return {**m, "o": {k: v for k, v in m["o"].items() if k in tut},
            "no": {k: v for k, v in (m.get("no") or {}).items() if k in tut},
            "ek": sum(k not in ("1", "X", "2") for k in m["o"])}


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
    liste = {i: ozet(m) for i, m in b.items()}
    yaz("golBulten", "PUT", {"updated": int(time.time()), "maclar": b, "liste": liste})
    print(f"sayfa açılışında inen: {len(json.dumps(liste)) // 1024} KB (tam bülten {len(json.dumps(b)) // 1024} KB)")
    print(f"{len(b)} maç, {len(s)} sonuç yazıldı")


if __name__ == "__main__":
    main()
