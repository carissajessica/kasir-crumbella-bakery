# AGENTS.md — Aturan Kerja Agent Proyek POS Kantin Bu Sari

Dokumen ini menjadi panduan wajib bagi setiap coding agent yang bekerja di repositori POS **Kantin Bu Sari**.

## 1. Dokumen Referensi Utama
Sebelum menulis atau mengubah kode, baca dan ikuti spesifikasi pada:
- `docs/01-prd.md` — kebutuhan MVP, peran, aturan bisnis, kasus gagal, daftar *Menyusul*.
- `docs/02-system-design.md` — arsitektur, skema Postgres, RPC atomik, aturan RLS Supabase.
- `docs/03-information-architecture.md` — struktur rute, alur layar, layout responsif, gaya desain.
- Folder `stripe-ledgerline-ui-kit/` — sumber kebenaran token warna, tipografi, ikon, dan aturan UI (`01-design/DESIGN.md`, `01-design/tokens.json`, `05-docs-ai/AGENTS.md`, `04-assets/icons/`).

## 2. Stack Wajib (Jangan Diganti Tanpa Izin)
- **Frontend:** React + Vite menggunakan **JavaScript** (`.js` / `.jsx`). Jangan mengubah proyek ke TypeScript.
- **Auth & Database:** **Supabase** (`@supabase/supabase-js`, Auth, PostgreSQL, RLS, RPC).
- **Version Control & Hosting:** **GitHub** dan **Vercel**.

## 3. Aturan Domain Non-Negotiable
1. **Rupiah bulat:** Semua uang (harga, subtotal, total, uang tunai, kembalian) wajib disimpan sebagai bilangan bulat (`integer` / rupiah bulat tanpa desimal) dan diformat rapi (misal `Rp15.000`).
2. **Soft-deactivate produk:** Produk **tidak pernah dihapus permanen** (`DELETE`). Gunakan kolom `is_active` (`true`/`false`) agar histori transaksi lama tetap valid.
3. **Snapshot transaksi:** Setiap baris `transaction_items` wajib menyimpan salinan **nama produk**, **satuan** (`pcs`/`porsi`), dan **harga jual** pada saat transaksi terjadi.
4. **Produk & stok:** Data wajib produk mencakup nama, kategori (`makanan`/`minuman`), harga jual, stok (bilangan bulat `>= 0`), satuan (`pcs`/`porsi`), dan status aktif/nonaktif. Admin harus bisa mengedit stok kapan pun secara cepat.
5. **Aman untuk multi-kasir:** Pengurangan stok wajib terjadi secara **atomik di sisi database** (Postgres RPC dengan `SELECT ... FOR UPDATE`), bukan dihitung atau dipotong terpisah di browser.
6. **Peran Admin & Kasir:**
   - **Admin:** kelola produk & stok, ikut transaksi di kasir, lihat semua riwayat transaksi hari ini, lihat Laporan Hari Ini.
   - **Kasir:** transaksi di kasir dan lihat riwayat transaksi hari ini miliknya sendiri *(sesuai asumsi PRD sampai diubah pengguna)*.

## 4. Batasan Ruang Lingkup (Fokus MVP)
**Kerjakan hanya fitur MVP:** Login, peran Admin & Kasir, produk + stok, keranjang, bayar tunai + kembalian, simpan transaksi, pengurangan stok atomik, riwayat & laporan hari ini.

**Dilarang menambahkan fitur "Menyusul" kecuali diminta eksplisit:** diskon/promo, scan barcode, struk cetak, mode offline, bayar online (QRIS/e-wallet/transfer), mutasi stok kompleks, void/retur transaksi.

## 5. Standar Keamanan Supabase
- Aktifkan **RLS** pada seluruh tabel di schema `public`.
- Jangan pernah menggunakan `user_metadata` untuk otorisasi peran; gunakan tabel `profiles` (atau `app_metadata`) dengan policy `TO authenticated` (bukan `auth.role()`).
- Setiap policy `UPDATE` wajib memiliki `SELECT` policy serta klausa `USING` dan `WITH CHECK`.
- **Dilarang keras** memasukkan kunci `service_role` / secret key Supabase ke kode frontend atau variabel `VITE_*`. Commit hanya `.env.example`, jangan pernah commit `.env`.
- Harga transaksi wajib dihitung ulang di sisi server (RPC) dari tabel `products`, bukan mempercayai total yang dikirim klien.

## 6. Standar UI & Responsivitas
- Wajib responsif dan nyaman dipakai di **HP, tablet, dan desktop** (target sentuh minimal `44px`).
- Ikuti gaya **Stripe Ledgerline UI Kit** (bersih, 2 warna utama + netral, garis pembatas tipis, `tabular-nums` untuk semua angka uang & stok).
- Hindari UI penuh warna mencolok atau komponen rumit yang memperlambat kasir saat jam ramai.

## 7. Alur Kerja & Verifikasi Agent
- Kerjakan bertahap sesuai **Urutan Pekerjaan** di `docs/01-prd.md`; jangan lompat langsung membuat semua fitur dalam satu perubahan besar.
- Jangan membuat/mengubah resource cloud (seperti project Supabase atau deploy Vercel) sebelum diminta eksplisit oleh pengguna.
- Pisahkan fakta dari asumsi saat melaporkan keputusan baru ke pengguna.
- Sebelum menganggap sebuah tahap selesai, verifikasi build (`npm run build`), uji kasus normal & kasus gagal utama (uang kurang, stok 0, produk nonaktif, rebutan stok 2 kasir, proteksi akses Admin vs Kasir), serta pastikan tidak ada error di console.
