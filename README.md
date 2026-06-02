# Weekly CO Dashboard — Employee Issue Tracking

Dashboard kolaboratif, responsif, dan siap offline untuk melakukan pelacakan kendala karyawan (issue tracking) secara asinkron. Dashboard ini dirancang untuk di-deploy di GitHub Pages sebagai **PWA (Progressive Web App)** dan dapat terintegrasi langsung dengan Microsoft SharePoint List sebagai database-nya.

---

## 🚀 Langkah Selanjutnya (Cara Menjalankan & Deploy)

### 1. Menjalankan di Lokal (Development)
Untuk menguji di perangkat lokal:
1. Buka folder projek di terminal.
2. Jalankan server lokal sederhana (misal menggunakan Python):
   ```bash
   python3 -m http.server 8000
   ```
3. Akses dashboard di browser Anda pada alamat `http://localhost:8000`.

### 2. Deploy ke GitHub Pages (Production)
Aplikasi ini 100% *client-side* (tanpa backend server), sehingga hosting di GitHub Pages adalah pilihan terbaik dan gratis:
1. Pastikan Anda telah membuat repository baru di GitHub dan melakukan *push* file-file projek ini (`index.html`, `styles.css`, `app.js`, `sw.js`, `manifest.json`, dll.).
2. Buka repository Anda di GitHub → **Settings** → **Pages**.
3. Pada opsi **Build and deployment** → **Source**, pilih **Deploy from a branch**.
4. Pilih branch `main` (atau `master`) dan folder root `/` lalu klik **Save**.
5. Tunggu sekitar 1-2 menit, lalu akses URL GitHub Pages yang disediakan (misal: `https://<username>.github.io/<repo-name>/`).

---

## 🗄️ Konsep Database (Bagaimana Data Disimpan)

Dashboard ini mendukung **dua mode penyimpanan database** yang dapat disesuaikan:

### Mode A: Demo / Offline Mode (Tanpa Setup Database)
Secara default, dashboard berjalan dalam **Demo Mode**:
* **Database:** Menggunakan `localStorage` di dalam web browser pengguna.
* **Kelebihan:** Sangat cepat, dapat langsung digunakan tanpa setup apa pun, dan mendukung pembuatan/modifikasi tiket saat offline.
* **Sinkronisasi Offline:** Tiket baru yang dibuat saat offline disimpan dalam antrean lokal (`co_dashboard_offline_queue`) dengan kode sementara `WCO-TEMP-timestamp`. Saat terhubung kembali ke internet, sistem akan otomatis melakukan sinkronisasi tanpa menimpa data yang sudah ada.

### Mode B: Microsoft SharePoint List (Database Produksi)
Untuk kolaborasi tim secara nyata, dashboard menggunakan **SharePoint List di Microsoft 365** sebagai database pusat melalui Microsoft Graph API (MSAL.js):
* **Tanpa server backend:** Koneksi langsung terjalin dari browser pengguna ke cloud Microsoft (hemat biaya hosting Rp 0).
* **Autentikasi Aman:** Pengguna login menggunakan akun Microsoft Azure AD (M365) mereka.
* **Sinkronisasi Real-Time:** Sinkronisasi delta polling berjalan setiap 60 detik untuk memperbarui tabel secara senyap jika ada anggota tim lain yang mengubah data.

---

## 🛠️ Langkah Menghubungkan ke SharePoint List (Database)

Ikuti langkah berikut untuk mengonfigurasi SharePoint List sebagai database Anda:

### Langkah 1: Daftarkan Aplikasi di Azure Portal (Azure AD)
Agar aplikasi diizinkan menarik/menulis data ke SharePoint:
1. Masuk ke [Azure Portal - App Registrations](https://portal.azure.com/#view/Microsoft_AAD_RegisteredApps/ApplicationsListBlade).
2. Klik **New Registration**.
3. Isi nama aplikasi (misal: `WeeklyCO Dashboard`).
4. Pilih tipe akun: *Accounts in this organizational directory only (Single tenant)*.
5. Pada bagian **Redirect URI**, pilih tipe **SPA (Single Page Application)**:
   * Untuk testing lokal, isi: `http://localhost:8000/index.html`
   * Untuk production, isi URL GitHub Pages Anda: `https://<username>.github.io/<repo-name>/index.html`
6. Klik **Register**.
7. Salin **Application (client) ID** dan **Directory (tenant) ID** dari halaman Ringkasan (*Overview*).
8. Pada menu **API Permissions**, klik **Add a permission** → **Microsoft Graph** → **Delegated Permissions**.
9. Cari dan centang izin: **`Sites.ReadWrite.All`** (untuk membaca dan menulis ke SharePoint List).
10. Klik **Add permissions** dan klik **Grant admin consent** jika diperlukan.

### Langkah 2: Buat SharePoint List di Microsoft 365
Buat sebuah List baru di SharePoint Site organisasi Anda dengan nama **`Monitoring Kendala Karyawan`** (atau nama kustom pilihan Anda). 

Buat kolom-kolom berikut agar sistem *Self-Healing Field Mapping* dapat mencocokkan data secara otomatis:

| Nama Kolom di SharePoint | Tipe Kolom | Keterangan / Fungsi |
|---|---|---|
| **Title** | Single line of text | ID Tiket (Otomatis dibuat oleh sistem, contoh: `WCO-2026-001`) |
| **EmployeeID** | Single line of text | NIK Karyawan |
| **NamaKaryawan** | Single line of text | Nama Lengkap Karyawan |
| **SourceData** | Single line of text | Sumber/Jenis data (contoh: Excel Import, Form) |
| **JenisKendala** | Choice / Text | Pilihan kategori kendala tetap (*Rekening belum sesuai*, dll.) |
| **DetailKendala** | Multiple lines of text | Detail keluhan / kendala karyawan |
| **RootCause** | Multiple lines of text | Penyebab utama masalah |
| **Solusi** | Multiple lines of text | Tindakan / solusi penyelesaian |
| **PIC** | Single line of text / Person | Penanggung Jawab isu |
| **DueDate** | Date and Time (Date Only) | Tanggal target selesai penyelesaian |
| **Status** | Choice / Text | Status tiket: `Open`, `On Progress`, `Escalated`, `Done` |
| **ProgressNotes** | Multiple lines of text | Log catatan perkembangan (Format JSON string otomatis) |
| **ManagerFeedback** | Multiple lines of text | Umpan balik dari Manager / Pimpinan |

> 💡 **Fitur Self-Healing:** Jika nama kolom di SharePoint sedikit berbeda (misal menggunakan spasi seperti `Due Date` atau nama kolom bawaan `Jenis_Kendala`), kode dalam `app.js` akan otomatis mencocokkannya secara otomatis tanpa membuat aplikasi crash.

### Langkah 3: Konfigurasi Hubungan di Aplikasi
1. Buka dashboard di browser Anda.
2. Klik ikon ⚙️ (Settings) di pojok kanan atas.
3. Masukkan passcode admin: **`pt605foRESTa!`**
4. Isi form konfigurasi Azure AD & SharePoint:
   * **Azure Client ID:** Isi dengan *Application ID* dari Azure AD.
   * **Azure Tenant ID:** Isi dengan *Directory ID* dari Azure AD.
   * **SharePoint Site URL:** Isi URL root SharePoint site Anda (contoh: `https://tenant.sharepoint.com/sites/NamaSite`).
   * **SharePoint List Name:** Isi `Monitoring Kendala Karyawan` (atau nama List yang Anda buat).
5. Klik **Simpan Konfigurasi & Login**.
6. Aplikasi akan mengarahkan Anda ke pop-up login akun Microsoft. Setelah login sukses, data dashboard akan otomatis tersinkronisasi ke SharePoint List!

---

## 🔑 Autentikasi & Tingkat Akses (RBAC)

Aplikasi memiliki sistem pembagian peran demi keamanan data:
1. **Viewer Mode (Default):** Pengguna hanya bisa membaca data, melihat chart, mencari/memfilter isu, dan melihat Ringkasan Rapat. Input detail data berstatus *read-only* (tidak bisa diedit).
2. **Admin Mode:** 
   * Untuk mengaktifkannya, klik tombol **Unlock Admin Mode** di form detail atau buka settings modal ⚙️ dan masukkan passcode **`pt605foRESTa!`**.
   * Setelah terbuka, Admin dapat mengubah status secara massal (Bulk Action), menambah/mengedit data kendala, menghapus tiket, mengubah konfigurasi database, dan melihat **Audit Logs** aktivitas di menu Settings.
   * Sesi admin otomatis terkunci (*Timeout*) kembali menjadi Viewer Mode jika terdeteksi tidak aktif selama 30 menit.
