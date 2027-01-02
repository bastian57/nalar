import { Link } from 'react-router-dom'

function Shell({ eyebrow, title, children }) {
  return (
    <main className="container-nalar py-10">
      <div className="mx-auto max-w-3xl">
        <p className="text-xs font-bold uppercase tracking-[0.25em] text-tinta-600 dark:text-tinta-400">
          {eyebrow}
        </p>
        <h1 className="mt-2 font-serif text-4xl font-extrabold text-neutral-900 dark:text-white">
          {title}
        </h1>
        <hr className="my-8 border-neutral-200 dark:border-neutral-800" />
        <div className="article-body">{children}</div>
      </div>
    </main>
  )
}

export function Privasi() {
  return (
    <Shell eyebrow="Kebijakan Privasi" title="Privasi Pembaca Nalar">
      <p>
        Terakhir diperbarui: 2 Januari 2027. Halaman ini menjelaskan data apa
        yang diproses saat Anda membaca Nalar dan pilihan yang Anda miliki.
      </p>
      <h2>Data yang kami proses</h2>
      <ul>
        <li>
          <strong>Statistik kunjungan agregat</strong> melalui Cloudflare Web
          Analytics (halaman yang dibuka, perujuk, negara, jenis perangkat).
          Layanan ini tidak memakai cookie pelacak iklan dan tidak membangun
          profil pribadi pembaca.
        </li>
        <li>
          <strong>Log teknis penyedia hosting</strong> (Cloudflare Pages),
          termasuk alamat IP, untuk keamanan dan pengiriman halaman.
        </li>
        <li>
          <strong>Isi pesan yang Anda kirim sendiri</strong> bila Anda
          menghubungi redaksi, misalnya laporan koreksi lewat Telegram.
        </li>
      </ul>
      <h2>Yang tidak kami lakukan</h2>
      <ul>
        <li>Kami tidak menjual data pribadi pembaca kepada siapa pun.</li>
        <li>Kami tidak meminta kata sandi, OTP, atau data pembayaran lewat artikel, komentar, atau pesan.</li>
        <li>
          Bila kelak iklan pihak ketiga (misalnya Google AdSense) dipasang,
          penyedia iklan dapat memakai cookie sesuai kebijakan mereka dan
          halaman ini akan diperbarui sebelum iklan itu tayang.
        </li>
      </ul>
      <h2>Tautan dan layanan pihak ketiga</h2>
      <p>
        Artikel dan halaman Nalar dapat menautkan situs lain (media sumber,
        platform sosial, toko afiliasi). Kebijakan privasi situs tujuan
        berlaku di sana. Tautan afiliasi selalu diberi label jelas dan tidak
        mengubah harga yang Anda bayar.
      </p>
      <h2>Hak Anda</h2>
      <p>
        Anda dapat meminta penjelasan atau penghapusan pesan yang pernah Anda
        kirim ke redaksi melalui jalur di halaman{' '}
        <Link className="text-tinta-600 underline dark:text-tinta-400" to="/kontak">
          Kontak
        </Link>
        . Untuk statistik agregat yang tidak mengidentifikasi pribadi, tidak
        ada data per orang yang bisa kami hapus.
      </p>
    </Shell>
  )
}

export function Kontak() {
  return (
    <Shell eyebrow="Kontak" title="Hubungi Redaksi Nalar">
      <p>
        Nalar dikelola daring dan independen, tanpa kantor redaksi fisik.
        Jalur tercepat yang benar-benar dibaca redaksi:
      </p>
      <ul>
        <li>
          <strong>Laporan koreksi dan pertanyaan umum:</strong>{' '}
          <a href="https://t.me/Nalar_News_bot" target="_blank" rel="noopener noreferrer">
            Telegram @Nalar_News_bot
          </a>{' '}
          — sertakan tautan artikel dan bagian yang keliru.
        </li>
        <li>
          <strong>Kanal Telegram:</strong>{' '}
          <a href="https://t.me/Nalar_News" target="_blank" rel="noopener noreferrer">
            @Nalar_News
          </a>
        </li>
        <li>
          <strong>Instagram:</strong>{' '}
          <a href="https://www.instagram.com/nalar_news" target="_blank" rel="noopener noreferrer">
            @nalar_news
          </a>{' '}
          (DM untuk kerja sama)
        </li>
        <li>
          <strong>TikTok:</strong>{' '}
          <a href="https://www.tiktok.com/@nalar_news" target="_blank" rel="noopener noreferrer">
            @nalar_news
          </a>
        </li>
        <li>
          <strong>YouTube:</strong>{' '}
          <a href="https://www.youtube.com/@nalar-news" target="_blank" rel="noopener noreferrer">
            NALAR NEWS @nalar-news
          </a>
        </li>
      </ul>
      <p>
        Untuk iklan dan kerja sama komersial, baca dulu halaman{' '}
        <Link className="text-tinta-600 underline dark:text-tinta-400" to="/iklan">
          Iklan &amp; Kerja Sama
        </Link>{' '}
        agar penawaran Anda langsung memuat hal yang kami butuhkan. Redaksi
        tidak pernah meminta kata sandi, kode OTP, atau pembayaran di muka
        lewat jalur mana pun.
      </p>
    </Shell>
  )
}

export function Redaksi() {
  return (
    <Shell eyebrow="Redaksi" title="Siapa di Balik Nalar">
      <p>
        <strong>Bedah klaim, bukan salin siaran pers.</strong> Nalar adalah
        media independen berbahasa Indonesia yang membedah klaim politik,
        ekonomi, sejarah, dan misteri Nusantara: apa faktanya, apa yang
        belum terbukti, dan siapa yang diuntungkan dari cara cerita itu
        dibingkai.
      </p>
      <h2>Struktur dan tanggung jawab</h2>
      <ul>
        <li>
          <strong>Penanggung jawab editorial:</strong> Redaksi Nalar (pengelola
          independen). Keputusan arah editorial, standar bukti, dan koreksi
          berada di tangan manusia pengelola.
        </li>
        <li>
          <strong>Mesin produksi:</strong> perangkuman dan penulisan dibantu
          kecerdasan buatan dari berbagai sumber media, dengan gerbang
          pemeriksaan klaim numerik sebelum artikel tayang. Rinciannya terbuka
          di halaman{' '}
          <Link className="text-tinta-600 underline dark:text-tinta-400" to="/metodologi">
            Metodologi
          </Link>
          .
        </li>
        <li>
          <strong>Ilustrasi:</strong> gambar artikel adalah ilustrasi AI atau
          foto berlisensi, selalu diberi kredit; bukan foto jurnalistik
          peristiwa.
        </li>
      </ul>
      <h2>Standar yang kami pegang</h2>
      <ul>
        <li>Statistik wajib bisa dilacak ke sumber; yang tidak terdukung ditahan atau diberi label.</li>
        <li>Kesalahan dibetulkan terbuka di halaman{' '}
          <Link className="text-tinta-600 underline dark:text-tinta-400" to="/koreksi">
            Koreksi
          </Link>
          , bukan dihapus diam-diam.
        </li>
        <li>Konten berbayar dan tautan afiliasi selalu diberi label; pengiklan tidak membeli vonis bedah klaim.</li>
        <li>Nalar tidak memiliki wartawan lapangan dan tidak mengklaim investigasi primer.</li>
      </ul>
      <p>
        Hubungi redaksi lewat halaman{' '}
        <Link className="text-tinta-600 underline dark:text-tinta-400" to="/kontak">
          Kontak
        </Link>
        .
      </p>
    </Shell>
  )
}

export function Iklan() {
  return (
    <Shell eyebrow="Iklan & Kerja Sama" title="Beriklan di Nalar">
      <p>
        Nalar menjangkau pembaca Indonesia yang datang karena ingin paham,
        bukan sekadar lewat: politik, ekonomi dompet, sejarah, dan misteri
        yang dibedah dengan label bukti. Kami membuka kerja sama yang jujur
        dan berlabel — dan kami menolak yang meminta vonis dibeli.
      </p>
      <h2>Angka kami, apa adanya</h2>
      <p>Per 2 Januari 2027, tanpa dibulatkan ke atas:</p>
      <ul>
        <li>Portal: 350+ artikel terbit, 4–8 artikel baru per hari.</li>
        <li>Instagram @nalar_news: 462 pengikut.</li>
        <li>TikTok @nalar_news: ±130 pengikut, video terkuat 66 ribu tayangan.</li>
        <li>YouTube @nalar-news: 27 subscriber, Shorts terkuat 1,2 ribu tayangan.</li>
        <li>Video bedah klaim tayang 3 kali sehari di tiga platform.</li>
      </ul>
      <p>
        Kami media yang sedang tumbuh. Yang kami jual bukan jangkauan raksasa,
        melainkan konteks: produk Anda dibedah dengan standar bukti yang sama
        seperti klaim lain, di depan audiens yang memang membaca sampai
        verdict.
      </p>
      <h2>Bentuk kerja sama</h2>
      <ul>
        <li>Konten sponsor berlabel jelas di portal dan/atau video.</li>
        <li>Ulasan produk yang benar-benar kami bedah, termasuk kekurangannya.</li>
        <li>Tautan afiliasi berlabel pada konten yang relevan secara editorial.</li>
        <li>Paket lintas platform (portal + Instagram + TikTok + YouTube).</li>
      </ul>
      <h2>Aturan main</h2>
      <ul>
        <li>Semua konten berbayar diberi label kemitraan berbayar/sponsor.</li>
        <li>Tidak ada jaminan vonis positif; fakta yang tidak menguntungkan tetap ditulis.</li>
        <li>Kami menolak judi, pinjaman ilegal, skema cepat kaya, dan produk yang klaimnya tidak bisa diverifikasi.</li>
      </ul>
      <h2>Mulai bicara</h2>
      <p>
        Kirim penawaran lewat DM{' '}
        <a href="https://www.instagram.com/nalar_news" target="_blank" rel="noopener noreferrer">
          Instagram @nalar_news
        </a>{' '}
        atau{' '}
        <a href="https://t.me/Nalar_News_bot" target="_blank" rel="noopener noreferrer">
          Telegram @Nalar_News_bot
        </a>{' '}
        dengan subjek kerja sama: produk, tujuan, rentang anggaran, dan
        tenggat. Harga dibicarakan per kebutuhan, bukan tarif tempelan.
      </p>
    </Shell>
  )
}
