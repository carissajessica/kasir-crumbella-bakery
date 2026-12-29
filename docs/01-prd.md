# PRD — Aplikasi POS Kantin Bu Sari (MVP)

## 1. Ringkasan Produk
Aplikasi kasir (Point of Sale / POS) berbasis web untuk **Kantin Bu Sari** yang menjual **makanan & minuman**. Dirancang agar cepat dipakai di **semua perangkat** (HP, tablet, laptop/PC) dan aman digunakan oleh **lebih dari satu kasir secara bersamaan** saat jam ramai.

## 2. Pemisahan Informasi Pengguna vs Asumsi

### Informasi dari Pengguna (Tetap)
- **Toko & produk:** Kantin Bu Sari, menjual kategori **Makanan** dan **Minuman**.
- **Perangkat & operasional:** Responsif untuk semua device; mendukung **multi-kasir bersamaan**.
- **Peran:** **Admin** dan **Kasir**. Admin boleh ikut melakukan transaksi penjualan dan melihat semua transaksi hari itu.
- **Data produk:** Nama, kategori (`Makanan` / `Minuman`), harga jual (rupiah bulat), stok (bilangan bulat), satuan (`pcs` atau `porsi`), dan status (`tersedia/aktif` atau `nonaktif`).
- **Pengelolaan produk & stok:** Produk **dinonaktifkan, bukan dihapus**. Admin bisa mengedit stok secara langsung kapan pun.
- **Aturan transaksi & uang:** Uang disimpan sebagai **rupiah bulat** (tanpa desimal). Setiap transaksi menyimpan **salinan nama & harga produk** saat terjual.
- **Stack:** React + Vite (JavaScript), Supabase (Auth & Database), GitHub, Vercel.
- **Gaya desain:** Stripe Ledgerline UI Kit / 2 warna utama.

### Asumsi (Default Sederhana — Dapat Diubah Sebelum Coding)
1. **Akses riwayat & laporan Kasir:** Kasir hanya melihat riwayat transaksi hari ini miliknya sendiri; **Laporan Hari Ini** (omzet total & ringkasan toko) khusus untuk **Admin**.
2. **Waktu pengurangan stok:** Stok baru berkurang saat tombol **Bayar & Simpan** berhasil diproses di database (bukan saat masuk keranjang).
3. **Status transaksi tersimpan:** Bersifat **final** di MVP (tidak ada edit/hapus/void transaksi).
4. **Batas "hari ini":** Mengikuti zona waktu lokal toko `Asia/Jakarta` (WIB), pukul `00:00–23:59`.
5. **Akun login:** Akun Admin dan Kasir disiapkan lebih dulu melalui Supabase Auth (tanpa pendaftaran publik).

## 3. Pengguna & Hak Akses
| Fitur / Akses | Admin | Kasir |
|---|---|---|
| Login & Logout | Ya | Ya |
| Transaksi penjualan (keranjang, bayar tunai, simpan) | Ya | Ya |
| Tambah/ubah produk, edit stok kapan pun, nonaktifkan/aktifkan | Ya | Tidak |
| Lihat riwayat transaksi hari ini | Semua kasir | Milik sendiri *(Asumsi)* |
| Lihat Laporan Hari Ini (omzet, total transaksi, ringkasan jual) | Ya | Tidak *(Asumsi)* |

## 4. Ruang Lingkup Fitur MVP
1. **Autentikasi & Peran:** Login dengan email & kata sandi (Supabase Auth), pembatasan menu dan data sesuai peran (`admin` / `kasir`), logout.
2. **Manajemen Produk & Stok (Admin):** Daftar produk (filter kategori & status), tambah produk, ubah data produk, edit angka stok cepat kapan pun, tombol nonaktifkan/aktifkan (tanpa hapus permanen).
3. **Kasir & Keranjang:** Tampilkan hanya produk **aktif** beserta sisa stok & satuan (`pcs`/`porsi`), pencarian & filter kategori, tambah item ke keranjang, ubah jumlah (`+`/`-`), hapus item dari keranjang, hitung subtotal & total otomatis.
4. **Pembayaran Tunai & Simpan Transaksi:** Input uang tunai diterima (rupiah bulat), hitung kembalian otomatis, simpan transaksi beserta salinan nama, harga, dan satuan tiap item, lalu kurangi stok secara atomik.
5. **Riwayat & Laporan Hari Ini:** Daftar transaksi hari ini (waktu, nomor nota, kasir, total, detail item) serta ringkasan harian: total omzet, jumlah transaksi, total item terjual, ringkasan per produk, dan ringkasan per kasir *(Asumsi)*.

## 5. Aturan Transaksi
- Semua nominal uang berupa **rupiah bulat** (bilangan bulat `>= 0`, format tampilan `Rp15.000`).
- Keranjang minimal berisi 1 item; jumlah per item minimal 1 dan tidak boleh melebihi stok tersedia.
- Produk berstatus **nonaktif** atau **stok 0** tidak bisa ditambahkan ke keranjang.
- Pembayaran tunai wajib `uang_diterima >= total_belanja`; `kembalian = uang_diterima - total_belanja`.
- Saat transaksi tersimpan, sistem membekukan salinan nama produk, satuan, dan harga jual saat itu sehingga perubahan harga/nama di kemudian hari tidak mengubah histori.
- Pengurangan stok terjadi serentak dan atomik bersama penyimpanan transaksi di server agar aman dipakai multi-kasir.

## 6. Kasus Gagal & Penanganannya
| Kasus Gagal | Perilaku yang Diharapkan |
|---|---|
| **Rebutan stok (multi-kasir)** — Kasir A & B mengambil sisa stok terakhir bersamaan | Transaksi yang selesai duluan berhasil; transaksi kedua ditolak database dengan pesan item mana yang stoknya kurang, lalu stok di layar diperbarui. |
| **Uang tunai kurang / input tidak valid** | Tombol simpan dinonaktifkan dan tampil pesan kekurangan bayar; menolak angka negatif/desimal. |
| **Produk dinonaktifkan saat sudah di keranjang** | Transaksi ditolak saat simpan dengan pesan produk sudah tidak tersedia; kasir diminta menghapus item tersebut. |
| **Klik ganda tombol Bayar / jaringan lambat** | Tombol terkunci (*loading*) selama proses simpan dan transaksi tidak tercatat ganda. |
| **Koneksi terputus / sesi login habis** | Tampilkan pesan error jaringan jelas tanpa menghapus isi keranjang, atau arahkan ulang ke halaman Login bila sesi berakhir. |

## 7. Daftar "Menyusul" (Di Luar MVP)
- Diskon / promo / voucher
- Scan barcode / QR produk
- Struk cetak (printer thermal / PDF)
- Mode offline & sinkronisasi otomatis
- Pembayaran online (QRIS, transfer bank, e-wallet)
- *(Asumsi tambahan)* Riwayat mutasi stok masuk/keluar, pembatalan/void/retur transaksi, kelola akun kasir dari dalam UI, laporan mingguan/bulanan & ekspor CSV/Excel.

## 8. Urutan Pekerjaan
1. **Fondasi proyek & UI Kit:** Inisialisasi React + Vite (JavaScript), pasang token gaya desain *Stripe Ledgerline*, setup routing & layout responsif.
2. **Backend Supabase:** Buat tabel, index, kebijakan RLS Admin/Kasir, fungsi transaksi atomik (`create_pos_transaction`), dan akun awal Admin + Kasir.
3. **Autentikasi & Proteksi Rute:** Halaman Login, pengecekan sesi & peran, navigasi adaptif Admin/Kasir.
4. **Produk & Stok (Admin):** Daftar produk, form tambah/edit, toggle aktif/nonaktif, edit stok cepat.
5. **Kasir & Checkout Tunai:** Katalog aktif, keranjang responsif, kalkulasi kembalian, simpan transaksi atomik + uji kasus gagal multi-kasir.
6. **Riwayat & Laporan Hari Ini:** Daftar transaksi hari ini, detail item snapshot, ringkasan omzet & penjualan harian.
7. **Pengujian & Deploy:** Uji alur end-to-end (HP & desktop, 2 kasir paralel), push ke GitHub, deploy ke Vercel.
