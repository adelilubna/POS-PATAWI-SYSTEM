# Tahap 2: database testing terisolasi

Instance khusus memakai MySQL Community 8.0.30 dari Laragon, hanya berbagi executable. Tidak membaca `my.ini`, `.env`, atau database operasional. Semua proses server memakai `--no-defaults`, bind `127.0.0.1`, port **3308**, MySQL X nonaktif, tanpa service Windows atau auto-start.

- Schema: `patawi_cypress`.
- Direktori privat: `%LOCALAPPDATA%\PatawiCypress\mysql-3308`.
- Data directory: subfolder `data`, terpisah dari `C:\laragon\data\mysql-8`.
- Akun database: `patawi_cypress_runner@127.0.0.1`.
- Privilege schema saja: SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, INDEX, REFERENCES. Tidak ada privilege global administratif, DROP, atau GRANT OPTION.
- Kredensial acak disimpan di `credentials.clixml` menggunakan Windows DPAPI CurrentUser; ACL direktori hanya pengguna Windows saat ini dan SYSTEM. File ini berada di luar repository. Password tidak dicetak dan tidak menjadi fixture/laporan.

## Environment dan runner

Konfigurasi hanya menerima `PATAWI_CYPRESS_DATABASE_URL`, `PATAWI_CYPRESS_SESSION_SECRET`, `PATAWI_CYPRESS_OWNER_PASSWORD`, dan `PATAWI_CYPRESS_CASHIER_PASSWORD`. Nilai kosong ditolak. Jika variabel tidak disediakan, runner membacanya dari vault privat; tidak ada fallback ke `DATABASE_URL` aplikasi. Override dengan target lain ditolak sebelum koneksi.

`PATAWI_CYPRESS_ALLOW_RESET` **tidak** disimpan dalam vault dan tidak memiliki nilai default aktif. Operasi mutasi wajib menerima string persis `true` dari proses pemanggil. Status read-only dapat berjalan tanpa flag.

Helper `nextEnvironment(lease)` menimpa `DATABASE_URL` dan `SESSION_SECRET` proses Next.js hanya dengan konfigurasi Cypress setelah pemeriksaan lease mutasi eksklusif. Tahap 2 menyediakan helper ini tetapi **belum menjalankan server Next.js atau mengaktifkan suite aplikasi**. Integrasi lifecycle runner aplikasi menunggu Tahap 3. Jangan menjalankan `npm run dev`, `db:deploy`, atau `db:seed` operasional untuk lingkungan ini.

Prisma menggunakan `scripts/cypress/database/prisma.config.cjs` tersendiri, schema/migrasi existing, dan `PATAWI_CYPRESS_DATABASE_URL`. Tidak membaca konfigurasi environment operasional. Tidak ada package tambahan.

## Guard dan bootstrap

Sebelum migrasi, seed, reset, atau cleanup, guard memeriksa host literal, port, schema, username, `SELECT DATABASE()`, `CURRENT_USER()`, server UUID, data directory, marker, flag reset, lock file eksklusif, dan kepemilikan MySQL `GET_LOCK`. Target harus persis `127.0.0.1:3308/patawi_cypress`. URL query/fragment ditolak. RSA public-key retrieval untuk autentikasi MySQL 8 hanya digunakan pada target loopback yang dipatok ini.

Pada bootstrap pertama, `Setting` belum tersedia. Karena itu migrasi pertama memerlukan schema **kosong** dan marker bootstrap dalam `identity.json` privat, UUID dari `auto.cnf` instance baru, serta pemeriksaan akun/instance/flag/kedua lock. Setelah tujuh migrasi berhasil, marker dibuat pada `Setting` dengan key `__cypress_database_marker`, lalu identitas berubah menjadi `ready`. Key ini tidak dibaca sebagai konfigurasi POS. Operasi berikutnya wajib cocok dengan marker database. Bootstrap yang terputus hanya dapat dilanjutkan otomatis melalui `migrate` jika schema masih benar-benar kosong; schema parsial ditolak tanpa penghapusan.

Lock ditahan selama keseluruhan operasi. Task factory `cypress/tasks/database.cjs` menerima lease milik runner, hanya menyediakan reset/status/cleanup, dan menolak argumen browser. Task database **belum diregistrasikan** pada foundation suite. Pada Tahap 3, runner wajib menahan lease selama hidup server Next.js dan Cypress, lalu menghentikan server sebelum melepas lock.

Lock sisa akibat crash tidak dihapus otomatis. Pastikan PID pada `runner.lock` sudah tidak hidup dan instance 3308 tidak sedang dipakai sebelum pemulihan manual. Jangan mengganti marker, UUID, atau menyalin kredensial dari lingkungan lain.

## Fixture baseline

| Akun aplikasi | Role | Aktif |
| --- | --- | --- |
| `cy_owner` | OWNER | Ya |
| `cy_cashier_a` | KASIR | Ya |
| `cy_cashier_b` | KASIR | Ya |
| `cy_cashier_inactive` | KASIR | Tidak |

Hash dibuat dengan `lib/auth/password.js` melalui Node `--conditions=react-server`, bcrypt cost 12, dan diverifikasi menggunakan helper aplikasi. Password Owner dan Kasir berasal dari vault/variabel khusus; tidak ada password contoh yang dipakai aplikasi.

Baseline berisi dua kategori (utama dan kosong), empat produk (kopi `CY-COFFEE`, teh, stok nol, nonaktif), empat inventory dengan reserved quantity 0 dan movement awal, enam customer, dua meja aktif AVAILABLE, pajak/service charge nonaktif, serta pengaturan toko berlabel Cypress. Kopi: harga 18000, modal 8000, stok 10; teh stok 5; produk nol stok 0; produk nonaktif stok 3. Tidak ada transaksi atau saved bill awal.

Cleanup memakai allowlist model tetap dalam urutan foreign key, melalui satu transaksi Prisma Serializable. Marker `Setting` dan `_prisma_migrations` dipertahankan. Reset melakukan cleanup dan seed dalam transaksi yang sama. Seed sendiri menolak database yang belum kosong. Tidak ada SQL browser, penghapusan schema, penonaktifan foreign key, atau `migrate reset`.

## Perintah PowerShell

```powershell
# Read-only: tidak memerlukan flag reset.
npm run cypress:db:status
npm run cypress:db:test-guards

# Flag hanya untuk sesi terminal yang secara eksplisit melakukan operasi testing.
$env:PATAWI_CYPRESS_ALLOW_RESET = 'true'
npm run cypress:db:verify
npm run cypress:db:validate-lifecycle
npm run cypress:db:reset
Remove-Item Env:PATAWI_CYPRESS_ALLOW_RESET
```

`verify` menguji penolakan target/3306/schema/flag/akun/marker/UUID serta dua lock, dan membandingkan snapshot sebelum/sesudah tanpa mutasi data aplikasi. Kasus target salah ditolak sebelum koneksi; kasus marker/UUID memakai pembacaan instance 3308 saja, tanpa merusak marker nyata.

`validate-lifecycle` membuat graph data bukti yang berelasi (transaction, item, payment, saved bill, inventory movement, discount, image, claim), menguji cleanup/seed/reset berulang, dan memulihkan baseline. Ini pengujian infrastruktur database langsung, bukan skenario UI/API aplikasi. Jalankan hanya saat database testing boleh dikembalikan ke baseline.

Perintah lain: `cypress:db:seed` (kosong saja), `cleanup` (meninggalkan marker/migrasi saja), `migrate` (generate + deploy existing), `stop` (SHUTDOWN instance terverifikasi), `start` (instance existing setelah reboot). Semua selain status/test-guards memerlukan flag. Gunakan nama script lengkap, misalnya `npm run cypress:db:stop`. `cypress:db:provision` hanya untuk instalasi pertama dan menolak direktori/port yang sudah digunakan; tidak melakukan reprovision otomatis.

Laporan JSON tersanitasi: `artifacts/cypress/stage2-database/`. Log server privat: `mysql-error.log`, `server-console.log`, `initialize.log` di direktori instance. Jangan membagikan vault atau file database. Tidak ada 100 skenario Cypress yang dijalankan pada Tahap 2.

## Batas dan pemulihan

Instance bersifat lokal, tidak menjadi service Windows; jalankan `start` sesudah reboot. Instalasi ini terikat lokasi executable MySQL Laragon yang ditemukan, pengguna Windows, dan DPAPI mesin ini. Provisioning gagal tidak menghapus data directory otomatis. Jika MySQL/Prisma gagal, operasi berhenti tanpa fallback dan tanpa upaya perbaikan dependency. Server utama port 3306 tidak dihentikan atau dihubungi.

## Hasil verifikasi implementasi (15 Desember 2026)

- MySQL 8.0.30 instance khusus berhasil dibuat, dihentikan, dan dijalankan kembali pada loopback 3308. Instance utama 3306 tetap menggunakan PID 3748 dan waktu pembuatan yang sama selama pekerjaan; tidak ada koneksi ke instance utama.
- Prisma Client berhasil diregenerasi dan tujuh migrasi existing selesai. Marker Setting terverifikasi. Akun database hanya memiliki privilege schema testing; ACL direktori privat hanya pengguna saat ini dan SYSTEM.
- Guard unit: **24/24 PASS**; unit testing existing: **24/24 PASS**. ESLint file baru dan `git diff --check`: PASS.
- Verifikasi live membuktikan penolakan target/port/schema/flag/akun/marker/UUID, dua lock, password tersimpan melalui helper aplikasi, nilai fixture, adapter Prisma URL seperti aplikasi, dan isolasi environment Next.js. Tidak ada callback mutasi yang dijalankan pada tes penolakan.
- Cleanup menghapus seluruh graph foreign key bukti tanpa menghapus marker/migrasi. Seed mengembalikan baseline. Reset memulihkan stok yang diubah beserta relasinya, dan hasil reset berulang konsisten. Kondisi akhir baseline tersedia, instance 3308 berjalan.
- Fondasi Cypress existing (binary/config/reporter/manifest) tetap PASS. Manifest tetap 100 rencana, 44 FE dan 56 BE; implementasi dan eksekusi skenario aplikasi tetap 0. Task DB belum diregistrasikan pada foundation.
- Perbandingan SHA-256 terhadap 192 file awal: hanya `package.json` berubah untuk menambahkan 11 npm scripts. Semua script sebelumnya, dependency, package lock, fitur, Playwright, unit tests, dan file Tahap 1 lainnya dipertahankan.
- Kendala yang sudah diselesaikan: autentikasi RSA MySQL 8 membutuhkan opsi connector loopback; executable Prisma harus diambil dari path bin karena root library export tidak tersedia. Tidak ada pembaruan package atau perbaikan vulnerability otomatis.

Bukti tersanitasi tersedia di `artifacts/cypress/stage2-database/verify.json`, `validate-lifecycle.json`, `migrate.json`, `start.json`, `stop.json`, dan `summary.json`. Durasi verifikasi live terakhir sekitar 30 detik; verifikasi cleanup/seed/reset sekitar 12 detik. Durasi ini bukan durasi 100 test case aplikasi.

### File Tahap 2

Dibuat (13 file):

- `cypress/DATABASE.md`
- `cypress/tasks/database.cjs`
- `scripts/cypress/database.mjs`
- `scripts/cypress/database/local.cjs`
- `scripts/cypress/database/vault.ps1`
- `scripts/cypress/database/guard.cjs`
- `scripts/cypress/database/guard.test.cjs`
- `scripts/cypress/database/prisma.config.cjs`
- `scripts/cypress/database/hash-passwords.mjs`
- `scripts/cypress/database/fixtures.cjs`
- `scripts/cypress/database/instance.cjs`
- `scripts/cypress/database/operations.cjs`
- `scripts/cypress/database/verify.cjs`

Diubah: `package.json` (npm scripts database saja). Prisma generate juga memperbarui generated client pada `node_modules`, bukan source aplikasi. Di luar repository, provisioning membuat direktori instance privat beserta data MySQL, identity, lock sementara, log, dan vault terenkripsi.

Tahap 2 selesai. Integrasi runner aplikasi dan implementasi 100 skenario menunggu persetujuan Tahap 3.
