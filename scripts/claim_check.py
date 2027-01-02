#!/usr/bin/env python3
"""
Nalar — Claim-check gate v6.1.

Masalah: artikel LLM langsung tayang tanpa verifikasi angka. Model bisa
mengarang angka (Rp, persen, tanggal, jumlah) yang tidak ada di bahan
sumber — risiko terbesar portal AI otonom (akurasi + penalti konten AI
massal Google).

Cara kerja (deterministik, tanpa LLM, tanpa dependensi baru):
  1. Ekstrak klaim numerik kunci dari judul + badan artikel via regex:
     nominal Rp, persen, nominal USD, tanggal lengkap, jumlah+satuan,
     dan angka besar berformat ribuan.
  2. Verifikasi tiap klaim terhadap teks sumber yang dipakai menulis
     artikel (judul + ringkasan RSS). Angka dinormalisasi dulu:
     format Indonesia (1.234,56) dan kata skala (ribu/juta/miliar/
     triliun) diubah ke nilai numerik, lalu dicocokkan dengan toleransi.
  3. Vonis:
     - "berat"  : >=3 klaim tak terdukung ATAU ada angka di judul yang
                  tak terdukung -> artikel DITAHAN ke review_queue.json,
                  tidak tayang.
     - "ringan" : 1-2 klaim tak terdukung -> tetap tayang, dicatat di
                  review_queue.json dengan status published.
     - "ok"     : semua klaim terdukung (atau tidak ada klaim numerik).

Gate hanya untuk kategori berita yang punya teks sumber RSS. Sejarah/
konspirasi evergreen tanpa teks sumber melewati gate (dicatat di report
oleh pemanggil). Error internal gate = fail-open: pemanggil menangkap
exception, mencatat log, artikel tetap tayang — pipeline tidak boleh
mati karena pemeriksanya sendiri.
"""
import json
import logging
import re
from datetime import datetime, timedelta, timezone
from pathlib import Path

log = logging.getLogger("nalar-claim-check")

REVIEW_FILE = Path(__file__).resolve().parent / "review_queue.json"
REVIEW_MAX_ENTRIES = 100
HEAVY_UNSUPPORTED_MIN = 3  # >= segini klaim tak terdukung = flag berat
WIB = timezone(timedelta(hours=7))

_SCALE = {
    "ribu": 1e3, "rb": 1e3,
    "juta": 1e6, "jt": 1e6, "million": 1e6,
    "miliar": 1e9, "billion": 1e9,
    "triliun": 1e12, "trillion": 1e12,
}

_MONTHS = {
    "januari": 1, "februari": 2, "maret": 3, "april": 4, "mei": 5,
    "juni": 6, "juli": 7, "agustus": 8, "september": 9, "oktober": 10,
    "november": 11, "desember": 12,
}

_UNITS = (
    "orang|jiwa|korban|unit|hektare|hektar|ha|kilometer|km|meter|ton|"
    "ekor|kasus|siswa|sekolah|rumah|kendaraan|pesawat|kapal|negara|"
    "provinsi|kabupaten|kota|desa|perusahaan|bank|kursi|suara|pemilih|"
    "anggota|pegawai|pekerja|buruh|petani|nelayan|pasien|dokter|guru|"
    "mahasiswa|penumpang|wisatawan|pengunjung|pengguna|pelanggan|"
    "pengikut|dolar|euro|yen|yuan|poin|derajat|liter|barel|megawatt|"
    "gigawatt|mw|gw|dosis|butir|lembar|bidang|titik|lokasi|wilayah|"
    "daerah|kecamatan|kelurahan|rt|rw|jemaah|haji|atlet|medali|gol"
)

_NUM = r"\d[\d.,]*\d|\d"
_SCALE_WORD = r"triliun|miliar|juta|ribu|trillion|billion|million|jt|rb"

_PATTERNS = [
    ("rp", re.compile(
        r"Rp\.?\s*(" + _NUM + r")\s*(" + _SCALE_WORD + r")?\b", re.I)),
    ("usd", re.compile(
        r"(?:US\$|USD|\$)\s*(" + _NUM + r")\s*(" + _SCALE_WORD + r")?\b",
        re.I)),
    ("persen", re.compile(r"(" + _NUM + r")\s*(?:%|persen\b)", re.I)),
    ("jumlah", re.compile(
        r"(" + _NUM + r")\s*(" + _SCALE_WORD + r")?\s*(?:"
        + _UNITS + r")\b", re.I)),
    ("angka-besar", re.compile(r"\b\d{1,3}(?:\.\d{3})+(?:,\d+)?\b")),
]
_DATE_ID = re.compile(
    r"\b(\d{1,2})\s+(" + "|".join(_MONTHS) + r")\s+(\d{4})\b", re.I)
_DATE_SLASH = re.compile(r"\b(\d{1,2})/(\d{1,2})/(\d{4})\b")
_DATE_PARTIAL = re.compile(r"\b(\d{1,2})/(\d{1,2})\b")
# Angka generik di teks sumber (untuk pencocokan nilai): token angka +
# kata skala opsional sesudahnya.
_SOURCE_NUM = re.compile(
    r"(" + _NUM + r")\s*(" + _SCALE_WORD + r")?\b", re.I)


def parse_number(raw):
    """Ubah token angka format Indonesia/Inggris ke float.

    '1.234.567' -> 1234567 (titik = ribuan), '2,5' -> 2.5 (koma =
    desimal), '1.234,56' -> 1234.56, '1,234.56' -> 1234.56 (pemisah
    terakhir = desimal), '128' -> 128. Gagal -> None.
    """
    s = (raw or "").strip().rstrip(".,")
    if not s:
        return None
    try:
        if "." in s and "," in s:
            if s.rfind(",") > s.rfind("."):  # 1.234,56
                s = s.replace(".", "").replace(",", ".")
            else:  # 1,234.56
                s = s.replace(",", "")
        elif "," in s:
            if s.count(",") > 1:
                s = s.replace(",", "")  # 1,234,567 = ribuan Inggris
            else:
                # Konvensi Indonesia: koma tunggal = desimal, termasuk
                # "1,234 triliun" = 1.234 triliun (bukan 1234 triliun).
                s = s.replace(",", ".")
        elif "." in s:
            parts = s.split(".")
            if all(len(p) == 3 for p in parts[1:]):
                s = s.replace(".", "")  # 1.234.567 = ribuan Indonesia
            # selain itu titik desimal Inggris, biarkan
        return float(s)
    except ValueError:
        return None


def _scaled(num_raw, scale_word):
    val = parse_number(num_raw)
    if val is None:
        return None
    if scale_word:
        val *= _SCALE.get(scale_word.lower(), 1.0)
    return val


def extract_claims(text):
    """Ekstrak klaim numerik kunci dari teks.

    Return list dict {raw, kind, value} — value float untuk klaim angka,
    tuple (hari, bulan, tahun) untuk klaim tanggal. Klaim yang tumpang
    tindih (mis. 'Rp128 triliun' juga tertangkap pola angka-besar)
    dideduplikasi berdasarkan rentang karakter + nilai.
    """
    text = text or ""
    claims = []
    spans = []
    # Tanggal dulu: rentangnya memblokir pola angka lain agar tahun pada
    # "14 Desember 2026 korban..." tidak tertangkap sebagai "2026 korban".
    for m in _DATE_ID.finditer(text):
        spans.append((m.start(), m.end()))
        claims.append({
            "raw": m.group(0), "kind": "tanggal",
            "value": (int(m.group(1)), _MONTHS[m.group(2).lower()],
                      int(m.group(3))),
        })
    for m in _DATE_SLASH.finditer(text):
        spans.append((m.start(), m.end()))
        claims.append({
            "raw": m.group(0), "kind": "tanggal",
            "value": (int(m.group(1)), int(m.group(2)), int(m.group(3))),
        })
    for kind, pat in _PATTERNS:
        for m in pat.finditer(text):
            if any(m.start() < e and s < m.end() for s, e in spans):
                continue
            if kind == "angka-besar":
                value = parse_number(m.group(0))
            else:
                value = _scaled(m.group(1), m.group(2)
                                if m.lastindex and m.lastindex >= 2 else None)
            if value is None:
                continue
            # Tahun telanjang (1900-2099) bukan klaim jumlah:
            # "2026 orang" hampir selalu sisa frasa tanggal.
            if kind == "jumlah" and re.fullmatch(r"(19|20)\d\d",
                                                 m.group(1)):
                continue
            spans.append((m.start(), m.end()))
            claims.append({"raw": m.group(0).strip(), "kind": kind,
                           "value": value})
    # Dedup klaim identik (nilai + jenis sama disebut berulang = 1 klaim)
    seen = set()
    unique = []
    for c in claims:
        key = (c["kind"], c["value"])
        if key in seen:
            continue
        seen.add(key)
        unique.append(c)
    return unique


def _source_values(source_text):
    """Semua nilai numerik di teks sumber (ternormalisasi + berskala)."""
    values = []
    for m in _SOURCE_NUM.finditer(source_text or ""):
        val = _scaled(m.group(1), m.group(2))
        if val is not None:
            values.append(val)
    return values


def _source_dates(source_text):
    """Tanggal (hari, bulan, tahun) + parsial (hari, bulan) dari sumber."""
    full, partial = set(), set()
    for m in _DATE_ID.finditer(source_text or ""):
        full.add((int(m.group(1)), _MONTHS[m.group(2).lower()],
                  int(m.group(3))))
    for m in _DATE_SLASH.finditer(source_text or ""):
        full.add((int(m.group(1)), int(m.group(2)), int(m.group(3))))
    for m in _DATE_PARTIAL.finditer(source_text or ""):
        partial.add((int(m.group(1)), int(m.group(2))))
    return full, partial


def _value_supported(value, source_values):
    for sv in source_values:
        if sv == value:
            return True
        denom = max(abs(sv), abs(value), 1.0)
        if abs(sv - value) / denom <= 0.005:  # toleransi pembulatan 0,5%
            return True
    return False


def check_claims(title, body, source_text):
    """Verifikasi klaim numerik judul+badan terhadap teks sumber.

    Return dict: {verdict: ok|ringan|berat, total, supported,
    unsupported: [raw...], title_unsupported: [raw...], reasons: [...]}
    """
    source_values = _source_values(source_text)
    full_dates, partial_dates = _source_dates(source_text)

    def supported(claim):
        if claim["kind"] == "tanggal":
            d, mo, y = claim["value"]
            return (d, mo, y) in full_dates or (d, mo) in partial_dates
        return _value_supported(claim["value"], source_values)

    body_claims = extract_claims(body)
    title_claims = extract_claims(title)
    unsupported = [c["raw"] for c in body_claims if not supported(c)]
    title_unsupported = [c["raw"] for c in title_claims
                         if not supported(c)]
    reasons = []
    if title_unsupported:
        reasons.append("angka di judul tak terdukung sumber: "
                       + ", ".join(title_unsupported))
    if len(unsupported) >= HEAVY_UNSUPPORTED_MIN:
        reasons.append("%d klaim numerik tak terdukung sumber (ambang %d)"
                       % (len(unsupported), HEAVY_UNSUPPORTED_MIN))
    elif unsupported:
        reasons.append("%d klaim numerik tak terdukung sumber"
                       % len(unsupported))
    if title_unsupported or len(unsupported) >= HEAVY_UNSUPPORTED_MIN:
        verdict = "berat"
    elif unsupported:
        verdict = "ringan"
    else:
        verdict = "ok"
    return {
        "verdict": verdict,
        "total": len(body_claims),
        "supported": len(body_claims) - len(unsupported),
        "unsupported": unsupported,
        "title_unsupported": title_unsupported,
        "reasons": reasons,
    }


def append_review(entry, path=None):
    """Tambahkan entri ke review_queue.json (buat file bila belum ada).

    Antrean dibatasi REVIEW_MAX_ENTRIES entri terakhir agar file tidak
    membengkak. Gagal tulis = log, bukan exception (fail-open).
    """
    path = Path(path) if path else REVIEW_FILE
    try:
        queue = []
        if path.exists():
            data = json.loads(path.read_text(encoding="utf-8"))
            if isinstance(data, list):
                queue = data
        entry = dict(entry)
        entry.setdefault(
            "ts_wib", datetime.now(WIB).strftime("%Y-%m-%d %H:%M WIB"))
        queue.append(entry)
        queue = queue[-REVIEW_MAX_ENTRIES:]
        path.write_text(json.dumps(queue, ensure_ascii=False, indent=1),
                        encoding="utf-8")
        return True
    except Exception as e:  # noqa: BLE001 — antrean gagal != pipeline mati
        log.warning("Gagal tulis review_queue: %s", e)
        return False


_URL_RE = re.compile(r"https?://[^\s)>\]]+", re.I)


def source_link_gate(title, body, source_links=None):
    """Gerbang sumber v6.3: statistik wajib tautan sumber atau label.

    Return (boleh_tayang, body_baru, catatan):
    - Tidak ada klaim statistik -> lolos apa adanya.
    - Ada statistik + body sudah memuat tautan http(s) -> lolos.
    - Ada statistik, body tanpa tautan, tapi source_links tersedia ->
      bagian "Sumber bacaan" ditempel di akhir artikel, lolos.
    - Ada statistik, tanpa tautan apa pun -> TIDAK ditahan (evergreen
      sejarah/konspirasi akan selalu kena), tapi ditempel label jujur
      bahwa angka belum terverifikasi tautan sumber. Pembaca dan mesin
      pencari melihat status buktinya, sesuai brand bedah klaim.
    """
    claims = extract_claims(f"{title}\n{body}")
    if not claims:
        return True, body, "tanpa klaim statistik"
    if _URL_RE.search(body or ""):
        return True, body, f"{len(claims)} klaim statistik, tautan sumber ada di artikel"
    links = [l for l in (source_links or []) if l and _URL_RE.match(l)]
    # dedup, maks 5
    seen, uniq = set(), []
    for l in links:
        if l not in seen:
            seen.add(l); uniq.append(l)
    if uniq:
        daftar = "\n".join(f"- {l}" for l in uniq[:5])
        body2 = (body.rstrip() +
                 "\n\n## Sumber bacaan\n\nAngka dan fakta dalam artikel ini "
                 "dirangkum dari liputan berikut:\n\n" + daftar + "\n")
        return True, body2, f"{len(claims)} klaim statistik, {min(len(uniq),5)} tautan sumber ditempel"
    body2 = (body.rstrip() +
             "\n\n> **Catatan sumber:** artikel ini memuat angka/statistik "
             "yang belum terverifikasi tautan sumber langsung. Perlakukan "
             "angka tersebut sebagai BELUM TERBUKTI sampai redaksi "
             "menautkan sumbernya; laporan koreksi dibuka di halaman Koreksi.\n")
    return True, body2, f"{len(claims)} klaim statistik TANPA tautan sumber — label BELUM TERBUKTI ditempel"
