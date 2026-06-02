# Weekly CO Dashboard — Changelog & Summary

> **Project**: Employee Issue Tracking Dashboard  
> **Stack**: Vanilla HTML + CSS + JavaScript · GitHub Pages · PWA · Graph API (SharePoint Lists)  
> **Terakhir Diperbarui**: 26 Mei 2026

---

## Latar Belakang

Dashboard ini dibuat untuk menggantikan meeting yang bertele-tele dengan sistem kolaborasi async berbasis issue tracking. Stakeholder dapat memantau status isu secara real-time, menambahkan progress note, dan mengubah status tanpa perlu tatap muka panjang.

---

## Daftar Perubahan

### 1. UI/UX Redesign — Liquid Layout & Responsive

**File:** `index.html`, `styles.css`

| Item | Perubahan |
|---|---|
| Layout | Diubah menjadi **liquid/fluid** — mengikuti lebar layar perangkat apapun (mobile, tablet, desktop). Tidak ada lagi fixed width. |
| Tabel | Full-width dengan horizontal scroll pada layar kecil. Kolom menyesuaikan otomatis. |
| Cards | Kartu summary jumlah issue per kategori dihapus (diganti dengan chart). |
| Chart | Pie chart & bar chart **diganti** dengan **Line Chart** berlabel dari Chart.js, menampilkan tren status isu selama 6 minggu. |
| Detail Issue | Diganti dari panel samping menjadi **inline dropdown/accordion** — klik baris untuk buka, klik lagi atau klik di luar untuk tutup. |
| Present Mode | Diperbaiki — hanya menyembunyikan header dan toolbar, tidak memblokir seluruh layar. Tombol "Keluar Present Mode" selalu terlihat sebagai floating button. |
| Dark Mode | Dukungan penuh via `data-theme="dark"` di body. |
| Font | Menggunakan **Plus Jakarta Sans** dari Google Fonts. |

---

### 2. PWA (Progressive Web App)

**File:** `sw.js`, `manifest.json`, `icon-192.png`, `icon-512.png`

- Ditambahkan **Service Worker** (`sw.js`) untuk offline support.
- `manifest.json` dikonfigurasi untuk installable sebagai app di mobile/desktop.
- Icon app ukuran 192×192 dan 512×512 sudah tersedia.
- `index.html` mendaftarkan service worker via `navigator.serviceWorker.register('./sw.js')`.

**Riwayat versi cache:**
| Versi | Keterangan |
|---|---|
| `v1` | Versi awal. Strategi cache-first untuk semua asset. Buggy — menyimpan versi lama tanpa security fix. |
| `v2` | Strategi **Network-First** untuk local assets, Cache-First untuk CDN. Selalu load versi terbaru saat online. |
| `v3` | Peningkatan asset caching dan integrasi sinkronisasi latar belakang serta alarm overdue. |

---

### 3. Settings Modal — Passcode Protection

**File:** `app.js`, `index.html`

- Icon ⚙️ (settings) sebelumnya langsung membuka modal konfigurasi Azure AD tanpa autentikasi.
- Sekarang, klik settings → tampil **Passcode Modal** terlebih dahulu.
- Passcode: `MIS123` (hanya admin yang boleh tahu).
- Jika passcode benar → baru buka settings modal.
- Jika passcode salah → tampil pesan error.
- Modal bisa ditutup dengan: tombol ✕, tombol Batal, klik backdrop, atau tombol **Esc**.

---

### 4. Inline Detail Issue — Accordion Row

**File:** `app.js`

- Klik baris di tabel → detail issue expand sebagai **inline dropdown** di bawah baris tersebut.
- Field yang bisa diedit langsung: Root Cause, Solusi, Feedback Manager, PIC, Due Date, Status.
- Timeline progress notes bisa dilihat dan ditambahkan langsung dari dropdown.
- Klik baris yang sedang terbuka → tutup.
- Klik baris lain → yang sebelumnya tutup otomatis, yang baru buka.
- Klik di luar tabel → tutup semua.

---

### 5. Bug Fix — Anomali Modal

**File:** `app.js`

#### Bug 1: Passcode popup muncul dan langsung hilang
**Root cause:** Click event dari tombol ⚙️ tidak di-stop propagasi-nya, sehingga setelah membuka passcode modal, event terus bubble dan berpotensi menutupnya kembali.

**Fix:**
```js
// SEBELUM (buggy):
document.getElementById('openSettingsBtn').addEventListener('click', openSettingsModal);

// SESUDAH (fixed):
document.getElementById('openSettingsBtn').addEventListener('click', (e) => {
  e.stopPropagation(); // stop bubbling agar modal tidak langsung tertutup
  openSettingsModal();
});
```

#### Bug 2 & 3: Klik baris pertama membuka Import Excel / Settings langsung muncul tanpa passcode
**Root cause:** Payload XSS (`<img src="x" onerror="openImportModal()">` dan `<img src="x" onerror="openSettingsModal()">`) tersimpan di `localStorage` key `co_dashboard_tickets_mock` dari sesi testing sebelumnya. Versi lama `app.js` (yang di-serve oleh service worker cache `v1`) merender data tersebut sebagai raw HTML tanpa sanitasi → XSS payload dieksekusi browser saat tabel dirender → modal terbuka otomatis.

**Fix yang diterapkan:**

**a) XSS Escaping pada render:**
```js
function escapeHTML(str) {
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}
// Digunakan di semua innerHTML assignment
```

**b) Deteksi & Purge XSS dari localStorage (case-insensitive, 11 pola):**
```js
function hasSuspiciousContent(str) {
  const lower = str.toLowerCase();
  return ['<img', '<script', '<iframe', '<svg', '<object', '<embed',
          'onerror', 'onload', 'onclick', 'onmouseover',
          'javascript:', 'vbscript:'].some(p => lower.includes(p));
}
// Dipanggil setiap app init — buang data tercemar sebelum dirender
```

**c) Bump service worker cache ke v2** dengan Network-First strategy.

---

### 6. Data — Demo Mode & SharePoint Integration

**File:** `app.js`

- **Demo Mode (default):** Data disimpan di `localStorage`. Perubahan langsung persisten di browser tanpa koneksi apapun.
- **Graph API Mode:** Connect ke SharePoint List via Microsoft Graph API menggunakan MSAL.js.
- **Self-healing field mapping:** App mencoba berbagai kemungkinan nama kolom SharePoint secara otomatis.

---

### 7. Import Excel (Bulk Sync)

**File:** `app.js`, `index.html`

- Upload file `.xlsx` / `.csv` dengan drag & drop atau click-to-browse.
- Kolom Excel dipetakan secara otomatis ke field sistem.
- Preview mapping sebelum eksekusi, progres bar saat proses berlangsung.
- Match by NIK + Kendala aktif: jika ada → update, jika tidak ada → buat ticket baru.

---

### 8. Peningkatan Keamanan & Keandalan (Security & Access Control)

**File:** `app.js`

- **Passcode SHA-256 Hashing:** Passcode admin plain text dihapus dan diganti dengan verifikasi hash SHA-256 menggunakan Web Crypto API. Passcode diubah menjadi **`pt605foRESTa!`**.
- **Role-Based Access Control (RBAC):** Ketika pengguna pertama kali masuk, mereka berada di bawah **Viewer Mode** (non-admin). Pada mode ini, seluruh input teks/textarea pada panel detail bersifat `readonly`, serta pilihan dropdown dan kalender tanggal bersifat `disabled`. Tombol simpan juga diganti dengan tombol **Unlock Admin Mode** dan tombol tambah progress note disembunyikan.
- **Session Timeout & Idle Tracker:** Jika terdeteksi tidak aktif selama 30 menit, sesi admin otomatis berakhir (kembali ke Viewer Mode) dan seluruh modal/dropdown detail ditutup. Jika halaman di-reload saat status admin masih aktif (tersimpan di `sessionStorage`), sistem secara otomatis mereset dan memicu timer idle kembali dari awal.
- **Audit Log Terintegrasi:** Seluruh aksi sensitif (masuk admin, gagal passcode, mengubah detail tiket, menambah note, mengunggah data Excel, menyimpan setting Azure, membersihkan log) dicatat secara otomatis dalam bentuk Audit Log di `localStorage` dan dapat dibaca di bagian bawah modal Settings.

---

### 9. Visual Analytics — 6 Info Cards & PIC Workload Bar Chart

**File:** `index.html`, `app.js`

- **6 Summary Cards:** Menampilkan metrik data real-time untuk Total Isu, Open, On Progress, Escalated, Overdue, dan Done di bagian atas workspace.
- **PIC Workload Chart:** Menggantikan line chart lama yang menumpuk dengan diagram horizontal bar chart dari Chart.js. Diagram ini secara dinamis menghitung dan menampilkan jumlah isu aktif (selain status Done) per PIC.

---

### 10. Perbaikan Layout Present Mode

**File:** `styles.css`

- Floating close button pada present mode sebelumnya menghalangi header sort tabel. Masalah ini diperbaiki dengan menambahkan padding atas `70px 24px 24px 24px` pada `.workspace-layout` ketika `body.present-active` aktif, sehingga mendorong posisi tabel ke bawah agar header tidak terhalang.

---

### 11. Bulk Update Status & PIC

**File:** `index.html`, `styles.css`, `app.js`

- Ditambahkan kolom checkbox pada sisi kiri tabel untuk memilih beberapa isu sekaligus.
- Ditambahkan Floating Action Bar yang akan muncul secara dinamis di bagian bawah layar saat satu atau lebih checkbox dicentang.
- Pengguna dengan hak Admin dapat melakukan update massal (Status dan/atau PIC) atau melakukan penghapusan massal untuk seluruh tiket terpilih secara efisien.

---

### 12. Meeting Summary & HTML Report Export

**File:** `index.html`, `styles.css`, `app.js`

- Fitur **Ringkasan Rapat Mingguan** dengan halaman/modal tersendiri untuk meninjau status rapat, isu kritikal (overdue & eskalasi), serta distribusi beban kerja aktif per PIC.
- Ditambahkan field interaktif "Catatan Rapat & Tindak Lanjut" (Meeting Minutes) yang fleksibel diisi saat rapat berlangsung.
- Fitur ekspor laporan sekali klik ke file **HTML Mandiri** (self-contained HTML) lengkap dengan layout print-friendly (`@media print`) sehingga mudah diunduh, dicetak, atau disimpan sebagai PDF.

---

### 13. Overdue Ticket Alarms & Notifications

**File:** `index.html`, `app.js`

- Integrasi notifikasi visual berupa badge merah dinamis di header yang menunjukkan jumlah tiket overdue yang butuh tindakan segera.
- Pemicu alarm berupa toast session alert ketika pertama kali login, disertai notifikasi desktop browser (Web Notification API) jika izin notifikasi diberikan oleh pengguna.

---

### 14. Real-Time Sync (Delta Polling & Storage Sync)

**File:** `app.js`

- Implementasi background polling secara berkala (setiap 60 detik) untuk menarik pembaruan dari SharePoint List secara senyap tanpa mengganggu input pengguna aktif.
- Ditambahkan listener event `storage` untuk melakukan sinkronisasi instan antar tab/jendela browser yang membuka aplikasi secara bersamaan (Cross-Tab Synchronization).

---

### 15. Offline Creation Queue & Tombstone Soft-Delete

**File:** `app.js`

- Mendukung pembuatan tiket baru dalam kondisi offline. Tiket baru diberi ID sementara `WCO-TEMP-timestamp` dan dimasukkan ke antrean offline lokal (`co_dashboard_offline_queue`).
- Ketika perangkat kembali online, antrean offline otomatis disinkronkan ke SharePoint List dengan mengambil nomor ID urut online terbaru, sedangkan tanggal pembuatan offline asli tetap dipertahankan dan dicatat sebagai catatan sistem.
- Menambahkan daftar tombstone (`co_dashboard_tombstones`) untuk mencatat aksi penghapusan tiket saat offline, yang kemudian akan otomatis diproses ke SharePoint saat koneksi internet pulih.

---

### 16. Ticket Numbering Consistency

**File:** `app.js`

- Penerapan penomoran tiket yang konsisten dengan format `WCO-YYYY-NNN` (misalnya: `WCO-2026-001`).
- Sistem secara dinamis memindai nomor terbesar dari tiket aktif dan antrean offline sebelum menerbitkan tiket baru, mencegah duplikasi ID meskipun dibuat dalam kondisi offline.

---

### 17. Dropdown Kategori Kendala Terdefinisi

**File:** `index.html`, `app.js`

- Mengubah input teks bebas pada form tambah isu menjadi dropdown dengan kategori kendala tetap untuk standarisasi data:
  - *Rekening belum sesuai*
  - *Masa Kerja lebih dari 5 tahun*
  - *Dokumen Perjanjian Belum Kembali*
  - *Habis Kontrak*
  - *Belum tanda tangan digisign*
  - *Hold Gaji*

---

### 18. Halaman Dashboard Terpisah (PIC Performance & Kategori)

**File:** `index.html`, `styles.css`, `app.js`

- Ditambahkan sistem navigasi halaman menggunakan tab ("Tabel Isu" dan "Dashboard") di bagian atas, dengan default tetap menampilkan Tabel Isu.
- Memindahkan visualisasi beban kerja PIC (PIC Workload Chart) ke halaman Dashboard baru.
- Menambahkan visualisasi baru **Distribusi Kategori Kendala** (Doughnut Chart) menggunakan Chart.js.
- Menambahkan **Tabel Rincian Ringkasan per Kategori** yang menampilkan metrik jumlah Total, Aktif, Done, dan Progress Bar persentase penyelesaian isu secara dinamis.
- 6 Summary Cards dipertahankan di bagian atas agar selalu terlihat di halaman Tabel maupun Dashboard.

---

### 19. Penyempurnaan Spasi Visual Present Mode

**File:** `styles.css`

- Menyembunyikan tab navigasi halaman saat present mode aktif untuk memaksimalkan area layar.
- Menambahkan `padding-top: 64px` pada `.main-content` saat present mode agar 6 Summary Cards memiliki jarak aman dan tidak mepet ke batas atas layar/menutupi tombol exit ✕.
- Menyesuaikan sistem agar admin tetap dapat melakukan update data (mengklik baris tabel dan mengedit detail tiket) langsung saat present mode aktif, sementara viewer tetap dalam mode read-only.

---

### 20. Revitalisasi Floating Bulk Action Bar & Kontras Dropdown

**File:** `styles.css`

- Memperbesar ukuran Floating Bulk Action Bar (padding `18px 28px`, max-width `960px`) dengan tampilan lebih kontras menggunakan gradien biru gelap solid (`#1e3a5f → #0f172a`) dan glow border biru terang (`2px solid #3b82f6`).
- Memperbaiki isu visibilitas dropdown status di bulk action bar. Mengubah style `<option>` dropdown agar menggunakan warna solid (`background-color: #1e293b` dan `color: #f1f5f9`) sehingga teks tetap terbaca dengan jelas di semua OS dan browser (mengatasi bug teks putih di atas latar belakang putih).

---

## File yang Dimodifikasi

| File | Status | Keterangan |
|---|---|---|
| `index.html` | ✅ Diperbarui | Checkbox kolom, floating action bar, modal ringkasan rapat, alert overdue, dropdown kategori kendala, tab navigasi halaman |
| `styles.css` | ✅ Diperbarui | Styling bulk action bar (kontras dropdown & ukuran), media print support, liquid layout, alert overdue, spacing present mode |
| `app.js` | ✅ Diperbarui | Bulk updates, export HTML report, alarm overdue, background sync delta polling, offline queue, tombstones, navigasi halaman (switchPage), render dashboard charts & table rincian kategori |
| `sw.js` | ✅ Diperbarui | Cache `v3`, Network-First untuk local assets |
| `manifest.json` | ✅ Ada | PWA manifest |
| `icon-192.png` | ✅ Ada | Icon PWA 192×192 |
| `icon-512.png` | ✅ Ada | Icon PWA 512×512 |

---

## Status Bug Fix

| No | Bug Dilaporkan / Kebutuhan Keamanan | Status | Catatan |
|---|---|---|---|
| 1 | Passcode popup muncul dan langsung hilang | 🛠️ Siap Diverifikasi | `e.stopPropagation()` ditambahkan untuk mencegah event bubbling. |
| 2 | Klik baris pertama membuka Import Excel | 🛠️ Siap Diverifikasi | XSS escaping + safety purge di localStorage + SW v2 sudah diimplementasikan. |
| 3 | Settings modal muncul tanpa input passcode | 🛠️ Siap Diverifikasi | Sama seperti Bug #2, payload XSS dibersihkan sehingga modal tidak terpicu otomatis. |
| 4 | Present Mode memblokir layar dan tidak bisa kembali | ✅ Terverifikasi sudah fix | Floating exit button, CSS `display: none` pada non-essential sections |
| 5 | Settings bisa diakses user biasa tanpa verifikasi | ✅ Terverifikasi sudah fix | Passcode wajib diinput sebelum masuk settings. |
| 6 | Tombol Present Mode menghalangi header sort | ✅ Terverifikasi sudah fix | Layout padding atas ditingkatkan menjadi 70px pada present mode. |
| 7 | Line Chart menumpuk dan membingungkan | ✅ Terverifikasi sudah fix | Replaced dengan 6 card metrics & horizontal bar chart PIC workload. |
| 8 | Passcode tersimpan polos/plain text | ✅ Terverifikasi sudah fix | Diubah menggunakan SHA-256 hash dengan passcode `pt605foRESTa!`. |
| 9 | Viewer bisa mengedit data secara bebas | ✅ Terverifikasi sudah fix | Implementasi RBAC lengkap (form detail read-only/disabled bagi viewer). |
| 10 | Sesi Admin bertahan selamanya | ✅ Terverifikasi sudah fix | Implementasi Session Timeout 30 menit & auto-resume tracker on reload. |
| 11 | Riwayat aktivitas perubahan tidak tercatat | ✅ Terverifikasi sudah fix | Implementasi Audit Log real-time untuk seluruh penulisan data/admin login. |
| 12 | Tombol exit present mode mepet/menutupi header tabel | ✅ Terverifikasi sudah fix | Diperbaiki dengan padding atas 64px di `.main-content` dan menyembunyikan page navigation. |
| 13 | Dropdown status bulk update tidak terbaca (teks putih di atas background putih) | ✅ Terverifikasi sudah fix | Mengubah `<select>` background menjadi navy solid dan memaksakan `<option>` menggunakan warna gelap yang solid. |

> [!IMPORTANT]
> Sebelum dinyatakan selesai penuh, disarankan melakukan verifikasi manual terhadap seluruh fungsionalitas ini (lihat panduan di bawah).

---

## Panduan Tes Manual untuk Fungsionalitas Baru

Lakukan langkah-langkah berikut di browser:

1. Buka `http://localhost:8000/index.html` (atau GitHub Pages URL)
2. Buka DevTools → Console, jalankan:
   ```js
   // Hapus data localStorage yang mungkin masih tercemar untuk tes bersih
   localStorage.removeItem('co_dashboard_tickets_mock');
   // Unregister SW lama agar v2 langsung aktif
   navigator.serviceWorker.getRegistrations().then(r => r.forEach(sw => sw.unregister()));
   ```
3. Hard refresh halaman: `Ctrl + Shift + R`
4. **Test A (Viewer Mode):** Klik baris mana saja di tabel. Pastikan form detail berstatus `readonly` / `disabled`, tidak ada kolom tambah note, dan tombol di kanan bawah bertuliskan "Unlock Admin Mode".
5. **Test B (Passcode Gate):** Klik tombol "Unlock Admin Mode" atau ikon ⚙️ di pojok kanan atas. Masukkan passcode: **`pt605foRESTa!`**.
6. **Test C (Admin Mode & Audit Logs):** Setelah sukses masuk mode Admin:
   - Tambahkan note baru atau ubah status salah satu isu, klik simpan.
   - Klik ikon ⚙️ untuk membuka panel Settings. Di bagian bawah modal, pastikan **Audit Logs** mencatat seluruh aktivitas Anda secara real-time.
7. **Test D (Present Mode):** Aktifkan switch Present Mode. Pastikan tabel didorong ke bawah sehingga tombol ✕ tidak menutupi header tabel.
8. **Test E (Session Timeout):** Diamkan halaman selama 30 menit atau coba jalankan simulasinya di console untuk melihat otomatisasi log-out admin.
9. **Test F (Bulk Actions):** Centang beberapa tiket di tabel. Pastikan bar aksi massal muncul di bawah. Lakukan update status/PIC secara massal dan verifikasi perubahannya di tabel.
10. **Test G (Meeting Summary & Export):** Klik tombol "Ringkasan Rapat" (Meeting Summary) di bagian atas. Tulis catatan rapat, lalu klik "Ekspor Laporan (HTML)". Buka file hasil unduhan untuk memverifikasi format cetak.
11. **Test H (Offline Creation & Sync):** Matikan koneksi internet (Offline). Buka modal Tambah Isu dan buat tiket baru. Verifikasi tiket baru muncul dengan ID sementara. Nyalakan kembali koneksi internet, lalu verifikasi sinkronisasi otomatis berjalan.
12. **Test I (Dashboard Page):** Klik tab "Dashboard" di navigasi atas. Pastikan PIC Workload Chart ter-render, Doughnut Chart kategori ter-render, dan tabel rincian kategori menampilkan progress bar serta status yang akurat.
13. **Test J (Kategori Dropdown & Bulk Action Contrast):**
    - Buka modal "Tambah Isu Baru" dan pastikan jenis kendala berupa dropdown kategori (bukan input teks).
    - Centang beberapa baris isu, buka dropdown "Status Baru" atau "PIC Baru" di floating bulk action bar, pastikan opsi dropdown dapat dibaca dengan jelas (latar belakang gelap, teks terang).
14. **Test K (Present Mode Spacing):** Aktifkan Present Mode. Pastikan tabs navigasi disembunyikan dan summary cards di bagian atas memiliki jarak (spasi) yang cukup ke batas atas layar.

---

## Tahapan Selanjutnya

### Prioritas Tinggi
- [ ] **Deploy ke GitHub Pages** dan uji di environment production (bukan localhost)
- [ ] **Setup SharePoint List** — buat kolom yang sesuai di SharePoint dan uji koneksi Graph API end-to-end
- [ ] **Registrasi Azure AD App** — daftarkan aplikasi di portal Azure, set redirect URI ke GitHub Pages URL
- [ ] **Validasi Integrasi Azure AD & SharePoint List (End-to-End)**: Uji koneksi live dengan client ID/tenant ID baru.

### Prioritas Menengah
- [ ] **Uji di multiple device** — mobile (Android/iOS), tablet, laptop, dan layar besar presentasi
- [ ] **Uji lintas browser** — Chrome, Edge, Firefox, Safari
- [ ] **Stress test Import Excel** — coba file dengan 100+ baris, cek performa dan akurasi mapping
- [ ] **Optimasi Chart Responsiveness**: Menyesuaikan rendering chart pada layar mobile agar layout dashboard chart tidak melimpah atau rusak.

### Prioritas Rendah
- [ ] Tambahkan unit test sederhana untuk fungsi kritis (`escapeHTML`, `hasSuspiciousContent`)
- [ ] **Dokumentasi Skema Kolom SharePoint**: Panduan langkah demi langkah bagi admin IT untuk membuat SharePoint List dengan nama kolom/field yang sesuai agar self-healing mapping bekerja optimal.

---

## Improvement Baru yang Bisa Diaplikasikan

Berikut adalah beberapa usulan improvement lebih lanjut untuk meningkatkan kolaborasi dan keandalan dashboard:

### 🔐 Keamanan & Integrasi Lanjutan
- **Role-based access via Azure AD Group (M365):** Mengintegrasikan grup keamanan di Azure AD sehingga admin diidentifikasi secara otomatis dari token login M365 (tanpa harus memasukkan passcode `pt605foRESTa!` secara manual).
- **Enkripsi Konfigurasi SharePoint:** Enkripsi konfigurasi client-id/tenant-id di localStorage agar tidak mudah dibaca jika ada perangkat yang tidak terkunci.

### 📊 Fitur Dashboard & Data
- **Filter Berdasarkan Rentang Tanggal (Date Range):** Memungkinkan manajer memfilter isu berdasarkan rentang tanggal dibuat atau target penyelesaian.
- **Kolom Skala Prioritas (High/Medium/Low):** Memberikan penanda visual warna (merah/kuning/hijau) di baris tabel berdasarkan tingkat keparahan isu.
- **Export Ringkasan ke PDF:** Tombol sekali klik untuk mencetak daftar rapat mingguan menjadi laporan PDF yang rapi dengan mengintegrasikan library client-side seperti `html2pdf.js` atau `jsPDF`.
- **Soft Delete / Archiving:** Isu yang sudah "Done" diarsipkan (soft-deleted) setelah 14 hari agar tabel tetap bersih, namun tetap dapat diakses dari tab pencarian arsip.

### 💬 Kolaborasi Real-Time & Notifikasi
- **Notifikasi Overdue Otomatis via Teams / Email:** Menggunakan Power Automate flow di SharePoint untuk mendeteksi tiket yang mendekati/melewati due date dan mengirim alert ke Teams/email PIC.
- **Real-Time Data Sync:** Mengaktifkan sinkronisasi delta polling (setiap 60 detik) ke SharePoint List agar perubahan dari pengguna lain langsung muncul tanpa refresh halaman.
- **IndexedDB untuk Demo Mode:** Mengganti `localStorage` dengan `IndexedDB` agar kapasitas penyimpanan data lokal dapat melebihi batas 5MB.

### 🎨 UX Quick Wins
- **keyboard Shortcuts:** Menambahkan shortcut keyboard seperti `N` untuk mengarahkan fokus ke filter/search, dan `Esc` untuk menutup detail row secara instan.
- **Due Date Warning Color:** Mengubah teks Due Date menjadi warna oranye jika sisa waktu penyelesaian kurang dari 3 hari.

---

## Cara Deploy ke GitHub Pages

1. Push semua file ke repository GitHub (branch `main`, di root `/` or folder `/docs`).
2. Repository settings → Pages → Source: pilih branch dan folder → Save.
3. Akses via `https://<username>.github.io/<repo-name>/`.
4. Tidak perlu server atau backend — semua berjalan 100% client-side.
5. Untuk koneksi SharePoint: daftarkan app di Azure AD → isi Client ID + Tenant ID via ⚙️ Settings (passcode: `pt605foRESTa!`).

> [!TIP]
> Saat deploy ke GitHub Pages, pastikan redirect URI di Azure AD App Registration diisi dengan URL GitHub Pages (`https://<username>.github.io/<repo-name>/`), bukan `http://localhost:8000`.

---

*Terakhir diperbarui: 26 Mei 2026*
