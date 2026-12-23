<p align="center">
  <img src="docs/banner.png" alt="BundaCare Arunika" width="100%">
</p>

<h1 align="center">BundaCare Arunika</h1>

<p align="center">
  <strong>Pencatat siklus haid dan pendamping kehamilan berbahasa Indonesia.</strong><br>
  Ringan, elegan, dan sepenuhnya privat: semua data tersimpan lokal di perangkat.
</p>

<p align="center">
  <img alt="Platform" src="https://img.shields.io/badge/platform-Android%207.0%2B-3F7260">
  <img alt="Versi" src="https://img.shields.io/badge/versi-1.9.7-C24E66">
  <img alt="Ukuran APK" src="https://img.shields.io/badge/APK-%C2%B1%20190%20KB-E8930C">
  <img alt="Privasi" src="https://img.shields.io/badge/data-100%25%20lokal-5E9B7E">
  <img alt="Izin internet" src="https://img.shields.io/badge/izin%20internet-tidak%20ada-8A6D5A">
  <img alt="Lisensi" src="https://img.shields.io/badge/lisensi-MIT-5E9B7E">
</p>

---

## Tentang

**BundaCare Arunika** adalah aplikasi Android dari **Arunika Group** yang menggabungkan dua kebutuhan dalam satu aplikasi ringan: pencatat siklus haid dan pendamping kehamilan. Kedua mode terpisah total dan diganti secara manual, sehingga tampilan selalu fokus pada kebutuhan saat ini.

Berbeda dengan aplikasi pelacak siklus populer yang berbasis akun dan cloud, BundaCare Arunika **tidak meminta akun, tidak memasang SDK analitik atau iklan, dan bahkan tidak meminta izin internet**. Seluruh catatan kesehatan tersimpan hanya di perangkat pengguna.

## Cuplikan layar

| Beranda Kehamilan | Gerakan Bayi | Kontraksi | Mode Haid |
| :---: | :---: | :---: | :---: |
| <img src="docs/screenshots/01-beranda-kehamilan.png" width="200"> | <img src="docs/screenshots/02-gerakan-bayi.png" width="200"> | <img src="docs/screenshots/03-kontraksi.png" width="200"> | <img src="docs/screenshots/04-mode-haid.png" width="200"> |

> Cuplikan diambil langsung dari aplikasi dengan data contoh.

## Fitur

### Mode Kehamilan

- **Kalkulator kehamilan** dari HPHT: usia kehamilan (minggu + hari), trimester, perkiraan hari lahir (HPL), hitung mundur, dan progres 40 minggu.
- **Perkembangan janin mingguan** untuk minggu 4 sampai 40.
- **Penghitung gerakan bayi** metode Cardiff (hitung sampai 10), dengan statistik sesi dan penekanan khusus trimester 3 (minggu 28+).
- **Pencatat kontraksi** real-time: durasi, jarak antar kontraksi, riwayat, dan analisis pola 5-1-1.
- **Agenda kontrol dan USG** lengkap dengan pengingat di hari H.
- **Checklist tas bersalin** agar tidak ada yang tertinggal.
- **Jurnal kesehatan**: berat badan, tekanan darah, catatan, dan grafik tren.
- **Laporan untuk dokter/bidan** yang bisa dibagikan sebagai teks.

### Mode Haid

- **Kalender siklus** dengan penanda haid, masa subur, dan ovulasi.
- **Prediksi adaptif** dari riwayat siklus asli yang dicatat, bukan angka tetap.
- **Pencatatan harian lengkap**: aliran, 12 suasana hati, dan 33 gejala terkategori.
- **Pencatatan kesuburan (TTC)**: suhu basal (BBT), hasil tes LH, dan lendir serviks, lengkap dengan grafik BBT dan pola tubuh tersering.
- **Skor perimenopause** 30 hari beserta linimasa edukasi singkat.
- **Kartu pil KB harian** dengan hitungan streak dan pengingat.
- **Wawasan siklus**: prediksi tiga siklus berikutnya dan variabilitas siklus.

### Pengalaman pengguna

- **Widget layar utama** dua ukuran (2x2 lingkaran transparan dan 4x2 pil lebar) untuk mencatat gerakan bayi dan kontraksi tanpa membuka aplikasi. Ketukan widget tersinkron dua arah dengan aplikasi.
- **Notifikasi asli Android**: pengingat vitamin, gerakan bayi trimester 3, agenda kontrol, dan pil KB. Tetap terjadwal setelah perangkat restart.
- **Splashscreen native** dengan identitas Arunika Group.
- **Tema terang, gelap, dan mengikuti sistem**, responsif untuk HP (navigasi bawah) dan tablet (rel navigasi samping).
- **Kunci PIN** 4-6 digit untuk membuka aplikasi.
- **Cadangan JSON**: ekspor lewat share sheet Android dan impor lewat pemilih dokumen.
- **Getar halus** pada aksi penting, animasi ringan, dan ukuran APK hanya sekitar 190 KB sehingga nyaman di HP kelas entry-level.

## Privasi

Privasi adalah fitur utama, bukan tambahan:

- Data tersimpan **lokal di perangkat** (local storage aplikasi).
- **Tanpa akun**, tanpa server, tanpa sinkronisasi cloud.
- **Tanpa SDK analitik, tanpa SDK iklan**, tanpa pelacak pihak ketiga.
- Aplikasi **tidak meminta izin `INTERNET`**. Tautan eksternal (misalnya Saweria) dibuka di browser perangkat.
- Izin yang diminta hanya tiga: notifikasi, jalan setelah restart (untuk menjadwalkan ulang pengingat), dan getar.
- Cadangan data sepenuhnya di tangan pengguna lewat ekspor/impor JSON.

## Teknologi

| Lapisan | Teknologi |
| --- | --- |
| Antarmuka | HTML, CSS, JavaScript (satu berkas, font ter-embed, offline penuh) |
| Shell Android | Java native (Activity + WebView), splashscreen canvas native |
| Widget & notifikasi | AppWidgetProvider, AlarmManager, BroadcastReceiver |
| Build | Pipeline manual `aapt2` → `javac` → `d8` → `zipalign` → `apksigner`, tanpa Gradle |
| Ikon | Adaptive icon (foreground 432px + background), aman di mask lingkaran/squircle/rounded |

Struktur repositori:

```text
bundacare-arunika/
├── app/src/main/
│   ├── AndroidManifest.xml
│   ├── assets/index.html        # antarmuka aplikasi (hasil build)
│   ├── java/.../bundacare/      # shell native, splash, widget, pengingat
│   └── res/                     # ikon, layout widget, tema
├── fragments/                   # potongan HTML/JS/CSS penyusun antarmuka
├── src-html/original-v2.html    # mockup sumber desain
├── tools/                       # pembangun HTML dan ikon
├── docs/                        # banner, ikon, cuplikan layar
└── build.sh                     # pipeline build APK
```

## Membangun dari sumber

Prasyarat: JDK 17 dan Android SDK (platform android-35, build-tools 35.0.0).

```bash
export BUNDACARE_KEYSTORE=/path/ke/keystore-anda.keystore
export BUNDACARE_KEYSTORE_PASSWORD='kata-sandi-keystore-anda'
./build.sh
```

Hasilnya adalah `BundaCare-Arunika-v1.9.7.apk` di folder proyek. Keystore penandatanganan tidak disertakan di repositori ini; buat keystore Anda sendiri untuk build rilis.

## Catatan medis

BundaCare Arunika adalah alat bantu pencatatan dan perkiraan, **bukan pengganti saran medis**. Untuk keluhan, tanda bahaya kehamilan, atau keputusan persalinan, selalu hubungi dokter, bidan, atau fasilitas kesehatan terdekat.

## Dukungan

Aplikasi ini gratis dipakai. Jika membantu, dukungan sukarela untuk pengembangan aplikasi Arunika Group berikutnya bisa lewat [Saweria](https://saweria.co/jelipopo). Terima kasih banyak ya, Bunda.

## Lisensi

Proyek ini dilisensikan di bawah [Lisensi MIT](LICENSE). © 2026 Arunika Group.

Artinya kode boleh dipakai, diubah, dan didistribusikan, termasuk untuk keperluan komersial, selama pemberitahuan hak cipta dan teks lisensi MIT tetap dicantumkan. Nama dan logo Arunika Group tidak termasuk dalam lisensi ini.
