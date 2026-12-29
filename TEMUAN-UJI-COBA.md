# Temuan Uji Coba Crygle Academy Starter

Catatan pengujian sampai 22 Desember 2026. Detail akun, key, token, dan data siswa sengaja tidak dicantumkan dalam paket yang dibagikan.

## Yang berhasil

- Koneksi Vercel MCP dapat digunakan langsung dari chat Codex setelah aplikasi Vercel dihubungkan melalui konektor chat. Pemeriksaan langsung berhasil membaca tim, proyek dan riwayat deployment. Konfigurasi native MCP/OAuth dan konektor chat merupakan jalur yang dapat terpisah.
- Deployment halaman uji lewat MCP berhasil, berstatus READY, dan mengembalikan HTTP 200 melalui pengambilan terautentikasi. Deployment dari commit GitHub juga berhasil; log memastikan repository dan commit yang dibangun.
- Aplikasi Next.js berhasil dibangun setelah disalin pada branch uji ke root `web` tanpa spasi, lalu proyek Vercel uji diarahkan ke folder itu. Deployment berikutnya yang dipicu langsung lewat MCP berstatus READY. Branch uji belum digabung ke `main`; proyek asli tidak ditimpa.
- Integrasi uji menggunakan Supabase Auth untuk login email/password dan tabel profil yang memiliki RLS. Kredensial salah ditolak, pembacaan profil anonim ditolak, akses dashboard tanpa sesi diarahkan ke login, dan pemeriksaan Security Advisor tidak menemukan temuan. Tes unit mencakup perilaku login sukses yang disimulasikan dan login gagal.

## Kendala dan pelajaran

1. Server MCP yang terdaftar dan OAuth yang berhasil tidak menjamin tool muncul di chat aktif. Periksa plugin dan konektor host, lalu uji tool di chat yang sama.
2. API Vercel menolak `target: preview` dalam percobaan; pada proyek yang sudah memiliki deployment, menghilangkan target menghasilkan preview. Deployment pertama proyek baru justru tercatat Production. Selalu baca target yang dikembalikan dan cek perlindungan akses.
3. Git push dapat otomatis memulai build selain deployment yang diminta lewat MCP. Ini dapat menyebabkan antrean dan build duplikat.
4. Status READY untuk root repository tidak membuktikan subfolder Next.js dibangun. Cek root directory dan log `next build`. Nama folder dengan spasi menyebabkan Vercel menolak nama Serverless Function meskipun kompilasi Next.js berhasil.
5. Form login awal hanya mengarahkan ke dashboard dan belum memverifikasi akun. Membuka halaman login atau mendapat HTTP 200 tidak membuktikan autentikasi.
6. Endpoint Supabase yang merespons atau query SQL admin yang berhasil tidak membuktikan aplikasi dapat membaca data sebagai pengguna. Uji grants dan RLS dengan identitas yang sesuai.
7. URL preview dapat memerlukan autentikasi Vercel. Fetch terautentikasi Vercel dalam uji membuat atau memakai tautan berbagi sementara; respons HTTP 200 melalui jalur itu bukan bukti akses publik.
8. Audit dependensi proyek uji melaporkan kerentanan, termasuk pada Next.js dan dependensi pengujian. Audit, pembaruan versi dan uji regresi diperlukan sebelum produksi.

## Yang belum diuji

Sesuai pilihan pemilik, tidak dibuat akun uji. Login dengan akun nyata yang terverifikasi, konfirmasi email/redirect, logout, akses profil terautentikasi, dan isolasi antar dua pengguna belum dibuktikan. Tampilan yang berhasil dibuka bukan bukti seluruh alur aplikasi berfungsi. Integrasi Google login belum diaktifkan. Data uji dan proyek cloud yang dibuat masih ada; penghapusan memerlukan keputusan pemilik.
