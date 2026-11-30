#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
RecTV CS3 uyumlu toplayıcı
- CS3'ten çıkarılan gerçek URL şablonları, HMAC-SHA256 imzası ve sayfalama
- Canlı / film / dizi + sezon/bölüm kaynakları
- AES-GCM enc_url çözme (cryptography kuruluysa)
- Dropbox / GitHub yüklemesi isteğe bağlı; kimlik bilgileri ortam değişkenlerinden okunur.
"""

import os
import sys
import json
import time
import uuid
import hmac
import hashlib
import base64
import platform
import threading
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone, timedelta
from urllib.parse import urlsplit
import requests
from requests.adapters import HTTPAdapter
from urllib3.util.retry import Retry

try:
    from colorama import init, Fore, Style
    init(autoreset=True)
except Exception:
    class _C:
        CYAN = YELLOW = GREEN = RED = BLUE = MAGENTA = WHITE = RESET_ALL = ""
    Fore = Style = _C()

try:
    from cryptography.hazmat.primitives.ciphers.aead import AESGCM
except Exception:
    AESGCM = None

# -------------------- AYARLAR --------------------

if hasattr(sys, "getandroidapilevel") or "ANDROID_ROOT" in os.environ:
    BASE_DIR = "/storage/emulated/0/RECTV"
elif platform.system() == "Windows":
    BASE_DIR = os.path.join(os.path.expanduser("~"), "RECTV")
else:
    BASE_DIR = os.path.join(os.path.dirname(os.path.abspath(__file__)), "RECTV")

M3U_PATH = os.path.join(BASE_DIR, "rectv.m3u")

# CS3 RecTVBC eklentisinden okunan değerler
DOMAINS = [
    "https://m.prectv72.lol",
    "https://m.prectv73.lol",
]
SW_KEY = "4F5A9C3D9A86FA54EACEDDD635185/c3c5bd17-e37b-4b94-a944-8a3688a30452"

HMAC_KEY = "3508611138826751fdf77beaa6f93eb93fd27e6a5acb910e7aad22665513dd6e"
AES_KEY_HEX = "666482389dc76bfa57068407418f7dac9f6c14b6868856b169165b9fac7d812e"
# DEX analizinden çıkarılan ikinci HMAC anahtarı (attest/verify için kullanılıyor)
ATTEST_HMAC_KEY = "7de78e4c4546435adeebf26ef4b0cc5c4f405847ffd476305b2b34259a231191"
APP_VERSION = "157"
CLIENT_ID = "rectv-android"
JWT_EXPIRY_BUFFER_SEC = 60  # JWT süresi dolmadan bu kadar saniye önce yenile

# CS3 ana sayfa tanımlarındaki kategori kimlikleri
CHANNEL_CAT_IDS = [0, 1]  # CS3 şablon sırası: channel/0 ve channel/1
MOVIE_CAT_IDS = [0, 14, 1, 13, 19, 4, 2, 10, 3, 8, 17, 5]
SERIE_CAT_IDS = [0]

PAGE_LIMIT = max(100, int(os.getenv("RECTV_PAGE_LIMIT", "500")))  # 500 sayfa; istenirse ortam değişkeniyle artırılabilir
TIMEOUT = (8, 20)          # Düşürüldü: (15,30) → (8,20); ölü domain'den hızlı geç
REQUEST_DELAY = 0.0
MAX_RETRIES = 1            # Düşürüldü: 3 → 1; ölü domain'de 3×retry yerine 1 dene, geç
MAX_WORKERS = 8            # Kategori ve film/kanal detayları
SEASON_WORKERS = int(os.getenv("RECTV_SEASON_WORKERS", "8"))  # Artırıldı: 3 → 8; ortam değişkeniyle ayarlanabilir
DEAD_DOMAIN_THRESHOLD = 3  # Arka arkaya bu kadar hata → domain kara listeye

# Yükleme ayarları: tokenları kaynak dosyaya gömmeyin.
GITHUB_TOKEN = os.getenv("GITHUB_TOKEN", "").strip()
GITHUB_REPO = os.getenv("GITHUB_REPO", "KiNGTV2025/King-").strip()
GITHUB_BRANCH = os.getenv("GITHUB_BRANCH", "main").strip()
GITHUB_FILE_PATH = os.getenv("GITHUB_FILE_PATH", "RECTV/rectv.m3u").strip()
GIST_TOKEN = os.getenv("GIST_TOKEN", "").strip()
GIST_ID = os.getenv("GIST_ID", "").strip()
GIST_FILENAME = os.getenv("GIST_FILENAME", "rectv.m3u").strip()

DROPBOX_REFRESH_TOKEN = os.getenv("DROPBOX_REFRESH_TOKEN", "").strip()
DROPBOX_APP_KEY = os.getenv("DROPBOX_APP_KEY", "").strip()
DROPBOX_APP_SECRET = os.getenv("DROPBOX_APP_SECRET", "").strip()
DROPBOX_PATH = os.getenv("DROPBOX_PATH", "/rec.m3u").strip()

STATS = {
    "channels": 0, "movies": 0, "series": 0, "episodes": 0,
    "written_channels": 0, "written_movies": 0, "written_episodes": 0,
    "active_domains": [], "domain_stats": {}, "channel_categories": {},
    "movie_categories": {}, "series_categories": {}, "started": None,
    "ended": None,
}

# -------------------- YARDIMCILAR --------------------

def info(msg): print(f"{Fore.CYAN}ℹ️  {msg}{Style.RESET_ALL}")
def ok(msg): print(f"{Fore.GREEN}✅ {msg}{Style.RESET_ALL}")
def warn(msg): print(f"{Fore.YELLOW}⚠️  {msg}{Style.RESET_ALL}")
def err(msg): print(f"{Fore.RED}❌ {msg}{Style.RESET_ALL}")

def section(msg):
    print("\n" + "=" * 60)
    print(msg.center(60))
    print("=" * 60)

def safe_name(value):
    return str(value or "").replace("\r", " ").replace("\n", " ").strip()

def _titles_from_field(values):
    """CS3 categories/genres alanlarını güvenli biçimde metin listesine çevirir."""
    if values is None:
        return []
    if isinstance(values, (str, int, float)):
        values = [values]
    elif isinstance(values, dict):
        values = [values]
    elif not isinstance(values, (list, tuple, set)):
        return []

    titles = []
    for value in values:
        if isinstance(value, dict):
            title = ""
            for key in ("title", "name", "label", "categoryName", "genreName"):
                title = safe_name(value.get(key))
                if title:
                    break
        else:
            title = safe_name(value)
        if title and title not in titles:
            titles.append(title)
    return titles


def item_groups(item, default):
    """Kategori adlarını koru; categories boşsa genres alanına geri dön."""
    categories = _titles_from_field(item.get("categories"))
    genres = _titles_from_field(item.get("genres"))
    merged = categories or genres
    return merged or [default]

def first_category(item, default):
    return item_groups(item, default)[0]

def source_is_locked(source):
    value = source.get("locked")
    return value is True or str(value).strip().lower() in ("1", "true", "yes")

def json_list(response):
    try:
        data = response.json()
        return data if isinstance(data, list) else []
    except Exception:
        return []

# -------------------- REC TV İSTEK İMZASI --------------------

class RecTVClient:
    def __init__(self):
        self.session = requests.Session()
        retry = Retry(
            total=MAX_RETRIES, connect=MAX_RETRIES, read=MAX_RETRIES,
            backoff_factor=0.5, status_forcelist=(429, 500, 502, 503, 504),
            allowed_methods=frozenset(["GET", "POST"])
        )
        adapter = HTTPAdapter(max_retries=retry, pool_connections=10, pool_maxsize=10)
        self.session.mount("https://", adapter)
        self.session.mount("http://", adapter)
        self.session.headers.update({
            "User-Agent": "googleusercontent",
            "Referer": "https://twitter.com/",
            "Accept": "application/json, text/plain, */*",
            "X-App-Version": APP_VERSION,
            "X-Client-Id": CLIENT_ID,
        })
        self.active_domain = None
        self.device_id = str(uuid.uuid4())
        self._local = threading.local()
        self._domain_lock = threading.Lock()
        # Domain sağlık takibi: arka arkaya hata sayısı
        self._domain_errors = {d: 0 for d in DOMAINS}
        self._dead_domains = set()  # Kara listedeki domain'ler
        # JWT önbelleği (DEX: cachedJwt / jwtExpirationTimestamp / jwtMutex)
        self._jwt_token = None
        self._jwt_expires_at = 0
        self._jwt_lock = threading.Lock()

    def _get_session(self):
        session = getattr(self._local, "session", None)
        if session is None:
            session = requests.Session()
            retry = Retry(total=MAX_RETRIES, connect=MAX_RETRIES, read=MAX_RETRIES,
                          backoff_factor=0.5, status_forcelist=(429, 500, 502, 503, 504),
                          allowed_methods=frozenset(["GET", "POST"]))
            adapter = HTTPAdapter(max_retries=retry, pool_connections=MAX_WORKERS, pool_maxsize=4)
            session.mount("https://", adapter)
            session.mount("http://", adapter)
            session.headers.update({"User-Agent": "googleusercontent", "Referer": "https://twitter.com/",
                                    "Accept": "application/json, text/plain, */*",
                                    "X-App-Version": APP_VERSION, "X-Client-Id": CLIENT_ID})
            self._local.session = session
        return session

    def _mark_domain_error(self, domain):
        """Domain hata sayacını artır; eşiği aşarsa kara listeye al."""
        with self._domain_lock:
            self._domain_errors[domain] = self._domain_errors.get(domain, 0) + 1
            if self._domain_errors[domain] >= DEAD_DOMAIN_THRESHOLD and domain not in self._dead_domains:
                self._dead_domains.add(domain)
                warn(f"Domain kara listeye alındı (arka arkaya {DEAD_DOMAIN_THRESHOLD} hata): {domain}")
                # Aktif domain ölüyse canlı birine geç
                if self.active_domain == domain:
                    alive = [d for d in DOMAINS if d not in self._dead_domains]
                    if alive:
                        self.active_domain = alive[0]
                        ok(f"Aktif domain değiştirildi: {self.active_domain}")

    def _mark_domain_ok(self, domain):
        """Başarılı istek sonrası hata sayacını sıfırla."""
        with self._domain_lock:
            self._domain_errors[domain] = 0
            self._dead_domains.discard(domain)

    def _live_candidates(self, preferred):
        """Önce tercih edilen, sonra diğer canlı domain'ler."""
        alive = [d for d in DOMAINS if d not in self._dead_domains]
        if not alive:
            # Hepsi ölü görünüyorsa kara listeyi temizle ve tekrar dene
            with self._domain_lock:
                self._dead_domains.clear()
                for d in DOMAINS:
                    self._domain_errors[d] = 0
            alive = list(DOMAINS)
        ordered = [preferred] if preferred in alive else []
        ordered += [d for d in alive if d != preferred]
        return ordered

    @staticmethod
    def _sha256(text):
        return hashlib.sha256((text or "").encode("utf-8")).hexdigest()

    def signed_headers(self, method, path, body="", include_auth=False, hmac_key=None):
        """
        DEX: getSignedHeaders(includeAuth: Boolean)
        METHOD + newline + path + newline + ts + newline + nonce + newline + SHA256(body)
        includeAuth=True → Authorization: Bearer <jwt> + X-Device-Id: <uuid>
        """
        ts = str(int(time.time()))
        nonce = str(uuid.uuid4())
        body_hash = self._sha256(body)
        message = f"{method.upper()}\n{path}\n{ts}\n{nonce}\n{body_hash}"
        key = (hmac_key or HMAC_KEY).encode("utf-8")
        signature = hmac.new(key, message.encode("utf-8"), hashlib.sha256).hexdigest()
        headers = {
            "User-Agent": "googleusercontent",
            "Referer": "https://twitter.com/",
            "Accept": "application/json, text/plain, */*",
            "X-Timestamp": ts,
            "X-Nonce": nonce,
            "X-Signature": signature,
            "X-App-Version": APP_VERSION,
            "X-Client-Id": CLIENT_ID,
            "X-Device-Id": self.device_id,  # DEX: her istekte gönderiliyor
        }
        if include_auth:
            jwt = self._jwt_token
            if jwt:
                headers["Authorization"] = f"Bearer {jwt}"
        return headers

    def get_jwt(self):
        """
        DEX: getJwt() — /api/attest/verify endpoint'inden JWT token alır.
        Token önbelleğe alınır; süresi dolmadan JWT_EXPIRY_BUFFER_SEC önce yenilenir.
        """
        now = time.time()
        with self._jwt_lock:
            if self._jwt_token and now < self._jwt_expires_at - JWT_EXPIRY_BUFFER_SEC:
                return self._jwt_token  # önbellekten dön
            # Yeni JWT al
            path = "/api/attest/verify"
            body = json.dumps({"deviceId": self.device_id, "clientId": CLIENT_ID,
                               "appVersion": APP_VERSION})
            try:
                # DEX: attest/verify ATTEST_HMAC_KEY ile imzalanıyor (ikinci anahtar)
                headers = self.signed_headers("POST", path, body, hmac_key=ATTEST_HMAC_KEY)
                headers["Content-Type"] = "application/json"
                with self._domain_lock:
                    preferred = self.active_domain or DOMAINS[0]
                session = self._get_session()
                for domain in self._live_candidates(preferred):
                    try:
                        r = session.post(domain + path, data=body.encode("utf-8"),
                                         headers=headers, timeout=TIMEOUT)
                        if r.status_code == 200:
                            data = r.json()
                            # DEX: RecVerifyResponse { jwt: String, exp: Long }
                            token = None
                            if isinstance(data, dict):
                                token = data.get("jwt") or data.get("token") or data.get("authToken")
                                exp = data.get("exp")
                            elif isinstance(data, str) and len(data) > 10:
                                token = data
                                exp = None
                            else:
                                token = None
                                exp = None
                            if token:
                                self._jwt_token = token
                                # exp saniye cinsinden Unix timestamp ise doğrudan kullan
                                if exp and isinstance(exp, (int, float)) and exp > now + 10:
                                    self._jwt_expires_at = float(exp)
                                else:
                                    # exp ms cinsindense dönüştür; yoksa 1 saatlik varsayılan
                                    if exp and isinstance(exp, (int, float)) and exp > now * 100:
                                        self._jwt_expires_at = float(exp) / 1000.0
                                    else:
                                        self._jwt_expires_at = now + 3600
                                ok(f"JWT alındı (geçerlilik: {int(self._jwt_expires_at - now)} sn)")
                                return token
                            else:
                                warn(f"getJwt: JWT alanı bulunamadı: {str(data)[:200]}")
                        else:
                            warn(f"getJwt: HTTP {r.status_code} — {r.text[:200]}")
                        break  # domain yanıt verdi ama başarısız; devam etme
                    except requests.RequestException as exc:
                        self._mark_domain_error(domain)
                        warn(f"getJwt bağlantı hatası ({domain}): {str(exc)[:80]}")
            except Exception as exc:
                warn(f"getJwt beklenmeyen hata: {str(exc)[:150]}")
            return None

    def request(self, method, path, body="", include_auth=False):
        if not self.active_domain:
            raise RuntimeError("Aktif domain seçilmedi")
        headers = self.signed_headers(method, path, body, include_auth=include_auth)
        session = self._get_session()
        if method.upper() == "POST":
            headers["Content-Type"] = "application/json"
        with self._domain_lock:
            preferred = self.active_domain
        candidates = self._live_candidates(preferred)
        last_error = None
        for domain in candidates:
            try:
                if method.upper() == "POST":
                    response = session.post(
                        domain + path, data=body.encode("utf-8"),
                        headers=headers, timeout=TIMEOUT
                    )
                else:
                    response = session.get(
                        domain + path, headers=headers, timeout=TIMEOUT
                    )
                # Başarılı bağlantı: domain'i canlı olarak işaretle
                self._mark_domain_ok(domain)
                with self._domain_lock:
                    self.active_domain = domain
                if REQUEST_DELAY:
                    time.sleep(REQUEST_DELAY)
                return response
            except requests.RequestException as exc:
                last_error = exc
                self._mark_domain_error(domain)
                # Sadece gerçekten başka domain varsa uyarı ver
                if len(candidates) > 1:
                    warn(f"Bağlantı sorunu ({domain}); alternatif deneniyor: {str(exc)[:80]}")
        if last_error:
            raise last_error
        raise RuntimeError("Hiçbir RecTV sunucusuna ulaşılamadı")

    def probe(self, domain):
        # Eklentideki mainPage URL şablonu: /SAYFA/ yerine ilk sayfa olan 0
        test_path = f"/api/channel/by/filtres/0/0/0/{SW_KEY}/"
        try:
            headers = self.signed_headers("GET", test_path, "")
            r = self.session.get(domain + test_path, headers=headers, timeout=TIMEOUT)
            if r.status_code == 200 and isinstance(r.json(), list):
                self.active_domain = domain
                return True, len(r.json())
            return False, f"HTTP {r.status_code}"
        except Exception as exc:
            return False, str(exc)[:180]

    def choose_domain(self):
        for domain in DOMAINS:
            info(f"Domain kontrol ediliyor: {domain}")
            good, detail = self.probe(domain)
            if good:
                self.active_domain = domain
                STATS["active_domains"].append(domain)
                ok(f"Aktif domain: {domain} (ilk sayfa {detail} kayıt)")
                info(f"Sayfalama üst sınırı: {PAGE_LIMIT} sayfa/kategori")
                return True
            warn(f"Yanıt yok: {domain} — {detail}")
        return False

    def fetch_pages(self, ctype, cat_id, sort_value):
        # CS3: /api/{type}/by/filtres/{cat}/{sort}/SAYFA/{SW_KEY}/
        collected, seen = [], set()
        duplicate_pages = 0
        for page_index in range(PAGE_LIMIT):
            path = f"/api/{ctype}/by/filtres/{cat_id}/{sort_value}/{page_index}/{SW_KEY}/"
            try:
                r = self.request("GET", path)
                if r.status_code in (401, 403, 404):
                    if page_index == 0:
                        warn(f"{ctype} cat={cat_id}: HTTP {r.status_code}")
                    break
                r.raise_for_status()
                items = json_list(r)
            except Exception as exc:
                warn(f"{ctype} cat={cat_id} sayfa={page_index}: {str(exc)[:160]}")
                break

            # Gerçek boş sayfa sayfalamanın bittiğini gösterir.
            if not items:
                break

            added = 0
            for item in items:
                if not isinstance(item, dict):
                    continue
                iid = item.get("id")
                if iid is None:
                    # id yoksa başlık + tip ile tekilleştir
                    iid = (item.get("title"), item.get("type"))
                if iid not in seen:
                    seen.add(iid)
                    collected.append(item)
                    added += 1

            info(f"{ctype} cat={cat_id} sayfa={page_index}: +{added} (sayfada {len(items)})")
            # Tek bir yinelenen sayfa yüzünden sonraki sayfaları kaçırma.
            # Aynı kategori art arda iki kez tamamen yinelenirse API sayfa indeksini
            # dikkate almıyor olabilir; gereksiz yüzlerce isteği önlemek için dur.
            if added == 0:
                duplicate_pages += 1
                if duplicate_pages >= 2:
                    warn(f"{ctype} cat={cat_id}: art arda iki yinelenen sayfa; sayfalama durduruldu.")
                    break
            else:
                duplicate_pages = 0
        else:
            warn(f"{ctype} cat={cat_id}: PAGE_LIMIT={PAGE_LIMIT} sınırına ulaşıldı; daha fazla sayfa olabilir.")
        return collected

    def fetch_category_set(self, ctype, cat_ids, sort_value):
        all_items, seen = [], set()
        with ThreadPoolExecutor(max_workers=min(MAX_WORKERS, len(cat_ids) or 1)) as pool:
            futures = {pool.submit(self.fetch_pages, ctype, cat_id, sort_value): cat_id for cat_id in cat_ids}
            results = []
            for future in as_completed(futures):
                cat_id = futures[future]
                try:
                    results.append((cat_id, future.result()))
                except Exception as exc:
                    warn(f"{ctype} kategori {cat_id} hatası: {exc}")
        results.sort(key=lambda pair: cat_ids.index(pair[0]))
        for cat_id, rows in results:
            added = 0
            for item in rows:
                iid = item.get("id")
                key = iid if iid is not None else (item.get("title"), item.get("type"))
                if key not in seen:
                    seen.add(key)
                    all_items.append(item)
                    added += 1
            ok(f"{ctype} kategori {cat_id}: {added} yeni kayıt")
        return all_items

    def fetch_detail(self, ctype, item_id):
        path = f"/api/{ctype}/by/{item_id}/{SW_KEY}/"
        try:
            r = self.request("GET", path)
            if r.status_code == 200:
                data = r.json()
                return data if isinstance(data, dict) else None
            warn(f"Detay alınamadı ({ctype}/{item_id}): HTTP {r.status_code}")
        except Exception as exc:
            warn(f"Detay hatası ({ctype}/{item_id}): {str(exc)[:150]}")
        return None

    def fetch_seasons(self, serie_id):
        path = f"/api/season/by/serie/{serie_id}/{SW_KEY}/"
        try:
            r = self.request("GET", path)
            if r.status_code == 200:
                data = r.json()
                return data if isinstance(data, list) else []
            # 404 → bu dizi için sezon yok; uyarı basma
            if r.status_code != 404:
                warn(f"Sezon alınamadı ({serie_id}): HTTP {r.status_code}")
        except requests.exceptions.ConnectionError:
            # Bağlantı hatası zaten _mark_domain_error ile işlendi; tekrar bastırma
            pass
        except Exception as exc:
            # Sadece zaman aşımı değilse göster
            msg = str(exc)
            if "Max retries" not in msg and "timed out" not in msg.lower():
                warn(f"Sezon hatası ({serie_id}): {msg[:120]}")
        return []

# -------------------- KAYNAK URL --------------------

def decrypt_enc_url(enc_url):
    if not enc_url or AESGCM is None:
        return None
    try:
        raw = base64.b64decode(enc_url)
        if len(raw) < 28:
            return None
        iv, cipher_text_and_tag = raw[:12], raw[12:]
        key = bytes.fromhex(AES_KEY_HEX)
        return AESGCM(key).decrypt(iv, cipher_text_and_tag, None).decode("utf-8")
    except Exception:
        return None

def source_url(source, client=None):
    """
    CS3 kaynak akışını çöz:
      1. Kilitli değilse ve enc_url varsa → AES-GCM ile çöz
      2. Kilitli değilse ve düz url varsa → doğrudan kullan
      3. Kilitli ise → /api/source/unlock-ad/{id}/{swKey}/ POST → enc_url → AES-GCM
    client parametresi geriye dönük uyumluluk için korunur; kilitli kaynaklar atlanır.
    """
    if not isinstance(source, dict):
        return None

    locked = source_is_locked(source)

    # Kilitli/reklam karşılığı kaynakları bu dışa aktarıcı çözmez.
    # CS3'ün normal olarak verdiği açık kaynaklar aşağıda işlenir.
    if locked:
        return None

    if not locked:
        # Önce enc_url varsa çöz (CS3 loadLinks: enc_url boş değilse decrypt et)
        enc = source.get("enc_url")
        if enc:
            decrypted = decrypt_enc_url(enc)
            if decrypted:
                return decrypted
        # enc_url yoksa veya çözülemediyse düz URL'yi kullan
        url = source.get("url")
        if isinstance(url, str) and url.startswith(("http://", "https://")):
            return url
        return None

    # Kilitli kaynak: unlock endpoint'ini çağır
    if client is None:
        return None  # client olmadan unlock yapılamaz

    source_id = source.get("id")
    if not source_id:
        return None

    return unlock_source(client, source_id)


def unlock_source(client, source_id):
    """
    DEX: unlockSource() — kilitli kaynakları çözer.
      1. JWT al (getJwt → /api/attest/verify) — önbellek varsa atla
      2. POST /api/source/unlock-ad/{id}/{swKey}/
         Headers: Authorization: Bearer <jwt> + X-Device-Id + imzalı standart headers
         Body: "{}"
      3. Yanıt: { ok: Boolean, enc_url: String } → AES-GCM çöz → stream URL
    """
    path = f"/api/source/unlock-ad/{source_id}/{SW_KEY}/"
    try:
        # DEX: unlockSource önce JWT kontrol ediyor (recheckJwt / getJwt)
        jwt = client.get_jwt()
        if not jwt:
            warn(f"unlock_source({source_id}): JWT alınamadı, unlock atlanıyor")
            return None

        r = client.request("POST", path, "{}", include_auth=True)
        if r.status_code == 200:
            data = r.json()
            enc = None
            ok_flag = True
            if isinstance(data, dict):
                # DEX: RecUnlockResponse { ok: Boolean, enc_url: String }
                ok_flag = data.get("ok", True)
                enc = data.get("enc_url") or data.get("encUrl") or data.get("url")
            elif isinstance(data, str) and len(data) > 10:
                enc = data
            if not ok_flag:
                warn(f"unlock_source({source_id}): sunucu ok=false döndü")
                return None
            if enc:
                decrypted = decrypt_enc_url(enc)
                if decrypted:
                    return decrypted
                # Bazı yanıtlar düz URL de dönebilir
                if enc.startswith(("http://", "https://")):
                    return enc
        elif r.status_code == 401:
            # JWT süresi dolmuş olabilir — önbelleği temizle ve bir kez daha dene
            warn(f"unlock_source({source_id}): HTTP 401 — JWT yenileniyor...")
            with client._jwt_lock:
                client._jwt_token = None
                client._jwt_expires_at = 0
            jwt2 = client.get_jwt()
            if jwt2:
                r2 = client.request("POST", path, "{}", include_auth=True)
                if r2.status_code == 200:
                    data2 = r2.json()
                    enc2 = None
                    if isinstance(data2, dict):
                        enc2 = data2.get("enc_url") or data2.get("encUrl") or data2.get("url")
                    elif isinstance(data2, str) and len(data2) > 10:
                        enc2 = data2
                    if enc2:
                        decrypted2 = decrypt_enc_url(enc2)
                        if decrypted2:
                            return decrypted2
                        if enc2.startswith(("http://", "https://")):
                            return enc2
                else:
                    warn(f"unlock_source({source_id}): JWT yenileme sonrası HTTP {r2.status_code}")
        elif r.status_code not in (403, 404):
            warn(f"unlock_source({source_id}): HTTP {r.status_code}")
    except Exception as exc:
        msg = str(exc)
        if "Max retries" not in msg and "timed out" not in msg.lower():
            warn(f"unlock_source({source_id}): {msg[:100]}")
    return None


def item_sources(item):
    sources = item.get("sources") or []
    if isinstance(sources, dict):
        return [sources]
    return sources if isinstance(sources, list) else []

def valid_sources(sources, client=None):
    """
    Kullanılabilir (URL çözülebilen) kaynak listesi döndür.
    client verilirse kilitli kaynaklar unlock endpoint'i ile denenir.
    """
    valid = []
    seen_urls = set()
    for src in sources or []:
        if not isinstance(src, dict):
            continue
        url = source_url(src, client=client)
        if url and url not in seen_urls:
            seen_urls.add(url)
            valid.append((src, url))
    # CS3: m3u8/hls tiplerini öne al
    valid.sort(key=lambda pair: 0 if (str(pair[0].get("type", "")).lower() in ("m3u8", "hls") or ".m3u8" in pair[1].lower()) else 1)
    return valid

def pick_source(sources, client=None):
    valid = valid_sources(sources, client=client)
    return valid[0] if valid else None

# -------------------- TOPLAMA --------------------

def collect_all(client):
    section("📡 CANLI KANALLAR")
    channels = client.fetch_category_set("channel", CHANNEL_CAT_IDS, "0")
    STATS["channels"] = len(channels)

    section("🎬 FİLMLER")
    movies = client.fetch_category_set("movie", MOVIE_CAT_IDS, "created")
    STATS["movies"] = len(movies)

    section("📺 DİZİLER")
    series = client.fetch_category_set("serie", SERIE_CAT_IDS, "created")
    STATS["series"] = len(series)

    # Dizi kartı kaynakları yerine sezon -> bölüm -> kaynak yapısı
    episode_rows = []
    valid_series = [serie for serie in series if serie.get("id") is not None]
    def get_serie_episodes(serie):
        rows = []
        seasons = client.fetch_seasons(serie.get("id"))
        for season in seasons:
            if not isinstance(season, dict):
                continue
            season_title = safe_name(season.get("title")) or "Sezon"
            for episode in season.get("episodes") or []:
                if not isinstance(episode, dict):
                    continue
                ep_title = safe_name(episode.get("title")) or "Bölüm"
                # client geçirilerek kilitli kaynaklar unlock edilir
                sources = valid_sources(episode.get("sources") or [], client=client)
                for src, url in sources:
                    ep_id = episode.get("id", "")
                    rows.append({"title": f"{safe_name(serie.get('title'))} - {season_title} - {ep_title}",
                                 "url": url, "logo": serie.get("image") or serie.get("cover") or "",
                                 "id": ep_id, "category": first_category(serie, "Diğer Diziler"),
                                 "source_type": src.get("type", ""),
                                 "source_title": src.get("title") or src.get("quality") or ""})
        return rows
    with ThreadPoolExecutor(max_workers=SEASON_WORKERS) as pool:
        futures = [pool.submit(get_serie_episodes, serie) for serie in valid_series]
        for n, future in enumerate(as_completed(futures), 1):
            try:
                episode_rows.extend(future.result())
            except Exception as exc:
                warn(f"Dizi sezon/bölüm hatası: {str(exc)[:140]}")
            if n % 50 == 0 or n == len(futures):
                info(f"Dizi detayları: {n}/{len(futures)} (eşzamanlı istek: {SEASON_WORKERS})")

    # Paralel görevlerin sonuçları birleştikten sonra deterministik tekilleştir.
    unique_rows = []
    episode_seen = set()
    for row in episode_rows:
        row_key = (row.get("id"), row.get("title"), row.get("url"))
        if row_key not in episode_seen:
            episode_seen.add(row_key)
            unique_rows.append(row)
    episode_rows = unique_rows
    STATS["episodes"] = len(episode_rows)
    return channels, movies, series, episode_rows

# -------------------- M3U ÇIKTISI --------------------

def m3u_line(item, url, group, title=None, logo=None, item_id=None):
    title = m3u_attr(title or item.get("title") or "İçerik")
    logo = m3u_attr(logo if logo is not None else item.get("image") or item.get("cover") or "")
    item_id = m3u_attr(item_id if item_id is not None else item.get("id", ""))
    group = m3u_attr(group)
    return (
        f'#EXTINF:-1 tvg-id="{item_id}" tvg-name="{title}" tvg-logo="{logo}" '
        f'group-title="{group}",{title}\n'
        f'#EXTVLCOPT:http-user-agent=googleusercontent\n'
        f'#EXTVLCOPT:http-referrer=https://twitter.com/\n'
        f'{url}\n\n'
    )

def m3u_attr(value):
    return safe_name(value).replace('"', "'")

def write_outputs(channels, movies, series, episode_rows, client=None):
    os.makedirs(BASE_DIR, exist_ok=True)
    for key in ("written_channels", "written_movies", "written_episodes"):
        STATS[key] = 0
    lines = [
        "#EXTM3U",
        f"# Generated: {datetime.now(timezone(timedelta(hours=3))).strftime('%Y-%m-%d %H:%M:%S')} TRT",
        f"# Channels: {len(channels)} | Movies: {len(movies)} | Series: {len(series)} | Episodes: {len(episode_rows)}",
        ""
    ]
    channel_stats, movie_stats, series_stats = {}, {}, {}
    locked_skips = 0
    unlock_ok = 0
    missing_channels = []
    missing_movies = []

    for item in channels:
        sources = item_sources(item) or []
        locked_count = sum(1 for src in sources if isinstance(src, dict) and source_is_locked(src))
        # Önce client olmadan dene (hızlı); kilitli varsa client ile unlock dene
        usable = valid_sources(sources, client=client)
        unlocked_here = sum(1 for src, _ in usable if source_is_locked(src))
        unlock_ok += unlocked_here
        locked_skips += max(0, locked_count - unlocked_here)
        group = "CANLI ▶ " + first_category(item, "Diğer Kanallar")
        if not usable:
            missing_channels.append(f"{safe_name(item.get('title') or 'İsimsiz kanal')} (ID: {item.get('id', '?')})")
        for index, (src, url) in enumerate(usable, 1):
            source_label = safe_name(src.get("title") or src.get("quality") or "")
            title = safe_name(item.get("title") or "Kanal")
            if source_label and len(usable) > 1:
                title += f" [{source_label}]"
            lines.append(m3u_line(item, url, group, title=title, item_id=item.get("id", "")))
            STATS["written_channels"] += 1
            channel_stats[group] = channel_stats.get(group, 0) + 1

    for item in movies:
        sources = item_sources(item) or []
        locked_count = sum(1 for src in sources if isinstance(src, dict) and source_is_locked(src))
        usable = valid_sources(sources, client=client)
        unlocked_here = sum(1 for src, _ in usable if source_is_locked(src))
        unlock_ok += unlocked_here
        locked_skips += max(0, locked_count - unlocked_here)
        group = "FİLM ▶ " + first_category(item, "Diğer Filmler")
        if not usable:
            missing_movies.append(f"{safe_name(item.get('title') or 'İsimsiz film')} (ID: {item.get('id', '?')})")
        for src, url in usable:
            source_label = safe_name(src.get("title") or src.get("quality") or "")
            title = safe_name(item.get("title") or "Film")
            if source_label and len(usable) > 1:
                title += f" [{source_label}]"
            lines.append(m3u_line(item, url, group, title=title, item_id=item.get("id", "")))
            STATS["written_movies"] += 1
            movie_stats[group] = movie_stats.get(group, 0) + 1

    for row in episode_rows:
        fake_item = {"title": row["title"], "image": row["logo"], "id": row["id"]}
        group = "DİZİ ▶ " + safe_name(row.get("category") or "Diğer Diziler")
        title = row["title"]
        if row.get("source_title"):
            title += f" [{safe_name(row['source_title'])}]"
        lines.append(m3u_line(fake_item, row["url"], group, title=title))
        STATS["written_episodes"] += 1
        series_stats[group] = series_stats.get(group, 0) + 1

    temp_path = M3U_PATH + ".tmp"
    with open(temp_path, "w", encoding="utf-8", newline="\n") as f:
        f.write("\n".join(lines))
    os.replace(temp_path, M3U_PATH)
    STATS["channel_categories"] = channel_stats
    STATS["movie_categories"] = movie_stats
    STATS["series_categories"] = series_stats
    STATS["locked_sources_skipped"] = locked_skips
    STATS["locked_sources_unlocked"] = unlock_ok
    STATS["missing_channels"] = missing_channels
    STATS["missing_movies"] = missing_movies
    if missing_channels:
        warn(f"Canlı URL bulunamayan kanal: {len(missing_channels)}")
        for name in missing_channels[:30]:
            warn(f"  • {name}")
        if len(missing_channels) > 30:
            warn(f"  ... ve {len(missing_channels) - 30} kayıt daha")
    if missing_movies:
        warn(f"URL bulunamayan film: {len(missing_movies)}")
    ok(f"M3U listesi oluşturuldu: {M3U_PATH}")
    return True

# -------------------- YÜKLEME --------------------

def dropbox_upload(path):
    if not all([DROPBOX_REFRESH_TOKEN, DROPBOX_APP_KEY, DROPBOX_APP_SECRET]):
        warn("Dropbox atlandı: DROPBOX_REFRESH_TOKEN / DROPBOX_APP_KEY / DROPBOX_APP_SECRET tanımlı değil.")
        return False
    try:
        info("Dropbox erişim anahtarı alınıyor...")
        r = requests.post("https://api.dropbox.com/oauth2/token", data={
            "grant_type": "refresh_token",
            "refresh_token": DROPBOX_REFRESH_TOKEN,
            "client_id": DROPBOX_APP_KEY,
            "client_secret": DROPBOX_APP_SECRET,
        }, timeout=20)
        r.raise_for_status()
        token = r.json()["access_token"]
        with open(path, "rb") as f:
            data = f.read()
        up = requests.post(
            "https://content.dropboxapi.com/2/files/upload",
            headers={
                "Authorization": f"Bearer {token}",
                "Dropbox-API-Arg": json.dumps({
                    "path": DROPBOX_PATH, "mode": "overwrite", "mute": True
                }),
                "Content-Type": "application/octet-stream",
            },
            data=data, timeout=60,
        )
        if up.status_code == 200:
            ok("Dropbox yüklemesi tamamlandı.")
            return True
        err(f"Dropbox HTTP {up.status_code}: {up.text[:250]}")
    except Exception as exc:
        err(f"Dropbox yükleme hatası: {exc}")
    return False

def github_upload(path):
    if not GITHUB_TOKEN:
        warn("GitHub atlandı: GITHUB_TOKEN ortam değişkeni tanımlı değil.")
        return False
    try:
        api = f"https://api.github.com/repos/{GITHUB_REPO}/contents/{GITHUB_FILE_PATH}"
        headers = {
            "Authorization": f"Bearer {GITHUB_TOKEN}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        old = requests.get(api, headers=headers, params={"ref": GITHUB_BRANCH}, timeout=20)
        if old.status_code not in (200, 404):
            err(f"GitHub okuma hatası HTTP {old.status_code}: {old.text[:250]}")
            return False
        payload = {
            "message": f"RecTV güncelleme {datetime.now().strftime('%d.%m.%Y %H:%M')}",
            "content": base64.b64encode(open(path, "rb").read()).decode("ascii"),
            "branch": GITHUB_BRANCH,
        }
        if old.status_code == 200:
            payload["sha"] = old.json().get("sha")
        result = requests.put(api, headers=headers, json=payload, timeout=60)
        if result.status_code in (200, 201):
            ok("GitHub yüklemesi tamamlandı.")
            return True
        err(f"GitHub HTTP {result.status_code}: {result.text[:300]}")
    except Exception as exc:
        err(f"GitHub yükleme hatası: {exc}")
    return False


def gist_upload(path):
    """M3U dosyasını mevcut Gist'e aynı dosya adıyla günceller (raw URL sabit kalır)."""
    if not GIST_TOKEN or not GIST_ID:
        warn("Gist atlandı: GIST_TOKEN veya GIST_ID tanımlı değil.")
        return False
    try:
        with open(path, "r", encoding="utf-8") as f:
            content = f.read()
        api = f"https://api.github.com/gists/{GIST_ID}"
        headers = {
            "Authorization": f"Bearer {GIST_TOKEN}",
            "Accept": "application/vnd.github+json",
            "X-GitHub-Api-Version": "2022-11-28",
        }
        response = requests.patch(
            api, headers=headers,
            json={"files": {GIST_FILENAME: {"content": content}}},
            timeout=60,
        )
        if response.status_code == 200:
            raw_url = (
                f"https://gist.githubusercontent.com/"
                f"{response.json().get('owner', {}).get('login', '')}/"
                f"{GIST_ID}/raw/{GIST_FILENAME}"
            )
            ok("Gist güncellendi.")
            info(f"Sabit M3U adresi: {raw_url}")
            return True
        err(f"Gist HTTP {response.status_code}: {response.text[:300]}")
    except Exception as exc:
        err(f"Gist yükleme hatası: {exc}")
    return False

# -------------------- ANA --------------------

def main():
    STATS["started"] = datetime.now()
    section("🚀 RecTV CS3 TAM İÇERİK TOPLAYICI")
    print(f"Domain: {', '.join(DOMAINS)}")
    print(f"Kanal kategorileri: {CHANNEL_CAT_IDS}")
    print(f"Film kategorileri: {MOVIE_CAT_IDS}")
    print(f"Dizi kategorileri: {SERIE_CAT_IDS}")
    if AESGCM is None:
        warn("AES-GCM modülü yok. Şifreli enc_url kaynakları çözülemeyecek.")
        warn("Kurulum: pip install cryptography")

    client = RecTVClient()
    if not client.choose_domain():
        err("CS3 domainlerinin hiçbiri yanıt vermedi. Dosya yazılmadı.")
        return

    channels, movies, series, episodes = collect_all(client)

    # Film/kanal kartlarında sources boşsa detay API'sinden gerçek kaynakları tamamla
    # (client ile çağrılarak kilitli kaynaklar da unlock deneniyor)
    for kind, rows in (("channel", channels), ("movie", movies)):
        # Burada client gönderme: kilitli kaynaklar bu kontrol sırasında unlock edilirse
        # write_outputs aşamasında ikinci kez unlock isteği atılmış olur.
        missing = [item for item in rows if not valid_sources(item_sources(item), client=None) and item.get("id") is not None]
        if missing:
            info(f"{kind}: {len(missing)} eksik kaynak detayı paralel alınıyor ({MAX_WORKERS} işçi)...")
            with ThreadPoolExecutor(max_workers=MAX_WORKERS) as pool:
                future_map = {pool.submit(client.fetch_detail, kind, item.get("id")): item for item in missing}
                for idx, future in enumerate(as_completed(future_map), 1):
                    item = future_map[future]
                    try:
                        detail = future.result()
                        if detail:
                            # Detay yanıtı kart verisini ezmesin; kaynakları ID/URL bazında birleştir.
                            for key, value in detail.items():
                                if key not in ("sources", "categories", "genres") and (item.get(key) in (None, "", [])):
                                    item[key] = value
                            for field in ("categories", "genres"):
                                if not item.get(field) and detail.get(field):
                                    item[field] = detail[field]
                            existing = item_sources(item)
                            incoming = detail.get("sources") or []
                            if isinstance(incoming, dict):
                                incoming = [incoming]
                            if isinstance(incoming, list):
                                merged_sources = []
                                seen_source_keys = set()
                                for src in existing + incoming:
                                    if not isinstance(src, dict):
                                        continue
                                    skey = (str(src.get("id", "")), str(src.get("url", "")), str(src.get("enc_url", "")))
                                    if skey not in seen_source_keys:
                                        seen_source_keys.add(skey)
                                        merged_sources.append(src)
                                if merged_sources:
                                    item["sources"] = merged_sources
                    except Exception as exc:
                        warn(f"{kind} detay hatası: {str(exc)[:120]}")
                    if idx % 100 == 0 or idx == len(missing):
                        info(f"{kind} detayları: {idx}/{len(missing)}")

    STATS["ended"] = datetime.now()
    write_outputs(channels, movies, series, episodes, client=client)
    if STATS["written_channels"] < len(channels):
        warn(f"Canlı kartı {len(channels)} fakat M3U'ya yazılan kaynak {STATS['written_channels']}; URL'siz/kilitli kaynaklar olabilir.")

    section("📊 İSTATİSTİKLER")
    total_written = STATS["written_channels"] + STATS["written_movies"] + STATS["written_episodes"]
    if client._dead_domains:
        warn(f"Erişilemeyen domain(ler): {', '.join(client._dead_domains)}")
    print(f"Canlı kanal kartı (API): {STATS['channels']}")
    print(f"Film kartı:         {STATS['movies']}")
    print(f"Dizi kartı:         {STATS['series']}")
    print(f"Dizi bölüm kaydı:   {STATS['episodes']}")
    print("-" * 36)
    print(f"M3U kanal kaydı:    {STATS['written_channels']}")
    print(f"Kaynak bulunamayan canlı: {len(STATS.get('missing_channels', []))}")
    print(f"M3U film:           {STATS['written_movies']}")
    print(f"M3U dizi bölümü:    {STATS['written_episodes']}")
    print(f"Unlock edilen kilitli: {STATS.get('locked_sources_unlocked', 0)}")
    print(f"Atlanan kilitli kaynak: {STATS.get('locked_sources_skipped', 0)}")
    print(f"TOPLAM M3U:         {total_written}")
    print(f"Geçen süre:         {(STATS['ended'] - STATS['started']).total_seconds():.1f} sn")
    print(f"Dosya:              {M3U_PATH}")

    section("☁️ DROPBOX")
    dropbox_upload(M3U_PATH)
    section("🐙 GITHUB")
    github_upload(M3U_PATH)
    section("🧷 GIST")
    gist_upload(M3U_PATH)
    section("🎉 TAMAMLANDI")

if __name__ == "__main__":
    try:
        main()
    except KeyboardInterrupt:
        print("\nDurduruldu.")
    except Exception as exc:
        err(f"Beklenmeyen hata: {exc}")
        import traceback
        traceback.print_exc()
