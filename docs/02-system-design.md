# System Design — Aplikasi POS Kantin Bu Sari

## 1. Arsitektur & Stack Teknologi
- **Frontend:** React + Vite (**JavaScript**, bukan TypeScript), SPA responsif untuk HP, tablet, dan desktop.
- **Auth & Database:** **Supabase** (Supabase Auth + PostgreSQL + Row Level Security + Postgres RPC).
- **Source Control & Deploy:** **GitHub** (repositori kode) terhubung ke **Vercel** (auto-deploy frontend).
- **Komunikasi:** Frontend memanggil Supabase langsung menggunakan `@supabase/supabase-js` dengan **publishable / anon key** saja. Tidak ada backend custom tambahan di MVP.

## 2. Desain Database (PostgreSQL / Supabase)
Semua tabel berada di schema `public`, mengaktifkan **RLS**, dan menyimpan nominal uang sebagai **integer rupiah bulat** (tanpa koma/desimal).

### a. `profiles` (Peran Pengguna)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | `uuid` PK, FK → `auth.users(id)` | ID akun Supabase Auth |
| `full_name` | `text` NOT NULL | Nama kasir/admin tampil di riwayat |
| `role` | `text` NOT NULL | `CHECK (role IN ('admin', 'kasir'))` |
| `is_active` | `boolean` NOT NULL DEFAULT `true` | Nonaktifkan akses akun tanpa menghapus histori |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()` | Waktu pembuatan |

### b. `products` (Menu Makanan & Minuman)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | `uuid` PK DEFAULT `gen_random_uuid()` | ID produk |
| `name` | `text` NOT NULL | Nama menu |
| `category` | `text` NOT NULL | `CHECK (category IN ('makanan', 'minuman'))` |
| `price` | `integer` NOT NULL | Harga jual rupiah bulat, `CHECK (price >= 0)` |
| `stock` | `integer` NOT NULL DEFAULT `0` | Stok tersedia, `CHECK (stock >= 0)` |
| `unit` | `text` NOT NULL | `CHECK (unit IN ('pcs', 'porsi'))` |
| `is_active` | `boolean` NOT NULL DEFAULT `true` | **Soft-deactivate** (tidak pernah di-DELETE) |
| `updated_at` | `timestamptz` NOT NULL DEFAULT `now()` | Waktu pembaruan terakhir |

### c. `transactions` (Header Transaksi Penjualan)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | `uuid` PK DEFAULT `gen_random_uuid()` | ID transaksi |
| `receipt_code` | `text` UNIQUE NOT NULL | Kode nota ringkas (misal `KBS-20261226-0001`) |
| `cashier_id` | `uuid` NOT NULL FK → `profiles(id)` | Pelaku transaksi (Admin/Kasir) |
| `cashier_name_snapshot` | `text` NOT NULL | Salinan nama kasir saat transaksi *(Asumsi)* |
| `total_amount` | `integer` NOT NULL | Total belanja rupiah bulat (`>= 0`) |
| `cash_received` | `integer` NOT NULL | Uang tunai diterima (`>= total_amount`) |
| `change_amount` | `integer` NOT NULL | Kembalian (`cash_received - total_amount`) |
| `client_request_id` | `uuid` UNIQUE | Kunci idempotensi anti simpan ganda *(Asumsi)* |
| `created_at` | `timestamptz` NOT NULL DEFAULT `now()` | Waktu transaksi |

### d. `transaction_items` (Detail Item & Snapshot)
| Kolom | Tipe | Keterangan |
|---|---|---|
| `id` | `uuid` PK DEFAULT `gen_random_uuid()` | ID baris item |
| `transaction_id` | `uuid` NOT NULL FK → `transactions(id)` | Relasi ke header transaksi |
| `product_id` | `uuid` NOT NULL FK → `products(id)` | Referensi produk asal (ON DELETE RESTRICT) |
| `product_name_snapshot` | `text` NOT NULL | **Salinan nama produk** saat transaksi |
| `unit_snapshot` | `text` NOT NULL | **Salinan satuan** (`pcs` / `porsi`) |
| `unit_price_snapshot` | `integer` NOT NULL | **Salinan harga jual** rupiah bulat saat transaksi |
| `qty` | `integer` NOT NULL | Jumlah terjual (`CHECK (qty > 0)`) |
| `subtotal` | `integer` NOT NULL | `unit_price_snapshot * qty` |

### Index Penting
- `products (is_active, category, name)` — percepat daftar menu aktif di layar kasir.
- `transactions (created_at DESC)` — percepat filter laporan & riwayat hari ini.
- `transactions (cashier_id, created_at DESC)` — percepat riwayat transaksi milik kasir.
- `transaction_items (transaction_id)` — percepat detail item per transaksi.

## 3. Alur Transaksi Atomik (Anti Konflik Multi-Kasir)
Untuk mencegah stok minus atau bentrok saat 2+ kasir membayar menu yang sama bersamaan, checkout **tidak** melakukan `INSERT` dan `UPDATE` terpisah dari browser. Semua dijalankan lewat satu **Postgres RPC Function**: `create_pos_transaction(p_items jsonb, p_cash_received integer, p_client_request_id uuid)`.

Urutan kerja di dalam 1 transaksi database:
1. Validasi sesi (`auth.uid()` wajib ada) dan pastikan user aktif di `profiles` (`admin` atau `kasir`).
2. Cek `client_request_id`: jika sudah ada di `transactions`, kembalikan transaksi tersebut (mencegah duplikasi akibat klik ganda/retry jaringan).
3. Validasi daftar item tidak kosong, semua `qty > 0` bilangan bulat, dan kunci baris `products` dengan `SELECT ... FOR UPDATE` **diurutkan berdasarkan `id`** (mencegah *deadlock*).
4. Untuk setiap item: pastikan `is_active = true` dan `stock >= qty`. Jika gagal, **batalkan seluruh transaksi (ROLLBACK)** dan kembalikan pesan produk & sisa stok terkini.
5. Hitung `total_amount` menggunakan `products.price` dari server (bukan mempercayai harga dari browser).
6. Pastikan `p_cash_received >= total_amount` dan hitung `change_amount = p_cash_received - total_amount`.
7. Simpan `transactions`, simpan `transaction_items` berisi **salinan nama, satuan, dan harga**, lalu kurangi `products.stock = stock - qty`.
8. Kembalikan ringkasan transaksi berhasil (kode nota, total, uang diterima, kembalian).

## 4. Keamanan & Aturan RLS Supabase
- **Wajib RLS:** Semua tabel di schema `public` aktif RLS; dilarang menonaktifkan RLS.
- **Sumber peran:** Peran dicek dari `profiles` (bukan `user_metadata` di JWT karena `user_metadata` bisa diubah pengguna). Policy memakai `TO authenticated`, bukan `auth.role()`.
- **Kunci rahasia:** Frontend hanya boleh memakai `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` (atau `ANON_KEY`). Kunci `service_role` **dilarang keras** ada di kode frontend atau `.env` Vite.
- **Ringkasan kebijakan akses:**
  - `profiles`: user dapat `SELECT` profil sendiri; Admin dapat `SELECT` semua profil.
  - `products`: `authenticated` dapat `SELECT` (kasir hanya perlu produk aktif di UI); hanya **Admin** yang boleh `INSERT` dan `UPDATE` (dengan `USING` & `WITH CHECK`); **tidak ada policy `DELETE`** (hanya soft-deactivate).
  - `transactions` & `transaction_items`: penulisan dilakukan melalui RPC tervalidasi (tidak ada `UPDATE`/`DELETE` di MVP). `SELECT`: **Admin** melihat semua; **Kasir** melihat baris dengan `cashier_id = (select auth.uid())` *(Asumsi)*.

## 5. Penanganan Kasus Gagal & Batas Waktu "Hari Ini"
- **Batas hari ini:** Query riwayat & laporan memakai rentang awal–akhir hari lokal `Asia/Jakarta` (`00:00:00+07` s.d. `< hari berikutnya 00:00:00+07`) agar akurat terhadap zona waktu WIB.
- **Stok berubah saat ramai:** Jika RPC menolak karena stok tidak cukup, frontend memuat ulang daftar produk/stok dan menyorot item bermasalah di keranjang.
- **Error jaringan / timeout:** State keranjang dipertahankan di memori browser, tombol simpan kembali aktif setelah respons error, dan `client_request_id` yang sama dipakai ulang jika kasir mencoba ulang.

## 6. Alur Deploy (GitHub → Vercel)
1. Kode di-push ke repositori **GitHub** (`.env` di-ignore, hanya `.env.example` yang di-commit).
2. **Vercel** terhubung ke repo GitHub dengan framework preset **Vite** (`npm run build`, output `dist`) dan fallback SPA rewrite ke `index.html`.
3. Environment variable `VITE_SUPABASE_URL` dan `VITE_SUPABASE_PUBLISHABLE_KEY` diatur di dashboard Vercel.
