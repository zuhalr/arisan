# Arisan 2026

Aplikasi arisan (pencatatan iuran, kas, peserta) dengan pengocok undian.

- **Alamat:** https://zuhalr.github.io/arisan/
- **Data & login:** Firebase proyek `arisan-2026` (Firestore lokasi asia-southeast2 Jakarta, paket gratis Spark). Login email/password dengan verifikasi email.
- **Akses:** hanya pemilik (`ownerEmails()` di `firestore.rules`) dan email yang didaftarkan di menu **Atur → Pengurus**.
- **Kocokan tanpa login (sejak 8 Des 2026):** siapa pun yang membuka link langsung melihat tab Kocokan, boleh menekan Kocok dan mengesahkan **satu pemenang berikutnya di bulan berjalan** (dicatat jamnya, "tanpa login"). Membatalkan hasil, mengubah jumlah pemenang, menentukan tuan rumah, serta tab Iuran, Kas, Peserta, Atur tetap harus login pengurus. Untuk menutup lagi, lihat komentar di `firestore.rules`.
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
- `arisan/peserta` — `list[]` {id, nama, aktif, mulai, keluar?}
- `bulan/YYYY-MM` — hanya pengurus: `bayar{id:{c,t,n?}}`, `keluar[]` {k, j}, `catatan`
- `kocokan/YYYY-MM` — boleh dibaca siapa saja: `menang[]` (urut Arisan 1…n; [0] = tuan rumah), `jumlah?`, `tempat?`, `sah{id:{t,oleh}}` (kapan & siapa mengesahkan), `batal{id:{t,oleh}}`
- `publik/info` — salinan untuk kocokan tanpa login (ditulis otomatis oleh aplikasi pengurus): nama, perBulan, tuanRumah, modeTR, mulai, `peserta[]` {id, nama, aktif}, `ids[]` (aktif), `sudah[]` (sudah dapat)
- `pengurus/{email}` — {peran: pengurus|admin}

Cadangan: menu Atur → Unduh cadangan (.json), rutin tiap bulan.
