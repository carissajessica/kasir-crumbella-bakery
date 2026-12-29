# POS Crumbella Bakery

Aplikasi Point of Sale (POS) berbasis web untuk **Crumbella Bakery** — dibangun dengan **React + Vite (JavaScript)**, **Supabase** (Auth, PostgreSQL, RLS, RPC atomik, Storage), dan di-deploy ke **Vercel**.

## Live Demo
- **Production URL:** https://kasir-kantin-bu-sari-kappa.vercel.app

## Fitur Utama
- **Login & Peran Pengguna:** Supabase Auth dengan peran **Admin** dan **Kasir** yang dijaga oleh Row-Level Security (RLS) di Postgres.
- **Kasir (`/pos`):**
  - Katalog produk aktif dengan foto produk (fallback monogram otomatis).
  - Filter kategori (`Semua`, `Makanan`, `Minuman`) & pencarian menu.
  - Keranjang dengan batas stok otomatis, tombol `−`, `+`, dan `Hapus` (`>= 44px`).
  - Input **Nama Customer** (opsional).
  - Pilihan metode pembayaran **Tunai / Cash** (tombol nominal cepat + hitung kembalian) dan **QRIS** (non-tunai, nominal pas).
  - Pengurangan stok atomik di sisi database (`SELECT ... FOR UPDATE`) dengan kode nota `TRX-YYYYMMDD-NNN`.
- **Produk & Stok (`/products`, khusus Admin):**
  - Tambah/edit produk (nama, kategori, satuan `pcs`/`porsi`, harga rupiah bulat, stok, status aktif).
  - Upload, ganti, dan hapus foto produk ke bucket Supabase Storage `product-images`.
  - Edit stok cepat dan *soft-deactivate* (tanpa menghapus histori transaksi).
- **Riwayat Hari Ini (`/history`):**
  - Admin melihat semua transaksi hari ini + ringkasan; Kasir melihat transaksinya sendiri.
  - Menampilkan customer, metode pembayaran (`Tunai` / `QRIS`), dan detail nota/karcis.
- **Laporan Penjualan (`/report`, khusus Admin):**
  - Filter periode (`Hari Ini`, `Kemarin`, `7 Hari Terakhir`, `Kustom`) & filter metode pembayaran.
  - Ringkasan omzet total serta pemisahan **Omzet Tunai vs QRIS**.
  - Rekap per produk, rekap per kasir, dan export **CSV (UTF-8 BOM)** serta **Excel (`.xlsx` multi-sheet)**.
- **Nota / Karcis:** Preview `58mm`/`80mm`, cetak thermal/PDF hitam-putih, dan salin teks untuk WhatsApp.
- **Desain:** Palet *Dusty Rose / Blush* (kontras WCAG AA), layout responsif HP/tablet/desktop, serta tombol *spring easing*.

## Menjalankan Secara Lokal
1. Instal dependensi:
   ```bash
   npm install
   ```
2. Salin `.env.example` menjadi `.env.local`, lalu isi **Project URL** dan **publishable key** Supabase (jangan pernah memasukkan `service_role` key):
   ```env
   VITE_SUPABASE_URL=https://<project-ref>.supabase.co
   VITE_SUPABASE_PUBLISHABLE_KEY=<publishable-key>
   ```
3. Jalankan server pengembangan:
   ```bash
   npm run dev
   ```
4. Build produksi:
   ```bash
   npm run build
   ```

## Catatan Keamanan
- File `.env.local` tidak di-commit ke repository (tercantum di `.gitignore`).
- Seluruh tabel `public` menggunakan RLS `TO authenticated` dan fungsi transaksi atomik memvalidasi harga serta stok di server.
