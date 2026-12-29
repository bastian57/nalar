#!/usr/bin/env node
/**
 * Nalar — prerender konten penuh (v6).
 *
 * v5.3 hanya mengganti tag OG — crawler tetap mendapat shell SPA kosong
 * (tanpa judul H1, tanpa isi artikel). Google News/Discover dan bot AI
 * (GPTBot, ClaudeBot, PerplexityBot) tidak selalu menjalankan JS, jadi
 * artikel Nalar nyaris tak terlihat oleh mereka.
 *
 * v6: untuk setiap rute, file statis di dist/ berisi KONTEN ASLI di dalam
 * <div id="root"> (judul, isi, gambar, tautan) + NewsArticle JSON-LD.
 * main.jsx memakai ReactDOM.createRoot — saat SPA dimuat, React mengganti
 * isi statis itu dengan aplikasi normal. Manusia tidak merasakan beda;
 * crawler membaca artikel lengkap tanpa JS.
 *
 * CATATAN: isi halaman statis /tentang, /metodologi, /koreksi di bawah ini
 * adalah cerminan ringkas dari src/pages/*.jsx — bila halaman JSX diubah,
 * perbarui juga STATIC_PAGES di sini.
 *
 * Tanpa dependensi eksternal — hanya fs/path Node bawaan.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const DIST = path.join(ROOT, 'dist');
const ARTICLES_DIR = path.join(ROOT, 'src', 'content', 'articles');
const SITE = 'https://nalar-news.pages.dev';
const FALLBACK_IMAGE = `${SITE}/nalar-icon.jpg`;
const AUTHOR_NAME = 'Redaksi Nalar';

const CATEGORY_NAMES = {
  politik: 'Politik',
  ekonomi: 'Ekonomi',
  global: 'Global',
  teknologi: 'Teknologi',
  sejarah: 'Sejarah',
  konspirasi: 'Konspirasi',
  olahraga: 'Olahraga',
};
const NAV_CATEGORIES = ['politik', 'ekonomi', 'global', 'teknologi', 'sejarah', 'konspirasi'];

const MONTHS_ID = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

function escAttr(s) {
  return esc(s);
}

/** Parser frontmatter minimal (format: key: value, nilai boleh dikutip). */
function parseFrontmatter(text) {
  const m = text.match(/^---\s*\n([\s\S]*?)\n---\s*\n([\s\S]*)$/);
  if (!m) return { meta: {}, body: text };
  const fm = {};
  for (const line of m[1].split('\n')) {
    const mm = line.match(/^(\w+):\s*(.*)$/);
    if (!mm) continue;
    let v = mm[2].trim();
    if ((v.startsWith('"') && v.endsWith('"')) ||
        (v.startsWith("'") && v.endsWith("'"))) {
      v = v.slice(1, -1);
    }
    fm[mm[1]] = v;
  }
  return { meta: fm, body: m[2].trim() };
}

/**
 * Konversi subset Markdown -> HTML.
 * Port 1:1 dari mdToHtml() di src/lib/articles.js — perilakunya harus sama
 * dengan yang dilihat pembaca di SPA.
 */
function inlineMd(s) {
  let t = esc(s);
  t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
  t = t.replace(/(^|[^*\w])\*([^*\n]+)\*/g, '$1<em>$2</em>');
  t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
  return t;
}

function mdToHtml(src) {
  const lines = src.split('\n');
  let html = '';
  let para = [];
  let listType = null;

  const flushPara = () => {
    if (para.length) {
      html += `<p>${inlineMd(para.join(' '))}</p>`;
      para = [];
    }
  };
  const closeList = () => {
    if (listType) {
      html += listType === 'ul' ? '</ul>' : '</ol>';
      listType = null;
    }
  };

  for (const rawLine of lines) {
    const line = rawLine.replace(/\s+$/, '');
    const trimmed = line.trim();
    if (!trimmed) {
      flushPara();
      closeList();
      continue;
    }
    let m;
    if ((m = trimmed.match(/^(#{1,4})\s+(.*)/))) {
      flushPara();
      closeList();
      const lvl = m[1].length;
      html += `<h${lvl}>${inlineMd(m[2])}</h${lvl}>`;
    } else if (/^---+$/.test(trimmed)) {
      flushPara();
      closeList();
      html += '<hr/>';
    } else if ((m = trimmed.match(/^>\s?(.*)/))) {
      flushPara();
      closeList();
      html += `<blockquote>${inlineMd(m[1])}</blockquote>`;
    } else if ((m = trimmed.match(/^[-*]\s+(.*)/))) {
      flushPara();
      if (listType !== 'ul') {
        closeList();
        html += '<ul>';
        listType = 'ul';
      }
      html += `<li>${inlineMd(m[1])}</li>`;
    } else if ((m = trimmed.match(/^\d+\.\s+(.*)/))) {
      flushPara();
      if (listType !== 'ol') {
        closeList();
        html += '<ol>';
        listType = 'ol';
      }
      html += `<li>${inlineMd(m[1])}</li>`;
    } else {
      closeList();
      para.push(trimmed);
    }
  }
  flushPara();
  closeList();
  return html;
}

function formatDateId(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return iso || '';
  return `${parseInt(m[3], 10)} ${MONTHS_ID[parseInt(m[2], 10) - 1]} ${m[1]}`;
}

function isoWithTz(iso) {
  const m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (!m) return new Date().toISOString();
  return `${m[1]}-${m[2]}-${m[3]}T00:00:00+07:00`;
}

function readingMinutes(body) {
  return Math.max(1, Math.round(String(body || '').split(/\s+/).length / 200));
}

function truncateHeadline(title) {
  const t = String(title || '').trim();
  if (t.length <= 110) return t;
  const cut = t.slice(0, 107).replace(/\s+\S*$/, '');
  return `${cut}…`;
}

/** Ganti content dari satu tag <meta property|name="X" ... />. */
function replaceMeta(html, attr, key, value) {
  const re = new RegExp(
    `<meta\\s+${attr}="${key}"\\s+content="[^"]*"\\s*/?>`,
  );
  if (!re.test(html)) {
    console.warn(`  ! tag ${attr}="${key}" tidak ditemukan di index.html`);
    return html;
  }
  return html.replace(
    re,
    `<meta ${attr}="${key}" content="${escAttr(value)}" />`,
  );
}

/** Sisipkan potongan HTML tepat sebelum </head>. */
function injectHead(html, snippet) {
  return html.replace('</head>', `${snippet}\n  </head>`);
}

/** Bungkus JSON-LD agar aman di dalam <script> (cegah </script> liar). */
function jsonLd(obj) {
  const raw = JSON.stringify(obj).replace(/</g, '\\u003c');
  return `<script type="application/ld+json">${raw}</script>`;
}

/** Header statis untuk crawler (nav sederhana, tautan asli). */
function staticHeader() {
  const links = NAV_CATEGORIES.map(
    (c) => `<a href="/kategori/${c}">${esc(CATEGORY_NAMES[c] || c)}</a>`,
  ).join(' | ');
  return `<header><p><a href="/">Nalar</a> — Berita Kritis &amp; Cerdas</p>` +
    `<nav>${links} | <a href="/metodologi">Metodologi</a> | ` +
    `<a href="/koreksi">Koreksi</a> | <a href="/tentang">Tentang</a></nav></header><hr/>`;
}

function staticFooter() {
  return `<hr/><footer><p>© 2026 Nalar. Berpikir kritis adalah hak semua orang. ` +
    `<a href="/metodologi">Metodologi</a> · <a href="/koreksi">Koreksi &amp; Kontak</a> · ` +
    `<a href="/tentang">Tentang Nalar</a> · <a href="/rss.xml">RSS</a></p></footer>`;
}

function articleBodyHtml(a) {
  const related = a.related || [];
  const relatedHtml = related.length
    ? `<section><h2>Terkait</h2><ul>${related.map(
        (r) => `<li><a href="/artikel/${escAttr(r.slug)}">${esc(r.title)}</a></li>`,
      ).join('')}</ul></section>`
    : '';
  return `<main><article>` +
    (a.thumbnail
      ? `<figure><img src="${escAttr(a.thumbnail)}" alt="${escAttr(a.title)}" />` +
        (a.photoCredit ? `<figcaption>Foto: ${esc(a.photoCredit)}</figcaption>` : '') +
        `</figure>`
      : '') +
    `<p><a href="/kategori/${escAttr(a.category)}">${esc(CATEGORY_NAMES[a.category] || a.category)}</a>` +
    ` · Oleh <a href="/tentang">${esc(AUTHOR_NAME)}</a>` +
    ` · ${esc(formatDateId(a.date))} · ${a.readingMinutes} menit baca</p>` +
    `<h1>${esc(a.title)}</h1>` +
    (a.excerpt ? `<p><em>${esc(a.excerpt)}</em></p>` : '') +
    `<hr/>` +
    `<div>${a.html}</div>` +
    `<aside><p><strong>Catatan redaksi:</strong> Artikel ini dirangkum dari berbagai ` +
    `sumber media dan ditulis ulang dengan analisis oleh Nalar. ` +
    `Baca <a href="/metodologi">metodologi kami</a> untuk memahami cara kerja redaksi.</p></aside>` +
    `</article>${relatedHtml}</main>`;
}

function newsArticleJsonLd(a, url) {
  const headline = truncateHeadline(a.title);
  const image = a.thumbnail && a.thumbnail.startsWith('http') ? a.thumbnail : FALLBACK_IMAGE;
  return {
    '@context': 'https://schema.org',
    '@type': 'NewsArticle',
    headline,
    description: a.excerpt || headline,
    image: [image],
    datePublished: isoWithTz(a.date),
    dateModified: isoWithTz(a.date),
    author: {
      '@type': 'Organization',
      name: AUTHOR_NAME,
      url: `${SITE}/tentang`,
    },
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'Nalar',
      url: SITE,
      logo: {
        '@type': 'ImageObject',
        url: FALLBACK_IMAGE,
      },
    },
    mainEntityOfPage: { '@type': 'WebPage', '@id': url },
    articleSection: CATEGORY_NAMES[a.category] || a.category,
    inLanguage: 'id',
  };
}

/** Halaman statis (cerminan ringkas src/pages/*.jsx). */
const STATIC_PAGES = {
  '/tentang': {
    title: 'Tentang Nalar — Nalar',
    description: 'Nalar adalah portal berita kritis, independen, dan mencerdaskan.',
    h1: 'Apa itu Nalar?',
    body: `<p><strong>Nalar</strong> adalah portal berita yang lahir dari kegelisahan sederhana: ` +
      `terlalu banyak berita hari ini ditulis untuk memancing klik, bukan untuk membuat ` +
      `pembaca paham. Judul bombastis, isi tipis, analisis nol.</p>` +
      `<p>Kami percaya pembaca Indonesia layak mendapatkan yang lebih baik — ringkasan yang ` +
      `jujur, analisis yang berani, dan sudut pandang yang tidak tunduk pada kepentingan ` +
      `pemilik modal media.</p>` +
      `<h2>Visi</h2><p>Menjadi ruang baca bagi mereka yang menolak dibodohi: kritis, independen, ` +
      `ter-aktual — dan yang terpenting, <strong>mencerdaskan</strong>.</p>` +
      `<h2>Misi</h2><ul><li>Menyajikan rangkuman peristiwa yang padat dan jujur, tanpa sensasionalisme.</li>` +
      `<li>Membedah framing media: menunjukkan apa yang ditonjolkan dan apa yang disembunyikan.</li>` +
      `<li>Menggunakan teknologi kecerdasan buatan secara transparan untuk mempercepat kerja redaksi.</li>` +
      `<li>Tetap independen — tidak dibiayai pihak yang kami kritik.</li></ul>` +
      `<h2>Siapa di balik Nalar?</h2><p>Nalar dikelola secara independen dengan bantuan teknologi AI ` +
      `untuk perangkuman dan penulisan. Keputusan editorial mengikuti standar yang ditetapkan ` +
      `manusia, bukan sekadar keluaran mesin.</p>` +
      `<blockquote>Berpikir kritis adalah hak semua orang. Nalar ada untuk menjaganya.</blockquote>`,
  },
  '/metodologi': {
    title: 'Metodologi Nalar — Nalar',
    description: 'Bagaimana Nalar menulis berita tanpa wartawan di lapangan — terbuka, tanpa ditutup-tutupi.',
    h1: 'Metodologi Nalar',
    body: `<p>Bagaimana sebuah portal bisa menulis berita tanpa wartawan di lapangan? ` +
      `Berikut cara kerja kami — terbuka, tanpa ditutup-tutupi.</p>` +
      `<h2>1. Pengumpulan dari berbagai sumber</h2><p>Setiap siklus penerbitan, mesin Nalar ` +
      `memantau berbagai portal berita nasional dan internasional — dari media arus utama ` +
      `hingga publikasi independen. Tujuannya satu: tidak bergantung pada satu versi cerita.</p>` +
      `<h2>2. Ekstraksi fakta, bukan kalimat</h2><p>Dari setiap liputan, yang kami ambil hanyalah ` +
      `<strong>fakta</strong>: siapa, apa, kapan, di mana, dan bagaimana. Kami tidak pernah ` +
      `menyalin kalimat dari sumber mana pun.</p>` +
      `<h2>3. Penulisan ulang dengan sudut pandang kritis</h2><p>Fakta-fakta tersebut kemudian ` +
      `<strong>ditulis ulang sepenuhnya</strong> dengan analisis kritis: apa yang tidak ` +
      `dikatakan media? Siapa yang diuntungkan dari framing ini?</p>` +
      `<h2>4. Peran kecerdasan buatan</h2><p>Proses perangkuman dan penulisan dibantu oleh ` +
      `<strong>kecerdasan buatan</strong>. Arah editorial, standar kritis, dan keputusan akhir ` +
      `tentang apa yang layak terbit tetap mengikuti prinsip yang ditetapkan redaksi manusia.</p>` +
      `<h2>5. Mengapa sumber tidak dicantumkan per artikel?</h2><p>Mencantumkan lima sampai ` +
      `sepuluh sumber di setiap artikel membuat bacaan berantakan. Sebagai gantinya, kami ` +
      `menjelaskan metodologi ini satu kali, di halaman ini, agar transparan tanpa ` +
      `mengorbankan kenyamanan membaca.</p>` +
      `<h2>6. Keterbatasan yang kami akui</h2><p>Nalar tidak memiliki wartawan di lapangan. ` +
      `Kami tidak mewawancarai narasumber secara langsung dan tidak melakukan investigasi ` +
      `primer. Yang kami lakukan adalah <strong>analisis sekunder yang tajam</strong> atas ` +
      `liputan yang sudah ada.</p>`,
  },
  '/koreksi': {
    title: 'Koreksi & Kontak — Nalar',
    description: 'Kebijakan koreksi Nalar: berita yang salah dibetulkan secara terbuka, bukan diam-diam.',
    h1: 'Koreksi & Kontak',
    body: `<p>Berita yang salah harus dibetulkan — secara terbuka, bukan diam-diam.</p>` +
      `<h2>Kebijakan koreksi</h2><p>Nalar menulis dari rangkuman berbagai sumber media, dibantu ` +
      `kecerdasan buatan. Bila kesalahan lolos — angka tertukar, tanggal meleset, konteks ` +
      `kurang tepat — kami membetulkannya dengan cara yang bisa dilacak: catatan koreksi ` +
      `ditambahkan di bawah artikel yang diperbaiki, tanggal perubahan diperbarui, dan ` +
      `kesalahan faktual besar tidak dihapus diam-diam.</p>` +
      `<h2>Laporkan kesalahan</h2><p>Menemukan fakta yang salah di artikel Nalar? Kirimkan melalui ` +
      `<a href="https://t.me/Nalar_News_bot">Telegram @Nalar_News_bot</a> dengan menyertakan ` +
      `tautan artikel dan bagian yang keliru. Laporan dibaca redaksi dan ditindaklanjuti; ` +
      `koreksi yang terverifikasi diterbitkan sebagai catatan di artikel terkait.</p>` +
      `<h2>Log koreksi</h2><p>Koreksi terbuka yang sudah diterbitkan, terbaru di atas.</p><ul>` +
      `<li><strong>17 Desember 2026</strong> — Reflect Orbital: versi awal keliru menyebutnya perusahaan rintisan asal Indonesia; faktanya berbasis di California, Amerika Serikat.</li>` +
      `<li><strong>29 Desember 2026</strong> — Restitusi pajak Rp2,35 triliun: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Data center sel otak Singapura: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Bloop 1997: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Dividen interim BRI Rp140/saham: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Ekraf Peduli: 10 startup solusi bencana: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Segel Indus: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Emas perhiasan vs batangan: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Samsung x BTS ARIRANG: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Stonehenge: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Menteri Pertanian / teknologi tropis: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Posko Nataru 2026/2027: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Reformasi Ekonomi G20 / Rp62 triliun: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Gunung Padang: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Super League Pekan 16: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Belanja produk lokal: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Cahaya Hessdalen: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Supermoon Natal 2026: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Peringkat BBB+ Indonesia: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Candi Sukuh: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Rp24,6 miliar dari PSA: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — GP Ansor / Indonesia Emas 2045: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Misteri Moai: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Rohonc Codex: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Kecksburg 1965: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Segitiga Masalembo: catatan koreksi diterbitkan di artikel terkait.</li><li><strong>29 Desember 2026</strong> — Arca Domas Baduy: catatan koreksi diterbitkan di artikel terkait.</li></ul>` +
      `<h2>Kontak redaksi</h2><p>Untuk pertanyaan umum, kerja sama, atau laporan kesalahan, hubungi ` +
      `kami lewat Telegram. Nalar tidak memiliki kantor redaksi fisik — seluruh kerja ` +
      `editorial berjalan secara daring dan otonom.</p>`,
  },
};

function writeStatic(outRel, html) {
  const outPath = path.join(DIST, outRel, 'index.html');
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, html, 'utf-8');
}

function main() {
  const indexPath = path.join(DIST, 'index.html');
  if (!fs.existsSync(indexPath)) {
    console.error('Prerender GAGAL: dist/index.html tidak ada. Jalankan vite build dulu.');
    process.exit(1);
  }
  const shell = fs.readFileSync(indexPath, 'utf-8');
  if (!shell.includes('<div id="root"></div>')) {
    console.error('Prerender GAGAL: shell tidak punya <div id="root"></div>.');
    process.exit(1);
  }

  // Muat semua artikel
  const articles = fs.readdirSync(ARTICLES_DIR)
    .filter((f) => f.endsWith('.md'))
    .map((file) => {
      const { meta, body } = parseFrontmatter(
        fs.readFileSync(path.join(ARTICLES_DIR, file), 'utf-8'),
      );
      if (meta.sample === 'true' || !meta.title) return null;
      const slug = meta.slug || file.replace(/\.md$/, '');
      return {
        slug,
        title: meta.title,
        date: meta.date || '',
        category: (meta.category || 'umum').toLowerCase(),
        excerpt: meta.excerpt || '',
        thumbnail: (meta.thumbnail || '').startsWith('http') ? meta.thumbnail : '',
        photoCredit: meta.photo_credit || '',
        body,
        html: mdToHtml(body),
        readingMinutes: readingMinutes(body),
        related: [],
      };
    })
    .filter(Boolean)
    .sort((a, b) => (b.date || '').localeCompare(a.date || ''));

  const byCategory = {};
  for (const a of articles) {
    (byCategory[a.category] = byCategory[a.category] || []).push(a);
  }
  for (const a of articles) {
    a.related = (byCategory[a.category] || [])
      .filter((x) => x.slug !== a.slug)
      .slice(0, 2);
  }

  let ok = 0;
  let logoFallback = 0;

  // 1) Halaman artikel
  for (const a of articles) {
    const url = `${SITE}/artikel/${a.slug}`;
    const image = a.thumbnail || FALLBACK_IMAGE;
    if (!a.thumbnail) logoFallback++;
    const fullTitle = `${a.title} — Nalar`;

    let html = shell;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escAttr(fullTitle)}</title>`);
    html = replaceMeta(html, 'name', 'description', a.excerpt);
    html = replaceMeta(html, 'property', 'og:type', 'article');
    html = replaceMeta(html, 'property', 'og:title', a.title);
    html = replaceMeta(html, 'property', 'og:description', a.excerpt);
    html = replaceMeta(html, 'property', 'og:image', image);
    html = replaceMeta(html, 'property', 'og:url', url);
    html = replaceMeta(html, 'name', 'twitter:title', a.title);
    html = replaceMeta(html, 'name', 'twitter:description', a.excerpt);
    html = replaceMeta(html, 'name', 'twitter:image', image);
    const extra = [
      `<meta property="article:published_time" content="${escAttr(isoWithTz(a.date))}" />`,
      `<meta property="article:modified_time" content="${escAttr(isoWithTz(a.date))}" />`,
      `<meta property="article:author" content="${escAttr(AUTHOR_NAME)}" />`,
      a.category
        ? `<meta property="article:section" content="${escAttr(CATEGORY_NAMES[a.category] || a.category)}" />`
        : '',
    ].filter(Boolean).join('\n    ');
    html = html.replace(
      /(<meta property="og:url" content="[^"]*" \/>)/,
      `$1\n    ${extra}`,
    );
    html = injectHead(
      html,
      `    <link rel="canonical" href="${escAttr(url)}" />\n    ${jsonLd(newsArticleJsonLd(a, url))}`,
    );
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root">${staticHeader()}${articleBodyHtml(a)}${staticFooter()}</div>`,
    );
    writeStatic(path.join('artikel', a.slug), html);
    ok++;
  }

  // 2) Beranda — daftar 20 artikel terbaru
  const latest = articles.slice(0, 20);
  const homeList = latest.map(
    (a) => `<article><h2><a href="/artikel/${escAttr(a.slug)}">${esc(a.title)}</a></h2>` +
      `<p>${esc(CATEGORY_NAMES[a.category] || a.category)} · ${esc(formatDateId(a.date))}</p>` +
      (a.excerpt ? `<p>${esc(a.excerpt)}</p>` : '') + `</article>`,
  ).join('\n');
  const homeJsonLd = {
    '@context': 'https://schema.org',
    '@type': 'WebSite',
    name: 'Nalar',
    url: `${SITE}/`,
    inLanguage: 'id',
    publisher: {
      '@type': 'NewsMediaOrganization',
      name: 'Nalar',
      url: SITE,
      logo: { '@type': 'ImageObject', url: FALLBACK_IMAGE },
    },
  };
  let home = shell;
  home = injectHead(
    home,
    `    <link rel="canonical" href="${escAttr(`${SITE}/`)}" />\n    ${jsonLd(homeJsonLd)}`,
  );
  home = home.replace(
    '<div id="root"></div>',
    `<div id="root">${staticHeader()}<main><h1>Nalar — Berita Kritis &amp; Cerdas</h1>` +
    `<p>Portal berita kritis, independen, dan mencerdaskan. Dirangkum dari berbagai ` +
    `media, dianalisis dengan tajam.</p>${homeList}</main>${staticFooter()}</div>`,
  );
  fs.writeFileSync(indexPath, home, 'utf-8');

  // 3) Halaman kategori
  let catPages = 0;
  for (const [cat, list] of Object.entries(byCategory)) {
    const catUrl = `${SITE}/kategori/${cat}`;
    const items = list.map(
      (a) => `<article><h2><a href="/artikel/${escAttr(a.slug)}">${esc(a.title)}</a></h2>` +
        `<p>${esc(formatDateId(a.date))}</p>` +
        (a.excerpt ? `<p>${esc(a.excerpt)}</p>` : '') + `</article>`,
    ).join('\n');
    let html = shell;
    const catTitle = `${CATEGORY_NAMES[cat] || cat} — Nalar`;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escAttr(catTitle)}</title>`);
    html = replaceMeta(html, 'name', 'description', `Berita ${CATEGORY_NAMES[cat] || cat} terbaru dari Nalar.`);
    html = replaceMeta(html, 'property', 'og:title', catTitle);
    html = replaceMeta(html, 'property', 'og:url', catUrl);
    html = injectHead(html, `    <link rel="canonical" href="${escAttr(catUrl)}" />`);
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root">${staticHeader()}<main><h1>${esc(CATEGORY_NAMES[cat] || cat)}</h1>` +
      `${items}</main>${staticFooter()}</div>`,
    );
    writeStatic(path.join('kategori', cat), html);
    catPages++;
  }

  // 4) Halaman statis (tentang / metodologi / koreksi)
  let staticPages = 0;
  for (const [route, page] of Object.entries(STATIC_PAGES)) {
    const url = `${SITE}${route}`;
    let html = shell;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>${escAttr(page.title)}</title>`);
    html = replaceMeta(html, 'name', 'description', page.description);
    html = replaceMeta(html, 'property', 'og:title', page.title);
    html = replaceMeta(html, 'property', 'og:description', page.description);
    html = replaceMeta(html, 'property', 'og:url', url);
    html = replaceMeta(html, 'name', 'twitter:title', page.title);
    html = replaceMeta(html, 'name', 'twitter:description', page.description);
    html = injectHead(html, `    <link rel="canonical" href="${escAttr(url)}" />`);
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root">${staticHeader()}<main><h1>${esc(page.h1)}</h1>${page.body}</main>${staticFooter()}</div>`,
    );
    writeStatic(route.slice(1), html);
    staticPages++;
  }

  // 5) /cari — butuh JS; beri halaman statis minimal
  {
    let html = shell;
    html = html.replace(/<title>[^<]*<\/title>/, `<title>Pencarian — Nalar</title>`);
    html = injectHead(html, `    <link rel="canonical" href="${escAttr(`${SITE}/cari`)}" />`);
    html = html.replace(
      '<div id="root"></div>',
      `<div id="root">${staticHeader()}<main><h1>Pencarian</h1>` +
      `<p>Pencarian artikel membutuhkan JavaScript. Silakan kembali ke ` +
      `<a href="/">beranda</a> dan telusuri artikel terbaru di sana.</p></main>${staticFooter()}</div>`,
    );
    writeStatic('cari', html);
  }

  console.log(`Prerender v6: ${ok} artikel + beranda + ${catPages} kategori + ` +
    `${staticPages} halaman statis + cari` +
    (logoFallback ? ` (${logoFallback} pakai logo fallback, tanpa thumbnail)` : ''));
}

main();
