# PATAWI POS di Postman

Collection ini memuat 57 request dari seluruh Route Handler aplikasi, beserta contoh body, validasi status respons, dan penyimpanan ID hasil pembuatan data. Auth memakai cookie `patawi_session`, bukan Bearer token.

## Impor dari repository lokal

1. Jalankan aplikasi (`npm run dev`).
2. Di Postman buka **Import**, lalu pilih atau drag file `PATAWI-POS.postman_collection.json` dan `PATAWI-Local.example.postman_environment.json` dari folder ini.
3. Pilih environment **PATAWI Local**. Isi `ownerPassword` dan `cashierPassword` pada nilai lokal/private environment. `baseUrl` default: `http://192.168.56.1:3000`; bisa diganti `http://localhost:3000`.
4. Jalankan **01 - Login dan Sesi > Login Owner**, lalu **Cek sesi aktif**. Cookie jar harus aktif.
5. Buka folder fitur yang ingin diuji. Untuk ganti akun, jalankan **13 - Login dan Akses Kasir > Login Kasir**. Login Owner kembali sebelum mengelola data Owner.

File personal `.env.PATAWI-Local.postman_environment.json`, jika dibuat di mesin ini, sudah berisi kredensial lokal dan diabaikan Git. File example yang masuk repository tidak berisi password login.

## Impor dari GitHub

Setelah collection tersedia pada branch remote:
**Import > Other Sources > GitHub**, hubungkan akun GitHub, pilih repository `adelilubna/POS-PATAWI-SYSTEM`, pilih branch yang berisi folder ini, lalu pilih collection dan environment example.

Untuk impor sekali dari clone Git lokal, cukup drag dua file JSON tadi. Jika versi Postman mendukung Native Git, **Connect local Git repo** dapat dipakai untuk menghubungkan folder repository.

Panduan resmi: https://learning.postman.com/docs/getting-started/importing-and-exporting/importing-data/

## Alur contoh

- Login Owner -> Daftar akun -> Tambah akun Kasir -> Edit -> Reset password -> Nonaktifkan/Aktifkan.
- Tambah kategori uji -> Tambah produk uji -> Detail/Edit produk -> Restock -> Simpan bill -> Detail/Edit/Batalkan bill -> Checkout tunai -> Detail transaksi -> Data struk -> Laporan.
- Produk, kategori, pelanggan, dan meja uji menyimpan ID otomatis pada environment. Request yang membutuhkan ID memberi pesan jika request pembuatnya belum dijalankan.
- Folder **12** menonaktifkan data uji dan memeriksa penolakan penghapusan kategori yang masih mempunyai produk.
- QRIS memerlukan key Midtrans Sandbox pada server dan penyelesaian melalui simulator Sandbox.

Jalankan request yang diperlukan per fitur. POST/PATCH/DELETE bekerja pada database yang sedang dipakai server, termasuk TiDB jika `.env.local` mengarah ke sana. Collection tidak mengganti DATABASE_URL atau menyinkronkan kedua database.

## Aturan CRUD

- **Akun:** hanya Owner aktif. Akun baru/reset password: 12 karakter atau lebih, huruf besar, huruf kecil, angka, simbol; maksimal 72 byte. Username/email unik; duplikat mengembalikan 409. Tidak ada DELETE akun; gunakan `active: false`.
- **Produk:** harga maksimal dua angka desimal; stok bilangan bulat 0..2147483647 dan tidak boleh di bawah stok yang dicadangkan QRIS. Produk yang mempunyai riwayat dinonaktifkan saat DELETE.
- **Kategori:** tidak dapat dihapus jika masih mempunyai produk (409). Kategori kosong dapat dihapus.
- **Pelanggan/meja:** tidak ada DELETE; gunakan PATCH `active: false`. Profil pelanggan hanya boleh diubah Owner. Walk-in Customer tidak dapat diubah.
- **Boolean:** kirim `true` atau `false`, bukan nilai bebas seperti `yes` atau angka.
- **Status umum:** 400 input tidak valid, 401 belum login/sesi berakhir, 403 akses ditolak, 404 data tidak ditemukan, 409 konflik data/relasi.
- **Origin:** Postman boleh tanpa header Origin. Jangan menambahkan Origin domain lain. Browser yang menulis data wajib berasal dari origin aplikasi.
- **Idempotensi:** request checkout memakai kunci yang disimpan pada `cashIdempotencyKey` atau `qrisIdempotencyKey`. Pengiriman ulang dengan kunci yang sama tidak membuat order baru; kosongkan kunci untuk order berikutnya.

## Pemeriksaan

`node scripts/verify-postman.mjs` memeriksa struktur JSON, script Postman, variabel, serta kesesuaian method/path dengan semua route API di repository. Tidak mengirim request atau mengubah database.
