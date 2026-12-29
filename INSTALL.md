# Panduan Instalasi — Crygle Academy Starter

Paket ini membantu peserta menyiapkan environment, GitHub, Supabase, dan Vercel bersama AI agent, lalu merancang dan membangun proyek bertahap. Nama skill yang dipanggil adalah `crygle-academy-starter`. Pilih aplikasi yang kamu gunakan: Antigravity, Codex, atau Claude. Skill adalah instruksi; akses layanan dan kemampuan melakukan aksi tetap bergantung pada host, izin akun, dan konektor.

## 1. Isi paket dan persiapan

- `skill/crygle-academy-starter/` berisi `SKILL.md` dan seluruh referensinya. Salin folder lengkap, bukan hanya `SKILL.md`.
- `references/environment-setup.md`: cek dan instalasi Node.js, npm, Git dan GitHub CLI (`gh`).
- `references/github-setup.md`: login GitHub CLI, autentikasi Git dan repo private.
- `references/mcp-serverless-workflow.md`: koneksi Supabase/Vercel, fallback CLI, database dan deployment.
- Referensi discovery, UI/UX dan tujuh skill upstream tetap disertakan. Tujuh proyek upstream tidak dibundel; periksa sumber dan rute instalasinya untuk host yang benar.

Unduh [paket skill terbaru](https://drive.google.com/file/d/1ZeQKBNf0tm-SkdzsE46sNgq2LziINObm/view) lalu ekstrak `crygle-academy-starter.zip` ke folder yang mudah ditemukan. Jika membuka panduan ini langsung di Drive, referensi relatif di bawah tersedia di dalam ZIP setelah diekstrak. Pastikan kamu menggunakan versi terbaru paket, lalu ikuti salah satu bagian di bawah. Tutup atau mulai ulang sesi agent setelah pemasangan. Ikuti ketentuan usia dan akun masing-masing layanan.

## 2. Pasang skill utama

Salin folder **`skill/crygle-academy-starter`** dari hasil ekstrak ke folder skill pilihanmu. Buat folder tujuan bila belum ada. Pilih satu lokasi untuk skill yang sama agar agent tidak membaca dua versi berbeda.

| Agent | Lokasi global yang digunakan |
| --- | --- |
| Antigravity App/IDE | `~/.gemini/config/skills/crygle-academy-starter/` |
| Codex | `~/.codex/skills/crygle-academy-starter/` atau `~/.agents/skills/crygle-academy-starter/` |
| Claude Code | `~/.claude/skills/crygle-academy-starter/` |

Untuk Claude Desktop atau Claude.ai, cara memakai skill/connector dapat berbeda dari Claude Code dan bergantung pada versi serta paket akun. Periksa petunjuk resmi host yang aktif; jangan menganggap folder Claude Code otomatis terbaca di semua produk Claude.

**Alternatif khusus satu proyek:** Antigravity dan Codex mendukung `<folder-proyek>/.agents/skills/crygle-academy-starter/` pada host yang mendukung Agent Skills; Claude Code memakai `<folder-proyek>/.claude/skills/crygle-academy-starter/`. Jika belum membuat folder proyek, gunakan salah satu lokasi global dahulu. Di Windows, `~` berarti folder pengguna, biasanya `C:\Users\NamaPengguna`; gunakan File Explorer atau PowerShell sesuai host. Lokasi dapat berubah, jadi periksa dokumentasi host saat dipasang.

Contoh Linux/macOS untuk **Codex**, jika paket diekstrak ke Downloads:

```bash
mkdir -p "$HOME/.codex/skills"
cp -R "$HOME/Downloads/crygle-academy-starter/skill/crygle-academy-starter" "$HOME/.codex/skills/"
```

Sesuaikan lokasi hasil ekstrak. Untuk Antigravity ganti tujuan menjadi `"$HOME/.gemini/config/skills/"`; untuk Claude Code menjadi `"$HOME/.claude/skills/"` dan buat direktori tujuan terlebih dahulu. Jangan menjalankan salinan jika folder tujuan sudah ada dan berisi versi lain; tinjau atau backup terlebih dahulu.

Hasil akhir harus seperti ini:

```text
<folder-skills>/crygle-academy-starter/SKILL.md
<folder-skills>/crygle-academy-starter/references/environment-setup.md
<folder-skills>/crygle-academy-starter/references/github-setup.md
<folder-skills>/crygle-academy-starter/references/mcp-serverless-workflow.md
<folder-skills>/crygle-academy-starter/references/upstream-skills.md
<folder-skills>/crygle-academy-starter/references/interview-and-mapping.md
<folder-skills>/crygle-academy-starter/references/ui-ux-quality.md
```

**Upgrade dari `kriggle-vibecode-starter`:** setelah memastikan skill baru terbaca dan berfungsi, pindahkan salinan lama ke folder backup di luar semua direktori skills yang dipindai host. Jangan menimpa perubahan pribadi pada salinan lama. Jika versi lama berasal dari plugin, kelola melalui host tersebut. Referensi atau tautan dari panduan lama masih menggunakan nama lama dan perlu disesuaikan.

## 3. Verifikasi skill

Buka sesi agent baru, lalu sebut `crygle-academy-starter` secara eksplisit. Di Codex bisa menulis `$crygle-academy-starter`; di Antigravity atau Claude Code, coba `/crygle-academy-starter` jika host menampilkannya. Minta:

> Baca skill crygle-academy-starter. Jelaskan tahap setup environment, GitHub, Supabase dan Vercel untuk host yang sedang saya gunakan. Periksa apakah skill terbaca; jangan membuat proyek atau mengubah file dulu.

Periksa bahwa agent menyebut host yang tepat. Jika tidak ditemukan, cek folder dan `SKILL.md`, lalu mulai sesi baru atau ikuti petunjuk reload host. Jangan menganggap instalasi berhasil hanya karena folder disalin.

## 4. Mulai setup proyek baru

Kamu bisa memberi agent instruksi ini:

> Gunakan crygle-academy-starter untuk menyiapkan proyek baru saya. Periksa Node.js, npm, Git, GitHub CLI (`gh`) dan kebutuhan proyek; instal atau perbaiki yang belum tersedia. Periksa login GitHub CLI dan pandu login di browser jika diperlukan. Bantu saya menghubungkan akun GitHub, lalu buat repository private kosong atas nama dan pemilik yang saya tentukan. Periksa koneksi dan kemampuan Supabase serta Vercel; pandu saya login jika diperlukan. Utamakan MCP atau plugin, dan gunakan CLI resmi yang sudah terautentikasi jika aksi yang dibutuhkan tidak tersedia. Jangan mulai menulis aplikasi sampai kebutuhan dan scope-nya jelas. Laporkan hasil nyata dan hambatan.

Checklist awal wajib: `node --version`, `npm --version`, `git --version`, `gh --version`, dan `gh auth status`. Agent memasang atau memperbaiki yang belum tersedia dengan metode resmi sesuai sistem operasi, lalu memeriksa ulang. Jika belum login, agent memulai `gh auth login --web` dan peserta menyelesaikan autentikasi di browser. npm biasanya sudah terpasang bersama Node.js. Login konektor GitHub tidak otomatis berarti GitHub CLI atau Git push sudah terautentikasi.

Agent akan meminta nama proyek serta pemilik repo jika belum jelas. Login, 2FA dan pemberian izin tetap dilakukan pemilik akun pada halaman resmi. Agent juga memeriksa identitas penulis commit yang terkait akun GitHub, karena identitas login Git tidak otomatis menjamin Vercel mengenali commit. Setelah repo dibuat, agent memverifikasi bahwa repo benar-benar private. Repo kosong belum bisa menghasilkan deployment aplikasi sampai ada commit dan aplikasi yang dapat dibangun.

## 5. Bangun dan deploy

Setelah discovery dan scope jelas, minta agent membuat proyek dalam folder yang tepat, menyelesaikan satu fitur setiap kali, dan memeriksa hasil. Agent menggunakan konektor atau CLI resmi untuk menyiapkan proyek Supabase, menghubungkan Vercel ke repo, mengatur environment, dan menjalankan deployment sesuai izin yang tersedia. Minta laporan status dan URL preview setelah benar-benar dibuat dan diuji.

Jika MCP baru dihubungkan tetapi tool belum terlihat, periksa konektor aplikasi pada host dan mulai ulang atau reload sesi bila diperlukan. Di Codex, konfigurasi MCP CLI, plugin yang terpasang, koneksi aplikasi, dan tool yang muncul dalam chat dapat berbeda; verifikasi dengan panggilan langsung dari chat. Login MCP dan login CLI dapat terpisah. Deployment pertama proyek Vercel baru saat ini masuk **Production**, bahkan tanpa `--prod`; agent harus memeriksa akses dan otorisasi sebelum menjalankannya. Deployment berikutnya dapat diuji melalui Preview. Status repo private tidak otomatis menjadikan URL deployment private.

Saat diminta login/otorisasi, selesaikan di situs layanan; jangan mengirim password atau token ke chat. Kunci rahasia tidak masuk Git maupun kode frontend. Respons `401` dari Supabase tanpa API key hanya menunjukkan server terjangkau, belum membuktikan akses database. Beberapa perintah verifikasi Vercel dapat membuat bypass otomasi; agent harus memeriksa dan menjelaskan efek samping itu. Jika ada biaya baru, keterbatasan izin, atau aksi yang tidak tersedia, agent menjelaskan langkah tersisa dan tidak mengklaimnya selesai.

Untuk kelas, gunakan [panduan upstream](skill/crygle-academy-starter/references/upstream-skills.md) agar skill tambahan dipasang pada host yang benar. Setup layanan dan discovery dapat berlangsung terpisah selama tindakan tidak saling bergantung.

## 6. Hasil pengujian dan batasannya

Baca [temuan uji coba](TEMUAN-UJI-COBA.md) untuk hasil, kendala, dan bagian yang masih memerlukan pengujian akun nyata. Pastikan folder proyek yang benar dibangun, dan gunakan path tanpa spasi jika Vercel menolak nama function. Jangan menganggap status build READY sebagai bukti bahwa login dan database sudah bekerja.
