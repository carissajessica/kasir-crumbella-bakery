# Information Architecture & Panduan UI — POS Kantin Bu Sari

## 1. Struktur Halaman & Rute
Aplikasi dibuat ringkas agar kasir bisa menyelesaikan transaksi dalam hitungan detik di HP, tablet, maupun laptop.

| Rute | Halaman | Akses | Fungsi Utama |
|---|---|---|---|
| `/login` | Login | Publik | Masuk dengan email & kata sandi; redirect otomatis ke `/pos` jika sudah login. |
| `/pos` | Kasir (Halaman Utama) | Admin & Kasir | Cari/filter menu aktif, kelola keranjang, input bayar tunai, lihat kembalian, simpan transaksi. |
| `/products` | Produk & Stok | Admin | Daftar semua produk (aktif & nonaktif), tambah/edit produk, ubah stok cepat kapan pun, toggle nonaktif/aktif. |
| `/history` | Riwayat Hari Ini | Admin & Kasir | Daftar transaksi hari ini + modal/panel detail item snapshot. Admin: semua kasir; Kasir: milik sendiri *(Asumsi)*. |
| `/report` | Laporan Hari Ini | Admin *(Asumsi)* | Ringkasan omzet hari ini, jumlah transaksi, total item terjual, rekap per produk, dan rekap per kasir. |

## 2. Navigasi Responsif (Semua Device)
- **Desktop / Laptop (`>= 1024px`):** Sidebar kiri ringkas (atau topbar bersih) berisi menu sesuai peran + info nama pengguna & tombol Logout. Di `/pos`, layar terbagi **2 kolom**: katalog produk di kiri (±65%) dan panel keranjang + bayar tunai di kanan (±35%).
- **Tablet (`768px–1023px`):** Topbar ringkas; halaman `/pos` tetap 2 kolom proporsional atau keranjang slide-over agar kartu produk tetap lega disentuh.
- **HP (`< 768px`):** Bottom navigation bar (Kasir, Riwayat; plus Produk & Laporan untuk Admin). Di `/pos`, katalog tampil 1–2 kolom dengan **bar keranjang melayang (sticky bottom bar)** berisi jumlah item + total belanja; ketuk untuk membuka *drawer* keranjang & pembayaran tunai.

## 3. Alur Layar Utama

### a. Alur Transaksi Kasir (Fokus Kecepatan Jam Ramai)
1. Kasir buka `/pos` → lihat tab kategori (`Semua`, `Makanan`, `Minuman`) + kolom pencarian.
2. Ketuk kartu produk aktif untuk menambah ke keranjang (produk stok `0` tampil redup dengan label **Habis** dan tidak bisa diklik).
3. Atur jumlah (`+` / `-` atau hapus item) di keranjang; batas atas otomatis mengikuti sisa stok.
4. Masukkan nominal **Uang Tunai** (tersedia tombol cepat *Uang Pas* agar lebih cepat *(Asumsi)*) → sistem langsung menampilkan **Kembalian** atau selisih kurang.
5. Ketuk **Bayar & Simpan** → tombol terkunci (*Menyimpan...*) → jika sukses, tampil **Konfirmasi Transaksi** (kode nota, total, tunai, kembalian) + tombol **Transaksi Baru**, stok di katalog langsung terbarui.
6. Jika gagal (misal stok habis diserobot kasir lain), tampil alert jelas item mana yang kurang, stok di layar langsung di-refresh, dan keranjang tetap aman untuk disesuaikan.

### b. Alur Kelola Produk & Edit Stok (Admin)
1. Admin buka `/products` → lihat tabel/kartu daftar menu (nama, kategori, harga `Rp`, stok + satuan `pcs`/`porsi`, status `Aktif`/`Nonaktif`).
2. **Edit stok kapan pun:** tersedia kontrol cepat ubah stok langsung di baris produk (misal tombol/input angka stok + simpan) tanpa harus membuka form penuh.
3. **Tambah / Edit produk:** buka modal atau panel form (nama, kategori, harga rupiah bulat, stok, satuan, status).
4. **Nonaktifkan produk:** tombol toggle `Aktif / Nonaktif` (tidak ada tombol Hapus permanen) dengan konfirmasi singkat agar produk langsung hilang dari layar kasir tanpa merusak riwayat.

### c. Alur Riwayat & Laporan Hari Ini
- `/history`: daftar transaksi hari ini terurut terbaru (waktu WIB, kode nota, nama kasir, total rupiah). Klik baris membuka detail item (salinan nama, qty, satuan, harga satuan, subtotal, uang tunai, kembalian).
- `/report` (Admin): 3–4 kartu ringkasan angka besar (*Total Omzet*, *Jumlah Transaksi*, *Total Item Terjual*) diikuti tabel ringkas penjualan per produk dan ringkasan per kasir.

## 4. Gaya Desain — Stripe Ledgerline UI Kit (`0.2.0-rc1`)
Gaya antarmuka mengacu langsung pada design system di folder `stripe-ledgerline-ui-kit/` ([`01-design/DESIGN.md`](../stripe-ledgerline-ui-kit/01-design/DESIGN.md), [`01-design/tokens.json`](../stripe-ledgerline-ui-kit/01-design/tokens.json), dan [`05-docs-ai/AGENTS.md`](../stripe-ledgerline-ui-kit/05-docs-ai/AGENTS.md)): bersih, presisi ala buku kas modern (*ledger*), dan mengutamakan keterbacaan angka.

- **Warna Utama & Permukaan (Light Mode, lulus WCAG AA):**
  - **Primary (Electric Indigo):** `#533afd` (hover `#4434d4`, press `#2e2b8c`) — khusus 1 CTA pill utama per area (*Bayar & Simpan*, tab/link aktif, fokus input).
  - **Dark Shell (Deep Navy):** `#1c1e54` (kontras panel/ringkasan gelap; CTA di atas gelap pakai `#665efd` atau tombol putih terbalik).
  - **Kanvas & Teks:** Latar putih `#ffffff`, permukaan lembut `#f6f9fc`, tinta utama `#0d253d` (tanpa hitam murni), teks sekunder `#273951`, teks muted `#64748d` (khusus di `#ffffff`) / `#61718a` (di `#f6f9fc`).
  - **Garis Pembatas:** Hairline dekoratif kartu/tabel `#e3e8ee`; border input/kontrol interaktif `#6e869f` (hover `#4c647d`, fokus `#533afd`).
  - **Status Semantik:** Sukses/kembalian (`#0a6646` / `#edfaf4`), peringatan (`#85551a` / `#fdf6ec`), error/uang kurang/stok habis (`#b51447` / `#fdf2f5`), info (`#4434d4` / `#eef0ff`).
- **Tipografi & Angka:** Font **Inter** (heading weight `300` tracking negatif; body & tabel weight `400`). Semua nominal rupiah dan angka stok **wajib** memakai `font-feature-settings: "ss01", "tnum";` dan `font-variant-numeric: tabular-nums;` serta rata kanan pada tabel.
- **Bentuk, Ikon & Kenyamanan Sentuh:** Tombol & tag berbentuk pill (`9999px`), input `6px`, kartu `12px`, elevasi tipis tint `#003770`. Gunakan ikon SVG dari `stripe-ledgerline-ui-kit/04-assets/icons/` (tanpa emoji sebagai ikon UI, tanpa `transition: all`). Tinggi tombol/input minimal `40px` di desktop dan `44px` di HP/tablet.
