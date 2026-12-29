import { Link } from 'react-router-dom'

export default function Koreksi() {
  return (
    <main className="container-nalar py-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-tinta-600 dark:text-tinta-400">
          Transparansi
        </p>
        <h1 className="mt-2 font-serif text-4xl font-extrabold text-neutral-900 dark:text-white">
          Koreksi &amp; Kontak
        </h1>
        <p className="mt-4 font-serif text-lg italic leading-8 text-neutral-600 dark:text-neutral-400">
          Berita yang salah harus dibetulkan — secara terbuka, bukan diam-diam.
        </p>

        <hr className="my-8 border-neutral-200 dark:border-neutral-800" />

        <div className="article-body">
          <h2>Kebijakan koreksi</h2>
          <p>
            Nalar menulis dari rangkuman berbagai sumber media, dibantu kecerdasan
            buatan. Meski setiap artikel melewati pemeriksaan otomatis, kesalahan
            tetap bisa lolos — angka yang tertukar, tanggal yang meleset, atau
            konteks yang kurang tepat.
          </p>
          <p>
            Bila itu terjadi, kami membetulkannya dengan cara yang bisa dilacak:
          </p>
          <ul>
            <li>
              <strong>Catatan koreksi</strong> ditambahkan di bawah artikel yang
              diperbaiki, berisi apa yang salah dan apa yang benar.
            </li>
            <li>
              <strong>Tanggal perubahan</strong> artikel diperbarui, sehingga
              pembaca tahu kapan terakhir kali artikel itu disentuh.
            </li>
            <li>
              Kesalahan faktual yang besar tidak dihapus diam-diam — artikelnya
              tetap ada, dengan koreksinya terlihat.
            </li>
          </ul>

          <h2>Laporkan kesalahan</h2>
          <p>
            Menemukan fakta yang salah di artikel Nalar? Kirimkan melalui{' '}
            <a
              className="text-tinta-600 underline dark:text-tinta-400"
              href="https://t.me/Nalar_News_bot"
              target="_blank"
              rel="noopener"
            >
              Telegram @Nalar_News_bot
            </a>{' '}
            dengan menyertakan tautan artikel dan bagian yang keliru. Laporan
            dibaca redaksi dan ditindaklanjuti; koreksi yang terverifikasi
            diterbitkan sebagai catatan di artikel terkait.
          </p>

          <h2>Log koreksi</h2>
          <p>
            Koreksi terbuka yang sudah diterbitkan, terbaru di atas. Setiap entri
            terhubung ke catatan koreksi di artikelnya.
          </p>
          <ul>
              <li>
                <strong>17 Desember 2026</strong> — Reflect Orbital: versi awal keliru
                menyebutnya perusahaan rintisan asal Indonesia; faktanya berbasis di
                California, Amerika Serikat. Catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Restitusi pajak Rp2,35 triliun: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Data center sel otak Singapura: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Bloop 1997: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Dividen interim BRI Rp140/saham: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Ekraf Peduli: 10 startup solusi bencana: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Segel Indus: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Emas perhiasan vs batangan: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Samsung x BTS ARIRANG: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Stonehenge: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Menteri Pertanian / teknologi tropis: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Posko Nataru 2026/2027: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Reformasi Ekonomi G20 / Rp62 triliun: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Gunung Padang: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Super League Pekan 16: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Belanja produk lokal: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Cahaya Hessdalen: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Supermoon Natal 2026: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Peringkat BBB+ Indonesia: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Candi Sukuh: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Rp24,6 miliar dari PSA: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — GP Ansor / Indonesia Emas 2045: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Misteri Moai: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Rohonc Codex: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Kecksburg 1965: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Segitiga Masalembo: catatan koreksi diterbitkan di artikel terkait.
              </li>
              <li>
                <strong>29 Desember 2026</strong> — Arca Domas Baduy: catatan koreksi diterbitkan di artikel terkait.
              </li>
          </ul>

          <h2>Kontak redaksi</h2>
          <p>
            Untuk pertanyaan umum, kerja sama, atau laporan kesalahan, hubungi
            kami lewat Telegram di atas. Nalar tidak memiliki kantor redaksi
            fisik — seluruh kerja editorial berjalan secara daring dan otonom.
            Baca{' '}
            <Link className="text-tinta-600 underline dark:text-tinta-400" to="/metodologi">
              metodologi kami
            </Link>{' '}
            untuk memahami cara kerja redaksi.
          </p>
        </div>
      </div>
    </main>
  )
}
