# Arisan 2026

Aplikasi arisan (pencatatan iuran, kas, peserta) dengan pengocok undian.

- **Alamat:** https://zuhalr.github.io/arisan/
- **Data & login:** Firebase proyek `arisan-2026` (Firestore lokasi asia-southeast2 Jakarta, paket gratis Spark). Login email/password dengan verifikasi email.
- **Akses:** hanya pemilik (`ownerEmails()` di `firestore.rules`) dan email yang didaftarkan di menu **Atur → Pengurus**.
- **Kocokan tanpa login (sejak 8 Des 2026, terbuka seterusnya):** siapa pun yang membuka link langsung melihat tab Kocokan dan bisa mengatur kocokan bulan berjalan: Kocok & Sahkan, menentukan tuan rumah (bulan ini/bulan depan), membatalkan satu pemenang, mengubah jumlah pemenang. Semua tercatat jam dan "tanpa login". Tab Iuran, Kas, Peserta, Atur tetap harus login. Untuk menutup: `publikBuka()` di `firestore.rules` dan `PUBLIK_SAMPAI` di `src/app.js`.
- **Template Excel bulan depan:** tombol di tab Iuran dan Atur. Formatnya sama dengan Excel arisan: satu sheet bulan (mis. JAN) berisi NO., NAMA, CASH, TRANSFER, KEKURANGAN (jumlah bulan tunggakan s.d. bulan ini), kolom bulan berikutnya, lalu JUMLAH, TOTAL, ARISAN 1–4, KONSUMSI, SALDO, KAS, dan "Bulan … di rumah …". Dibuat dengan ExcelJS (dimuat dari jsDelivr dengan pengecekan integritas).
- **Bulan terkunci:** setiap bulan terkunci otomatis tanggal 10 bulan berikutnya pukul 00.00 WIB. Setelah itu hanya pemilik yang bisa mengubahnya. Pengaturan dan Pulihkan dari cadangan juga hanya pemilik.
- **Cadangan otomatis:** aplikasi pengurus menyimpan salinan lengkap sekali sehari ke `cadangan/YYYY-MM-DD` (tidak bisa diubah/dihapus dari aplikasi). Pemilik bisa mengunduhnya di Atur → Unduh cadangan tanggal ini.
- Data arisan **tidak** disimpan di repo ini.

## Aturan arisan di aplikasi
- Tuan rumah **ditentukan** pengurus (tombol "tentukan" di baris Arisan 1) dan tercatat sebagai Arisan 1 bulan itu. Mode lain (dikocok / tanpa tuan rumah) bisa dipilih di Atur.
- Jumlah pemenang per bulan bisa diubah kapan saja lewat tombol − / + di tab Kocokan.

## Mengubah aplikasi
```
npm install
node build.mjs   # hasil ke docs/app.js
```
Lalu commit & push ke `main`; GitHub Pages menyajikan folder `docs/`.

Aturan keamanan: edit `firestore.rules`, salin ke Firebase console → Firestore → Rules → Publish.

## Struktur data (Firestore)
- `arisan/pengaturan` — nama, iuran, hadiah, perBulan, konsumsi, mulai, tuanRumah, modeTR, kasPersen
- `arisan/peserta` — `p{id:{nama, aktif, mulai, keluar?}}` (per orang, sejak 8 Des 2026; `list[]` lama ditolak aturan). Id peserta baru acak (`p` + waktu + acak) supaya dua HP tidak bentrok.
- `bulan/YYYY-MM` — hanya pengurus: `bayar{id:{c,t,n?}}` (tombol + / − memakai increment di server), `pengeluaran{id:{k,j,u}}` (per baris; `keluar[]` lama ditolak aturan), `catatan`
- `kocokan/YYYY-MM` — boleh dibaca siapa saja: `menang[]` (urut Arisan 1…n; [0] = tuan rumah), `jumlah?`, `tempat?`, `sah{id:{t,oleh,ulang}}` (kapan, siapa mengesahkan, berapa kali dikocok ulang), `batal{id:{t,oleh}}`
- `publik/info` — salinan untuk kocokan tanpa login (ditulis otomatis oleh aplikasi pengurus): nama, perBulan, tuanRumah, modeTR, mulai, `peserta[]` {id, nama, aktif}, `ids[]` (aktif), `sudah[]` (sudah dapat)
- `pengurus/{email}` — {peran: pengurus|admin}
- `cadangan/YYYY-MM-DD` — {versi, dibuat, oleh, data (JSON cadangan)}; hanya pemilik yang bisa membaca

Cadangan: menu Atur → Unduh cadangan (.json), rutin tiap bulan.
