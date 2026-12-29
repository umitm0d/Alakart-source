"""Her maça: iki takımın formu + aralarındaki maçlar + oranlardan en olası bahis ("an")."""
import json
import os
import time
from math import exp, factorial

from kupon import DATA, fair, match, outcome

MIN_ODD = 1.35  # bunun altı "kesin gibi ama kazancı yok" seçimler
SECIM = ("1", "X", "2", "dc1x", "dc12", "dcx2", "o1.5", "u1.5", "o2.5", "u2.5", "o3.5", "u3.5", "kgv", "kgy")


def oku(ad):
    try:
        with open(os.path.join(DATA, ad), encoding="utf-8") as f:
            return [m for m in json.load(f).values() if m.get("fh") is not None]
    except (OSError, ValueError):
        return []


def gecmis():
    """{iddaa takım adı: [(ts, ev, dep, ev gol, dep gol)]}; iddaa + Flashscore sonuçları."""
    idd, fs = oku("iddaa.json"), oku("fs_matches.json")
    ad = {}  # Flashscore adı -> iddaa adı (yalnız skoru da tutan eşleşmeler)
    for e, x in match(idd, fs):
        if (e["fh"], e["fa"]) == (x["fh"], x["fa"]):
            ad[x["h"]], ad[x["a"]] = e["h"], e["a"]
    takim = {}
    for m in fs + idd:
        h, a = ad.get(m["h"], m["h"]), ad.get(m["a"], m["a"])
        for t in (h, a):  # aynı gün iki kaynakta olan maç bir kez sayılır
            takim.setdefault(t, {})[m["ts"] // 86400] = (m["ts"], h, a, m["fh"], m["fa"])
    return {t: sorted(d.values()) for t, d in takim.items()}


def form(maclar, t, evde):
    """Son maçlardan özet satırı ve beklenen atılan/yenilen gol (az maçta ortalamaya çekilir)."""
    gol = [(r[3], r[4], r[1] == t) if r[1] == t else (r[4], r[3], False) for r in maclar]
    n = len(gol)
    g, b = sum(x > y for x, y, _ in gol), sum(x == y for x, y, _ in gol)
    agirlik = [2 if ic == evde else 1 for *_, ic in gol]  # aynı saha (ev/deplasman) iki kat
    on = (1.45, 1.15) if evde else (1.15, 1.45)
    at, ye = [(sum(w * s[i] for w, s in zip(agirlik, gol)) + 4 * on[i]) / (sum(agirlik) + 4) for i in (0, 1)]
    satir = (f"{t} son {n} maç: {g}G {b}B {n - g - b}M · gol ort. "
             f"{sum(s[0] for s in gol) / n:.1f} attı, {sum(s[1] for s in gol) / n:.1f} yedi") if n else f"{t}: kayıtlı maç yok"
    return satir, at, ye


def incele(h, a, ts, takim):
    mh = [r for r in takim.get(h, []) if r[0] < ts - 3600][-10:]
    ma = [r for r in takim.get(a, []) if r[0] < ts - 3600][-10:]
    sh, hat, hye = form(mh, h, True)
    sa, aat, aye = form(ma, a, False)
    lh, la = (hat + aye) / 2, (aat + hye) / 2
    n = min(len(mh), len(ma))
    w = 0.35 * n / 10 if n >= 3 else 0  # oran piyasası daha isabetli, ağırlık onda
    skor = [(i, j, exp(-lh - la) * lh ** i * la ** j / factorial(i) / factorial(j)) for i in range(10) for j in range(10)]
    # aralarındaki maçlar, bugünkü ev sahibinin gözünden
    ara = [(r[3], r[4]) if r[1] == h else (r[4], r[3]) for r in takim.get(h, []) if r[0] < ts - 3600 and a in r[1:3]][-5:]
    t = [sh, sa]
    if ara:
        g, b = sum(i > j for i, j in ara), sum(i == j for i, j in ara)
        t.append(f"Aralarında {len(ara)} maç: {h} {g}G {b}B {len(ara) - g - b}M ({', '.join(f'{i}-{j}' for i, j in ara)})")
    else:
        t.append("Aralarında kayıtlı maç yok")
    t.append(f"Beklenen gol: {lh:.1f} - {la:.1f}" if w else "Takım verisi az: yüzde yalnız orandan")
    return t, w, skor, ara


def karistir(k, p, w, skor, ara):
    """Oran olasılığını form modeli ve aralarındaki maçlarla düzeltir (yalnız maç sonu bahisleri)."""
    if k not in SECIM:
        return p
    p = (1 - w) * p + w * sum(q for i, j, q in skor if outcome(k, i, j, 0, 0))
    if len(ara) >= 2:
        wa = 0.02 * len(ara)
        p = (1 - wa) * p + wa * sum(bool(outcome(k, i, j, 0, 0)) for i, j in ara) / len(ara)
    return p


_takim = None


def kupon_analizi(h, a, ts, k=None, p=0):
    """Kupon adayı için: (düzeltilmiş olasılık, analiz satırları, takım verisi yeterli mi)."""
    global _takim
    if _takim is None:
        _takim = gecmis()
    t, w, skor, ara = incele(h, a, ts, _takim)
    return karistir(k, p, w, skor, ara), t, bool(w)


def analiz(h, a, ts, o, takim):
    piyasa = fair({k.replace("_", "."): v for k, v in o.items() if not k.startswith("x~")})
    t, w, skor, ara = incele(h, a, ts, takim)
    aday = []
    for k in SECIM:
        oran = o.get(k.replace(".", "_"), 0)
        if k not in piyasa or oran < MIN_ODD:
            continue
        p = karistir(k, piyasa[k], w, skor, ara)
        aday.append((p, k))
    if not aday:
        return None
    p, k = max(aday)
    return {"k": k.replace(".", "_"), "p": round(p * 100), "t": t}


def oneri_ekle(out):
    takim = gecmis()
    veri = 0
    for r in out.values():
        an = analiz(r["h"], r["a"], r["ts"], r["o"], takim)
        if an:
            r["an"] = an
            veri += an["t"][-1].startswith("Beklenen")
    print(f"analiz: {sum('an' in r for r in out.values())} maça öneri, {veri} maçta takım verisi yeterli")


def sina():
    """Geçmiş maçlarda önerinin ne kadar tuttuğunu ölçer (her maçta yalnız önceki sonuçlar kullanılır)."""
    takim, s = gecmis(), []
    for m in oku("iddaa.json"):
        o = {k.replace(".", "_"): v[0] for k, v in m.get("odds", {}).items() if v[0]}
        an = analiz(m["h"], m["a"], m["ts"], o, takim)
        if an:
            tuttu = outcome(an["k"].replace("_", "."), m["fh"], m["fa"], m.get("hh"), m.get("ha"))
            s.append((an["p"], o[an["k"]], bool(tuttu), an["t"][-1].startswith("Beklenen")))
    for ad, l in (("tümü", s), ("takım verisi yeterli", [x for x in s if x[3]])):
        n = len(l) or 1
        print(f"{ad}: {len(l)} maç, tahmin %{sum(x[0] for x in l) / n:.1f}, tutan %{100 * sum(x[2] for x in l) / n:.1f}, "
              f"ort. oran {sum(x[1] for x in l) / n:.2f}, 100 TL'ye dönüş {100 * sum(x[1] for x in l if x[2]) / n:.1f} TL")


if __name__ == "__main__":
    sina()
