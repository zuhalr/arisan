# Arisan 2026

Aplikasi arisan (pencatatan iuran, kas, peserta) dengan pengocok undian.

- **Alamat:** https://zuhalr.github.io/arisan/
- **Data & login:** Firebase proyek `arisan-2026` (Firestore lokasi asia-southeast2 Jakarta, paket gratis Spark). Login email/password dengan verifikasi email.
- **Akses:** hanya pemilik (`ownerEmails()` di `firestore.rules`) dan email yang didaftarkan di menu **Atur → Pengurus**.
- Data arisan **tidak** disimpan di repo ini.

## Aturan arisan di aplikasi
- Nama pertama yang keluar saat kocokan menjadi tuan rumah bulan berikutnya dan tercatat sebagai Arisan 1 bulan itu (bisa dimatikan di Atur).
- Jumlah pemenang per bulan bisa diubah kapan saja lewat tombol − / + di tab Kocokan.

## Mengubah aplikasi
```
npm install
node build.mjs   # hasil ke docs/app.js
```
Lalu commit & push ke `main`; GitHub Pages menyajikan folder `docs/`.

Aturan keamanan: edit `firestore.rules`, salin ke Firebase console → Firestore → Rules → Publish.

## Struktur data (Firestore)
- `arisan/pengaturan` — nama, iuran, hadiah, perBulan, konsumsi, mulai, tuanRumah
- `arisan/peserta` — `list[]` {id, nama, aktif, mulai, keluar?}
- `bulan/YYYY-MM` — `bayar{id:{c,t,n?}}`, `menang[]` (urut Arisan 1…n; [0] = tuan rumah), `jumlah?`, `keluar[]` {k, j}, `tempat`, `catatan`
- `pengurus/{email}` — {peran: pengurus|admin}

Cadangan: menu Atur → Unduh cadangan (.json), rutin tiap bulan.
