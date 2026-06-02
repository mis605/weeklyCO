// State Management
let appState = {
  tickets: [],
  config: {
    clientId: '',
    tenantId: '',
    siteUrl: '',
    listName: 'Monitoring Kendala Karyawan',
    siteId: '',
    listId: ''
  },
  isDemoMode: true,
  currentUser: null,
  isAdmin: false, // Role-based access control: false = Viewer, true = Admin/Editor
  activeTab: 'all', // 'all', 'overdue', 'escalated', 'done'
  searchQuery: '',
  statusFilter: '',
  picFilter: '',
  kendalaFilter: '',
  activePage: 'table', // 'table' | 'dashboard'
  selectedTicket: null,
  sortField: 'dueDate',
  sortAsc: true
};

const PASSCODE_HASH = 'a2236882e3ddebb22436adbd70382daab4a3bed9e97134f7ce45be70cb662cc2'; // Hash of 'pt605foRESTa!'

// Libraries Reference
let msalInstance = null;
let workloadChart = null;
let kategoriChart = null;
let parsedExcelHeaders = [];
let parsedExcelRows = [];
let pendingBulkAction = null;

// Mock Data for Demo Mode
const MOCK_TICKETS = [
  {
    id: '1',
    ticketId: 'TCK-001',
    employeeId: 'EMP001',
    nama: 'Budi Santoso',
    sourceData: 'ePKWT',
    kendala: 'TTD ePKWT Belum Lengkap',
    detail: 'Employee belum menandatangani dokumen PKWT di halaman 4 dan 5.',
    rootCause: 'Employee belum sempat membaca kontrak detail dan sedang dinas luar kota.',
    solusi: 'Follow up onsite oleh koordinator area pada hari Jumat.',
    pic: 'Koordinator A',
    dueDate: '2026-05-18', // Overdue
    status: 'Overdue',
    progressNotes: '[19 Mei 2026 - Koordinator A]\nEmployee belum hadir ke site.\n\n[20 Mei 2026 - Koordinator A]\nFollow up supervisor area, dijadwalkan tanda tangan besok.',
    managerFeedback: 'Tolong dipercepat sebelum batas akhir payroll minggu ini.'
  },
  {
    id: '2',
    ticketId: 'TCK-002',
    employeeId: 'EMP002',
    nama: 'Sinta Lestari',
    sourceData: 'Payroll',
    kendala: 'Rekening Tidak Sesuai',
    detail: 'Nama di rekening bank berbeda dengan nama yang tertera di eKTP dan system Payroll.',
    rootCause: 'Nama rekening menggunakan nama ibu kandung karyawan.',
    solusi: 'Meminta karyawan membuka rekening baru atas nama sendiri.',
    pic: 'Koordinator B',
    dueDate: '2026-05-24',
    status: 'On Progress',
    progressNotes: '[18 Mei 2026 - Koordinator B]\nWaiting rekening baru dari employee. Karyawan sedang mengajukan ke Bank Mandiri.',
    managerFeedback: ''
  },
  {
    id: '3',
    ticketId: 'TCK-003',
    employeeId: 'EMP003',
    nama: 'Rizky Pratama',
    sourceData: 'HRIS',
    kendala: 'Masa Kerja Hampir 5 Tahun',
    detail: 'Kontrak kerja karyawan akan habis dan memasuki masa kerja 5 tahun, diperlukan persetujuan direksi untuk perpanjangan.',
    rootCause: 'Prosedur birokrasi persetujuan direksi membutuhkan waktu lebih lama.',
    solusi: 'Escalate ke HR Manager untuk approval memo khusus.',
    pic: 'Koordinator A',
    dueDate: '2026-05-25',
    status: 'Escalated',
    progressNotes: '[19 Mei 2026 - Koordinator A]\nWaiting approval HR Manager untuk memo khusus.',
    managerFeedback: 'Sudah saya diskusikan dengan direktur operasional. Sedang di-review.'
  },
  {
    id: '4',
    ticketId: 'TCK-004',
    employeeId: 'EMP004',
    nama: 'Dewi Sartika',
    sourceData: 'Vendor',
    kendala: 'Data KTP Buram',
    detail: 'Scan KTP yang diunggah pecah dan NIK tidak terbaca oleh sistem verifikasi BPJS.',
    rootCause: 'Foto KTP menggunakan kamera HP resolusi rendah.',
    solusi: 'Karyawan diminta mengirimkan foto KTP ulang yang lebih jelas.',
    pic: 'Koordinator C',
    dueDate: '2026-05-15', // Overdue
    status: 'Overdue',
    progressNotes: '[15 Mei 2026 - Koordinator C]\nMenghubungi karyawan via WhatsApp, belum dibaca.\n\n[18 Mei 2026 - Koordinator C]\nKaryawan berjanji mengirimkan ulang malam ini.',
    managerFeedback: 'Jika belum dikirim, hubungi supervisornya.'
  },
  {
    id: '5',
    ticketId: 'TCK-005',
    employeeId: 'EMP005',
    nama: 'Joko Widodo',
    sourceData: 'Payroll',
    kendala: 'Double Input Tunjangan',
    detail: 'Terjadi double entry tunjangan makan pada payroll bulan April.',
    rootCause: 'Kesalahan sistem upload berkas Excel bulanan.',
    solusi: 'Melakukan pemotongan tunjangan pada payroll bulan Mei.',
    pic: 'Koordinator B',
    dueDate: '2026-05-20',
    status: 'Done',
    progressNotes: '[18 Mei 2026 - Koordinator B]\nSudah diinput koreksi minus di system payroll.\n\n[20 Mei 2026 - Koordinator B]\nKoreksi payroll berhasil diaplikasikan dan slip gaji baru sudah diterbitkan.',
    managerFeedback: 'Bagus. Case closed.'
  }
];

// Initialize Application
document.addEventListener('DOMContentLoaded', () => {
  loadConfig();
  initTheme();
  initMSALIfConfigured();
  
  // Set Event Listeners
  document.getElementById('themeToggle').addEventListener('click', toggleTheme);
  document.getElementById('openSettingsBtn').addEventListener('click', (e) => {
    e.stopPropagation(); // Prevent click from bubbling and immediately closing the passcode modal
    openSettingsModal();
  });
  document.getElementById('closeSettingsBtn').addEventListener('click', closeSettingsModal);
  document.getElementById('cancelSettingsBtn').addEventListener('click', closeSettingsModal);
  document.getElementById('saveSettingsBtn').addEventListener('click', saveSettings);
  
  // Passcode Verification Modal event listeners
  document.getElementById('closePasscodeModalBtn').addEventListener('click', closePasscodeModal);
  document.getElementById('cancelPasscodeBtn').addEventListener('click', closePasscodeModal);
  document.getElementById('verifyPasscodeBtn').addEventListener('click', verifyPasscode);
  document.getElementById('passcodeVerificationInput').addEventListener('keydown', (e) => {
    if (e.key === 'Enter') {
      verifyPasscode();
    }
  });
  
  document.getElementById('loginBtn').addEventListener('click', handleLogin);
  document.getElementById('logoutBtn').addEventListener('click', handleLogout);
  document.getElementById('presentModeSwitch').addEventListener('change', togglePresentationMode);
  document.getElementById('exitPresentBtn').addEventListener('click', exitPresentationMode);
  
  document.getElementById('searchBar').addEventListener('input', handleSearch);
  document.getElementById('statusFilter').addEventListener('change', handleFilterChange);
  document.getElementById('picFilter').addEventListener('change', handleFilterChange);
  document.getElementById('kendalaFilter').addEventListener('change', (e) => {
    appState.kendalaFilter = e.target.value;
    renderTable();
  });

  // Page navigation
  document.querySelectorAll('.page-nav-btn').forEach(btn => {
    btn.addEventListener('click', () => {
      const page = btn.dataset.page;
      switchPage(page);
    });
  });
  
  // Tabs click triggers
  document.querySelectorAll('.tab-btn').forEach(btn => {
    btn.addEventListener('click', (e) => {
      document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
      e.target.classList.add('active');
      appState.activeTab = e.target.dataset.tab;
      renderTable();
    });
  });

  // Table Sorting headers
  document.querySelectorAll('#issueTable th[data-sort]').forEach(th => {
    th.addEventListener('click', () => {
      const field = th.dataset.sort;
      if (appState.sortField === field) {
        appState.sortAsc = !appState.sortAsc;
      } else {
        appState.sortField = field;
        appState.sortAsc = true;
      }
      
      // Update sort headers UI
      document.querySelectorAll('#issueTable th').forEach(h => {
        h.textContent = h.textContent.replace(/ [▲▼]/g, '');
      });
      th.textContent += appState.sortAsc ? ' ▲' : ' ▼';
      
      renderTable();
    });
  });

  // Import Modal triggers
  document.getElementById('openImportBtn').addEventListener('click', openImportModal);
  document.getElementById('closeImportBtn').addEventListener('click', closeImportModal);
  
  // Drag and drop for excel import
  const dropZone = document.getElementById('dragDropZone');
  dropZone.addEventListener('click', () => document.getElementById('excelFileInput').click());
  document.getElementById('excelFileInput').addEventListener('change', handleExcelUpload);
  
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('dragover');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('dragover');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('dragover');
    if (e.dataTransfer.files.length) {
      document.getElementById('excelFileInput').files = e.dataTransfer.files;
      handleExcelUpload({ target: { files: e.dataTransfer.files } });
    }
  });

  document.getElementById('runSyncBtn').addEventListener('click', executeBulkSync);

  // Create Issue Modal triggers
  document.getElementById('openCreateBtn').addEventListener('click', openCreateModal);
  document.getElementById('closeCreateModalBtn').addEventListener('click', closeCreateModal);
  document.getElementById('cancelCreateBtn').addEventListener('click', closeCreateModal);
  document.getElementById('saveCreateBtn').addEventListener('click', saveNewTicket);

  // Meeting Summary Modal triggers
  document.getElementById('openSummaryBtn').addEventListener('click', openMeetingSummary);
  document.getElementById('closeSummaryModalBtn').addEventListener('click', closeMeetingSummary);
  document.getElementById('cancelSummaryBtn').addEventListener('click', closeMeetingSummary);
  document.getElementById('printReportBtn').addEventListener('click', () => window.print());
  document.getElementById('exportHtmlBtn').addEventListener('click', exportMeetingSummaryHtml);
  document.getElementById('reportMinutesTextarea').addEventListener('input', (e) => {
    document.getElementById('reportMinutesPrintText').textContent = e.target.value;
  });

  // Overdue Alarm Header click to filter
  document.getElementById('overdueHeaderAlert').addEventListener('click', () => {
    document.querySelectorAll('.tab-btn').forEach(b => b.classList.remove('active'));
    const overdueTabBtn = Array.from(document.querySelectorAll('.tab-btn')).find(b => b.dataset.tab === 'overdue');
    if (overdueTabBtn) overdueTabBtn.classList.add('active');
    appState.activeTab = 'overdue';
    renderTable();
  });

  // Checkbox triggers
  document.getElementById('selectAllTickets').addEventListener('change', (e) => {
    const checked = e.target.checked;
    document.querySelectorAll('.ticket-checkbox').forEach(cb => {
      cb.checked = checked;
    });
    updateBulkActionBar();
  });
  
  document.getElementById('issueTable').addEventListener('change', (e) => {
    if (e.target.classList.contains('ticket-checkbox')) {
      updateBulkActionBar();
    }
  });
  
  // Bulk action triggers
  document.getElementById('applyBulkActionBtn').addEventListener('click', applyBulkAction);
  document.getElementById('deleteBulkBtn').addEventListener('click', deleteBulkTickets);
  document.getElementById('closeBulkBarBtn').addEventListener('click', clearBulkSelection);

  // Global click listener to close dropdowns when clicking outside
  document.addEventListener('click', (e) => {
    // If click is not inside the issue table, close active dropdowns
    const table = document.getElementById('issueTable');
    if (appState.selectedTicket && !table.contains(e.target) && !e.target.closest('.modal-overlay')) {
      closeAllDetailDropdowns();
    }
  });

  // Escape key listener to close modals
  window.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      closePasscodeModal();
      closeSettingsModal();
      closeImportModal();
      closeCreateModal();
      closeMeetingSummary();
    }
  });

  // Modal background overlays close triggers
  document.getElementById('passcodeModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closePasscodeModal();
  });
  document.getElementById('settingsModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeSettingsModal();
  });
  document.getElementById('importModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeImportModal();
  });
  document.getElementById('createIssueModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeCreateModal();
  });
  document.getElementById('meetingSummaryModal').addEventListener('click', (e) => {
    if (e.target === e.currentTarget) closeMeetingSummary();
  });

  // Clear Audit Logs button listener
  document.getElementById('clearAuditLogsBtn').addEventListener('click', clearAuditLogs);

  // Load Initial Tickets (Demo Mode or SharePoint)
  loadInitialData();

  // Load session admin state
  if (sessionStorage.getItem('co_dashboard_admin') === 'true') {
    appState.isAdmin = true;
    updateHeaderAdminState();
    resetIdleTimer();
  }
  initIdleTracker();
  
  // Initialize PWA notifications, auto-sync and sync offline queue if online
  initNotifications();
  initAutoSync();
  if (navigator.onLine) {
    syncOfflineData();
  }

  // Initialize page navigation state (default: Tabel)
  switchPage('table');
});

// Load Config from LocalStorage
function loadConfig() {
  const saved = localStorage.getItem('co_dashboard_config');
  if (saved) {
    appState.config = JSON.parse(saved);
    // Populate form fields
    document.getElementById('clientIdInput').value = appState.config.clientId || '';
    document.getElementById('tenantIdInput').value = appState.config.tenantId || '';
    document.getElementById('siteUrlInput').value = appState.config.siteUrl || '';
    document.getElementById('listNameInput').value = appState.config.listName || 'Monitoring Kendala Karyawan';
    
    if (appState.config.clientId && appState.config.tenantId && appState.config.siteUrl) {
      appState.isDemoMode = false;
    }
  } else {
    appState.isDemoMode = true;
  }
  
  updateHeaderModeBadge();
}

function updateHeaderModeBadge() {
  const badge = document.getElementById('headerModeBadge');
  const loginSection = document.getElementById('loginSection');
  const logoutSection = document.getElementById('logoutSection');
  const userDisplayName = document.getElementById('userDisplayName');
  
  if (appState.isDemoMode) {
    badge.className = 'mode-badge demo';
    badge.innerHTML = '<span class="pulse-dot"></span> Demo Mode (Offline)';
    loginSection.style.display = 'none';
    logoutSection.style.display = 'none';
  } else {
    badge.className = 'mode-badge connected';
    badge.innerHTML = '<span class="pulse-dot"></span> Graph API Mode';
    
    if (appState.currentUser) {
      userDisplayName.textContent = appState.currentUser.name || appState.currentUser.username;
      loginSection.style.display = 'none';
      logoutSection.style.display = 'flex';
    } else {
      loginSection.style.display = 'block';
      logoutSection.style.display = 'none';
    }
  }
}

// Theme management
function initTheme() {
  const theme = localStorage.getItem('co_dashboard_theme') || 'light';
  document.body.setAttribute('data-theme', theme);
  updateThemeToggleIcon(theme);
}

function toggleTheme() {
  const current = document.body.getAttribute('data-theme');
  const next = current === 'dark' ? 'light' : 'dark';
  document.body.setAttribute('data-theme', next);
  localStorage.setItem('co_dashboard_theme', next);
  updateThemeToggleIcon(next);
  
  // Re-render charts to adjust text colors if in dark mode
  if (workloadChart) {
    renderCharts();
  }
}

function updateThemeToggleIcon(theme) {
  const icon = document.getElementById('themeToggle');
  if (theme === 'dark') {
    icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M12 3v1m0 16v1m9-9h-1M4 12H3m15.364-6.364l-.707.707M6.343 17.657l-.707.707m0-12.728l.707.707m11.314 11.314l.707.707M12 5a7 7 0 100 14 7 7 0 000-14z"/></svg>';
  } else {
    icon.innerHTML = '<svg xmlns="http://www.w3.org/2000/svg" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2"><path d="M21 12.79A9 9 0 1111.21 3 7 7 0 0021 12.79z"/></svg>';
  }
}

// MSAL.js Auth Setup
function initMSALIfConfigured() {
  if (appState.isDemoMode) return;
  
  const msalConfig = {
    auth: {
      clientId: appState.config.clientId,
      authority: `https://login.microsoftonline.com/${appState.config.tenantId}`,
      redirectUri: window.location.origin + window.location.pathname
    },
    cache: {
      cacheLocation: 'localStorage',
      storeAuthStateInCookie: true
    }
  };
  
  try {
    msalInstance = new msal.PublicClientApplication(msalConfig);
    
    // Check if account already logged in
    const accounts = msalInstance.getAllAccounts();
    if (accounts.length > 0) {
      msalInstance.setActiveAccount(accounts[0]);
      appState.currentUser = accounts[0];
      updateHeaderModeBadge();
      loadSharePointData();
    }
  } catch (error) {
    console.error('Error initializing MSAL:', error);
    alert('Gagal menginisialisasi Microsoft Authentication. Silakan periksa kembali Client ID & Tenant ID Anda di Settings.');
    appState.isDemoMode = true;
    updateHeaderModeBadge();
  }
}

async function handleLogin() {
  if (!msalInstance) {
    alert('Konfigurasikan Client ID dan Tenant ID terlebih dahulu di Settings!');
    openSettingsModal();
    return;
  }
  
  try {
    const loginResponse = await msalInstance.loginPopup({
      scopes: ['User.Read', 'Sites.ReadWrite.All']
    });
    
    msalInstance.setActiveAccount(loginResponse.account);
    appState.currentUser = loginResponse.account;
    updateHeaderModeBadge();
    
    showToast('Login berhasil!');
    loadSharePointData();
  } catch (error) {
    console.error('Login error:', error);
    alert('Login gagal: ' + error.message);
  }
}

function handleLogout() {
  if (msalInstance) {
    msalInstance.logoutPopup().then(() => {
      appState.currentUser = null;
      appState.tickets = [];
      updateHeaderModeBadge();
      renderTable();
      renderCharts();
      showToast('Logout berhasil');
    }).catch(err => {
      console.error(err);
    });
  }
}

// Get Graph API Access Token
async function getAccessToken() {
  if (appState.isDemoMode) return null;
  if (!msalInstance) return null;
  
  const request = {
    scopes: ['Sites.ReadWrite.All'],
    account: msalInstance.getActiveAccount()
  };
  
  try {
    const response = await msalInstance.acquireTokenSilent(request);
    return response.accessToken;
  } catch (error) {
    console.warn('Acquire token silent failed, trying popup...', error);
    try {
      const response = await msalInstance.acquireTokenPopup(request);
      return response.accessToken;
    } catch (popupError) {
      console.error('Acquire token popup failed:', popupError);
      throw popupError;
    }
  }
}

// SHA-256 helper
async function sha256(message) {
  const msgBuffer = new TextEncoder().encode(message);
  const hashBuffer = await crypto.subtle.digest('SHA-256', msgBuffer);
  const hashArray = Array.from(new Uint8Array(hashBuffer));
  return hashArray.map(b => b.toString(16).padStart(2, '0')).join('');
}

// Passcode Verification Modal Functions
let passcodeTarget = 'unlock';

function openPasscodeModal(target = 'unlock') {
  passcodeTarget = target;
  document.getElementById('passcodeVerificationInput').value = '';
  document.getElementById('passcodeErrorMsg').style.display = 'none';
  document.getElementById('passcodeModal').classList.add('active');
  setTimeout(() => {
    document.getElementById('passcodeVerificationInput').focus();
  }, 100);
}

function closePasscodeModal() {
  document.getElementById('passcodeModal').classList.remove('active');
}

async function verifyPasscode() {
  const code = document.getElementById('passcodeVerificationInput').value;
  const hash = await sha256(code);
  if (hash === PASSCODE_HASH) {
    appState.isAdmin = true;
    sessionStorage.setItem('co_dashboard_admin', 'true');
    resetIdleTimer();
    closePasscodeModal();
    renderTable(); // Re-render table in admin (editable) mode
    updateHeaderAdminState();
    addAuditLog('VERIFY_ADMIN', 'Membuka mode administrator');
    
    if (passcodeTarget === 'settings') {
      openSettingsModalDirect();
    } else if (passcodeTarget === 'import') {
      openImportModal();
    } else if (passcodeTarget === 'bulk') {
      showToast('Mode Admin Terbuka');
      if (pendingBulkAction) {
        if (pendingBulkAction.type === 'update') {
          applyBulkAction();
        } else if (pendingBulkAction.type === 'delete') {
          deleteBulkTickets();
        }
        pendingBulkAction = null;
      }
    } else {
      showToast('Mode Admin Terbuka');
    }
  } else {
    document.getElementById('passcodeErrorMsg').style.display = 'block';
    addAuditLog('VERIFY_FAILED', 'Gagal verifikasi: passcode salah');
  }
}

function openSettingsModalDirect() {
  document.getElementById('settingsModal').classList.add('active');
  renderAuditLogs();
}

// Settings Modal with Passcode check
function openSettingsModal() {
  if (appState.isAdmin) {
    openSettingsModalDirect();
  } else {
    openPasscodeModal('settings');
  }
}

function closeSettingsModal() {
  document.getElementById('settingsModal').classList.remove('active');
}

// Audit Log Logic
function addAuditLog(action, details) {
  const logs = JSON.parse(localStorage.getItem('co_dashboard_audit_logs') || '[]');
  const user = appState.currentUser ? appState.currentUser.name : (appState.isAdmin ? 'Admin' : 'System/Viewer');
  const logEntry = {
    timestamp: new Date().toISOString(),
    user: user,
    action: action,
    details: details
  };
  logs.unshift(logEntry);
  if (logs.length > 200) logs.pop();
  localStorage.setItem('co_dashboard_audit_logs', JSON.stringify(logs));
  console.log('[Audit Log]', logEntry);
}

function renderAuditLogs() {
  const container = document.getElementById('auditLogsContainer');
  if (!container) return;
  
  const logs = JSON.parse(localStorage.getItem('co_dashboard_audit_logs') || '[]');
  if (logs.length === 0) {
    container.innerHTML = '<div style="color: var(--text-light); text-align: center; padding: 12px 0;">Belum ada log aktivitas.</div>';
    return;
  }
  
  container.innerHTML = logs.map(log => {
    const time = new Date(log.timestamp).toLocaleString('id-ID', { hour12: false });
    return `<div style="line-height: 1.4; border-bottom: 1px dashed var(--border-color); padding-bottom: 4px; margin-bottom: 4px;">
      <span style="color: var(--primary); font-weight: bold;">[${time}]</span> 
      <span style="color: var(--text-main); font-weight: 600;">${escapeHTML(log.user)}</span>: 
      <span style="color: var(--text-muted); font-weight: 500;">${escapeHTML(log.action)}</span> - 
      <span>${escapeHTML(log.details)}</span>
    </div>`;
  }).join('');
}

function clearAuditLogs() {
  localStorage.setItem('co_dashboard_audit_logs', '[]');
  renderAuditLogs();
  addAuditLog('CLEAR_LOGS', 'Membersihkan audit logs');
}

// Session Timeout & Idle Tracking
let idleTimer = null;
const TIMEOUT_PERIOD = 30 * 60 * 1000; // 30 minutes in milliseconds

function resetIdleTimer() {
  if (!appState.isAdmin) return;
  clearTimeout(idleTimer);
  idleTimer = setTimeout(handleSessionTimeout, TIMEOUT_PERIOD);
}

function handleSessionTimeout() {
  if (!appState.isAdmin) return;
  appState.isAdmin = false;
  sessionStorage.removeItem('co_dashboard_admin');
  
  closePasscodeModal();
  closeSettingsModal();
  closeImportModal();
  closeAllDetailDropdowns();
  
  renderTable();
  updateHeaderAdminState();
  
  showToast('Sesi admin berakhir karena tidak ada aktivitas.');
  addAuditLog('SESSION_TIMEOUT', 'Sesi admin berakhir karena idle');
}

function initIdleTracker() {
  const events = ['mousedown', 'mousemove', 'keypress', 'scroll', 'touchstart'];
  events.forEach(name => {
    document.addEventListener(name, resetIdleTimer, true);
  });
}

function updateHeaderAdminState() {
  const roleBadge = document.getElementById('roleBadge');
  if (roleBadge) {
    if (appState.isAdmin) {
      roleBadge.textContent = 'Admin Mode';
      roleBadge.className = 'mode-badge admin-role';
    } else {
      roleBadge.textContent = 'Viewer Mode';
      roleBadge.className = 'mode-badge viewer-role';
    }
  }
}

function saveSettings() {
  if (!appState.isAdmin) {
    alert('Akses ditolak: Anda harus berada dalam Mode Admin.');
    return;
  }
  const clientId = document.getElementById('clientIdInput').value.trim();
  const tenantId = document.getElementById('tenantIdInput').value.trim();
  const siteUrl = document.getElementById('siteUrlInput').value.trim();
  const listName = document.getElementById('listNameInput').value.trim();
  
  appState.config = { clientId, tenantId, siteUrl, listName, siteId: '', listId: '' };
  
  if (clientId && tenantId && siteUrl) {
    appState.isDemoMode = false;
  } else {
    appState.isDemoMode = true;
  }
  
  localStorage.setItem('co_dashboard_config', JSON.stringify(appState.config));
  closeSettingsModal();
  addAuditLog('SAVE_SETTINGS', 'Memperbarui konfigurasi SharePoint/Azure AD');
  
  showToast('Pengaturan disimpan. Memuat ulang...');
  
  // Reinitialize MSAL and reload data
  if (!appState.isDemoMode) {
    initMSALIfConfigured();
    if (appState.currentUser) {
      loadSharePointData();
    } else {
      handleLogin();
    }
  } else {
    appState.currentUser = null;
    updateHeaderModeBadge();
    loadInitialData();
  }
}

// XSS safety check for cached data strings
function hasSuspiciousContent(str) {
  if (!str) return false;
  const lower = str.toLowerCase();
  return [
    '<img', '<script', '<iframe', '<svg', '<object', '<embed',
    'onerror', 'onload', 'onclick', 'onmouseover',
    'javascript:', 'vbscript:'
  ].some(pattern => lower.includes(pattern));
}

// Purge any localStorage keys known to hold user data if suspicious content is found
function purgeCorruptedLocalStorage() {
  const keys = ['co_dashboard_tickets_mock'];
  keys.forEach(key => {
    const val = localStorage.getItem(key);
    if (val && hasSuspiciousContent(val)) {
      console.warn('[Security] Purging corrupted localStorage key:', key);
      localStorage.removeItem(key);
    }
  });
}

// Data loading manager
function loadInitialData() {
  // Always run safety purge on every load
  purgeCorruptedLocalStorage();
  
  if (appState.isDemoMode) {
    // Load from local storage cache, if empty load mock
    let cached = localStorage.getItem('co_dashboard_tickets_mock');
    if (cached) {
      try {
        appState.tickets = JSON.parse(cached);
      } catch (e) {
        console.warn('[Data] Failed to parse cached tickets, resetting to mock data.');
        localStorage.removeItem('co_dashboard_tickets_mock');
        appState.tickets = JSON.parse(JSON.stringify(MOCK_TICKETS));
        localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
      }
    } else {
      appState.tickets = JSON.parse(JSON.stringify(MOCK_TICKETS));
      localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
    }
    
    // Auto populate filters based on tickets
    populatePICFilter();
    renderTable();
    renderCharts();
  } else {
    if (appState.currentUser) {
      loadSharePointData();
    } else {
      updateHeaderModeBadge();
      appState.tickets = [...MOCK_TICKETS];
      populatePICFilter();
      renderTable();
      renderCharts();
    }
  }
}

// SharePoint / Graph API Data Pull
async function loadSharePointData() {
  document.getElementById('loadingIndicator').style.display = 'block';
  
  try {
    const token = await getAccessToken();
    if (!token) return;
    
    // 1. Resolve Site ID
    if (!appState.config.siteId) {
      const siteUrlObj = new URL(appState.config.siteUrl);
      const hostName = siteUrlObj.hostname;
      const sitePath = siteUrlObj.pathname.substring(1);
      
      const siteRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${hostName}:/${sitePath}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!siteRes.ok) throw new Error('Gagal meresolusi Site URL di SharePoint.');
      const siteData = await siteRes.json();
      appState.config.siteId = siteData.id;
    }
    
    // 2. Resolve List ID
    if (!appState.config.listId) {
      const listRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listName}`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (!listRes.ok) throw new Error(`List "${appState.config.listName}" tidak ditemukan di SharePoint.`);
      const listData = await listRes.json();
      appState.config.listId = listData.id;
      
      localStorage.setItem('co_dashboard_config', JSON.stringify(appState.config));
    }
    
    // 3. Fetch Items
    const itemsRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items?$expand=fields&$top=5000`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (!itemsRes.ok) throw new Error('Gagal memuat item dari SharePoint List.');
    const itemsData = await itemsRes.json();
    
    // 4. Map to Model (Self-Healing)
    appState.tickets = itemsData.value.map(item => mapSharePointItemToModel(item));
    
    populatePICFilter();
    renderTable();
    renderCharts();
    
  } catch (error) {
    console.error('SharePoint Load Error:', error);
    alert('Gagal mengambil data dari SharePoint: ' + error.message + '\n\nAplikasi kembali berjalan di Demo Mode.');
    appState.isDemoMode = true;
    updateHeaderModeBadge();
    loadInitialData();
  } finally {
    document.getElementById('loadingIndicator').style.display = 'none';
  }
}

// Self-healing SharePoint list field mapping
function mapSharePointItemToModel(spItem) {
  const fields = spItem.fields || {};
  const findValue = (possibleKeys) => {
    for (const key of possibleKeys) {
      if (fields[key] !== undefined) return fields[key];
    }
    return '';
  };
  
  let picValue = '';
  const picField = findValue(['PIC', 'Koordinator', 'PICLookupId']);
  if (picField) {
    if (typeof picField === 'object') {
      picValue = picField.LookupValue || picField.Email || picField.displayName || '';
    } else {
      picValue = picField;
    }
  }
  
  return {
    id: spItem.id,
    ticketId: findValue(['Title', 'TicketID', 'Ticket_x0020_ID', 'id']),
    employeeId: findValue(['EmployeeID', 'Employee_x0020_ID', 'NIK', 'Employee_ID']),
    nama: findValue(['NamaKaryawan', 'Nama_x0020_Karyawan', 'Nama_Karyawan', 'Nama']),
    sourceData: findValue(['SourceData', 'Source_x0020_Data', 'Source_Data', 'Source']),
    kendala: findValue(['JenisKendala', 'Jenis_x0020_Kendala', 'Jenis_Kendala', 'Kendala']),
    detail: findValue(['DetailKendala', 'Detail_x0020_Kendala', 'Detail_Kendala', 'Detail']),
    rootCause: findValue(['RootCause', 'Root_x0020_Cause', 'Penyebab']),
    solusi: findValue(['Solusi', 'ActionPlan', 'Action_Plan']),
    pic: picValue,
    dueDate: findValue(['DueDate', 'Due_x0020_Date', 'Target_Selesai', 'TargetSelesai']) ? findValue(['DueDate', 'Due_x0020_Date', 'Target_Selesai', 'TargetSelesai']).substring(0, 10) : '',
    status: findValue(['Status']) || 'Open',
    progressNotes: findValue(['ProgressNotes', 'Progress_x0020_Notes', 'HistoryNotes', 'Notes']),
    managerFeedback: findValue(['ManagerFeedback', 'Manager_x0020_Feedback', 'Feedback'])
  };
}

// Populate PIC Filter choices
function populatePICFilter() {
  const select = document.getElementById('picFilter');
  const currentValue = select.value;
  select.innerHTML = '<option value="">All PIC</option>';
  
  const pics = [...new Set(appState.tickets.map(t => t.pic).filter(Boolean))].sort();
  pics.forEach(pic => {
    const opt = document.createElement('option');
    opt.value = pic;
    opt.textContent = pic;
    select.appendChild(opt);
  });
  
  select.value = currentValue;
}

// Render Liquid Issue Table with Inline Accordion rows
function renderTable() {
  const tbody = document.getElementById('ticketTable');
  tbody.innerHTML = '';
  
  // Save currently selected ticket ID to reopen if necessary
  const activeSelectedId = appState.selectedTicket ? appState.selectedTicket.id : null;
  
  // 1. Filter Tickets
  let filtered = appState.tickets.filter(ticket => {
    const searchString = `${ticket.nama} ${ticket.employeeId} ${ticket.kendala} ${ticket.ticketId} ${ticket.pic}`.toLowerCase();
    if (appState.searchQuery && !searchString.includes(appState.searchQuery.toLowerCase())) {
      return false;
    }
    
    if (appState.statusFilter && ticket.status !== appState.statusFilter) {
      return false;
    }
    
    if (appState.picFilter && ticket.pic !== appState.picFilter) {
      return false;
    }

    if (appState.kendalaFilter && ticket.kendala !== appState.kendalaFilter) {
      return false;
    }
    
    const today = new Date().toISOString().substring(0, 10);
    const isOverdue = ticket.status !== 'Done' && ticket.dueDate && ticket.dueDate < today;
    
    if (appState.activeTab === 'overdue') {
      return isOverdue || ticket.status === 'Overdue';
    } else if (appState.activeTab === 'escalated') {
      return ticket.status === 'Escalated';
    } else if (appState.activeTab === 'done') {
      return ticket.status === 'Done';
    } else { // 'all' - Active issues (not Done)
      return ticket.status !== 'Done';
    }
  });
  
  // 2. Sort Tickets
  filtered.sort((a, b) => {
    let valA = a[appState.sortField] || '';
    let valB = b[appState.sortField] || '';
    if (valA < valB) return appState.sortAsc ? -1 : 1;
    if (valA > valB) return appState.sortAsc ? 1 : -1;
    return 0;
  });
  
  // 3. Render rows
  filtered.forEach(ticket => {
    // 3a. Create Master Row
    const trMaster = document.createElement('tr');
    trMaster.className = 'master-row';
    trMaster.dataset.id = ticket.id;
    
    const isSelected = activeSelectedId === ticket.id;
    if (isSelected) {
      trMaster.classList.add('selected');
    }
    
    const today = new Date().toISOString().substring(0, 10);
    let statusClass = ticket.status.toLowerCase().replace(/\s/g, '');
    let displayStatus = ticket.status;
    if (ticket.status !== 'Done' && ticket.dueDate && ticket.dueDate < today) {
      statusClass = 'overdue';
      displayStatus = 'Overdue';
    }
    
    trMaster.innerHTML = `
      <td style="text-align: center;" onclick="event.stopPropagation()">
        <input type="checkbox" class="ticket-checkbox" data-id="${ticket.id}">
      </td>
      <td style="font-weight: 600;">${escapeHTML(ticket.ticketId || ('TCK-' + String(ticket.id).padStart(3, '0')))}</td>
      <td>${escapeHTML(ticket.employeeId || '-')}</td>
      <td style="font-weight: 500;">${escapeHTML(ticket.nama)}</td>
      <td title="${escapeHTML(ticket.detail || '')}">${escapeHTML(ticket.kendala)}</td>
      <td>${ticket.pic ? escapeHTML(ticket.pic) : '<span style="color: var(--text-light); font-style: italic;">Unassigned</span>'}</td>
      <td class="${ticket.status !== 'Done' && ticket.dueDate && ticket.dueDate < today ? 'overdue-warning-cell' : ''}" style="white-space: nowrap; font-family: monospace;">${ticket.dueDate ? escapeHTML(formatDateString(ticket.dueDate)) : '-'}</td>
      <td>
        <span class="badge badge-${statusClass}">
          ${escapeHTML(displayStatus)}
        </span>
      </td>
    `;
    
    // 3b. Create Collapsible Detail Dropdown Row (directly follows master row)
    const trDetail = document.createElement('tr');
    trDetail.className = 'detail-row';
    trDetail.id = `detail-row-${ticket.id}`;
    if (isSelected) {
      trDetail.classList.add('active');
    }
    
    const adminAttrText = appState.isAdmin ? '' : 'readonly';
    const adminAttrSelect = appState.isAdmin ? '' : 'disabled';
    const adminNoteText = appState.isAdmin ? 'placeholder="Tulis progress terbaru..."' : 'disabled placeholder="Mode Viewer: Buka Mode Admin untuk menambah note..."';

    trDetail.innerHTML = `
      <td colspan="8" class="detail-cell">
        <div class="detail-dropdown-content" id="detail-content-${ticket.id}">
          <div class="detail-dropdown-grid">
            
            <!-- Read-only metadata columns -->
            <div class="field">
              <label>Penyebab (Root Cause)</label>
              <textarea id="edit-rootcause-${ticket.id}" rows="2" placeholder="Sebutkan akar penyebab kendala..." ${adminAttrText}>${escapeHTML(ticket.rootCause || '')}</textarea>
            </div>
            <div class="field">
              <label>Solusi (Action Plan)</label>
              <textarea id="edit-solusi-${ticket.id}" rows="2" placeholder="Rencana tindakan penyelesaian..." ${adminAttrText}>${escapeHTML(ticket.solusi || '')}</textarea>
            </div>
            <div class="field">
              <label>Manager Feedback</label>
              <textarea id="edit-feedback-${ticket.id}" rows="2" placeholder="Feedback atau instruksi manager..." ${adminAttrText}>${escapeHTML(ticket.managerFeedback || '')}</textarea>
            </div>

            <div class="field">
              <label>PIC / Koordinator</label>
              <input type="text" id="edit-pic-${ticket.id}" value="${escapeHTML(ticket.pic || '')}" placeholder="Nama PIC" ${adminAttrText}>
            </div>
            <div class="field">
              <label>Due Date</label>
              <input type="date" id="edit-duedate-${ticket.id}" value="${escapeHTML(ticket.dueDate || '')}" ${adminAttrSelect}>
            </div>
            <div class="field">
              <label>Status</label>
              <select id="edit-status-${ticket.id}" ${adminAttrSelect}>
                <option ${ticket.status === 'Open' ? 'selected' : ''}>Open</option>
                <option ${ticket.status === 'On Progress' ? 'selected' : ''}>On Progress</option>
                <option ${ticket.status === 'Waiting Employee' ? 'selected' : ''}>Waiting Employee</option>
                <option ${ticket.status === 'Waiting Vendor' ? 'selected' : ''}>Waiting Vendor</option>
                <option ${ticket.status === 'Escalated' ? 'selected' : ''}>Escalated</option>
                <option ${ticket.status === 'Overdue' ? 'selected' : ''}>Overdue</option>
                <option ${ticket.status === 'Done' ? 'selected' : ''}>Done</option>
              </select>
            </div>

            <!-- Notes Section -->
            <div class="field two-thirds">
              <label>Progress Notes (History Log)</label>
              <div class="notes-container" id="notes-timeline-${ticket.id}">
                <!-- Rendered dynamically -->
              </div>
            </div>
            <div class="field">
              <label>Tambah Progress Note Baru</label>
              <textarea id="new-note-text-${ticket.id}" rows="2" ${adminNoteText}></textarea>
              ${appState.isAdmin ? `
              <button class="btn btn-secondary" onclick="appendInlineProgressNote('${ticket.id}')" style="margin-top: 8px; font-size: 12px; justify-content: center; padding: 6px;">
                Tambah Note
              </button>
              ` : ''}
            </div>
          </div>

          <div class="inline-form-actions">
            <span style="margin-right: auto; font-size: 12px; color: var(--text-light); align-self: center;">
              Source: ${escapeHTML(ticket.sourceData || 'Excel')} | NIK: ${escapeHTML(ticket.employeeId || '-')}
            </span>
            <button class="btn btn-secondary" onclick="closeAllDetailDropdowns()" style="font-size: 13px;">Batal</button>
            ${appState.isAdmin ? `
            <button class="btn btn-primary" onclick="saveInlineTicket('${ticket.id}')" style="font-size: 13px;">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 4px;"><path d="M19 21H5a2 2 0 01-2-2V5a2 2 0 012-2h11l5 5v11a2 2 0 01-2 2z"/><polyline points="17 21 17 13 7 13 7 21"/><polyline points="7 3 7 8 15 8"/></svg>
              Simpan Update
            </button>
            ` : `
            <button class="btn btn-primary" onclick="openPasscodeModal('unlock')" style="font-size: 13px;">
              <svg xmlns="http://www.w3.org/2000/svg" width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" style="margin-right: 4px;"><rect x="3" y="11" width="18" height="11" rx="2" ry="2"></rect><path d="M7 11V7a5 5 0 0 1 10 0v4"></path></svg>
              Unlock Admin Mode
            </button>
            `}
          </div>
        </div>
      </td>
    `;
    
    // Add click event for toggle selection
    trMaster.onclick = (e) => {
      e.stopPropagation(); // prevent global click dismissing
      toggleDetailDropdown(ticket.id);
    };
    
    tbody.appendChild(trMaster);
    tbody.appendChild(trDetail);
    
    // If selected, immediately render timeline notes
    if (isSelected) {
      renderInlineNotes(ticket.id, ticket.progressNotes);
    }
  });
  
  if (filtered.length === 0) {
    tbody.innerHTML = `<tr><td colspan="8" style="text-align: center; color: var(--text-light); padding: 40px; font-style: italic;">Tidak ada isu yang cocok dengan filter aktif.</td></tr>`;
  }
}

// Collapsible Inline Table Accordion Toggles
function toggleDetailDropdown(ticketId) {
  const masterRow = document.querySelector(`tr.master-row[data-id="${ticketId}"]`);
  const detailRow = document.getElementById(`detail-row-${ticketId}`);
  
  if (!masterRow || !detailRow) return;
  
  const isCurrentlyActive = detailRow.classList.contains('active');
  
  // Collapse any other open row
  closeAllDetailDropdowns();
  
  if (!isCurrentlyActive) {
    // Open this dropdown
    masterRow.classList.add('selected');
    detailRow.classList.add('active');
    
    appState.selectedTicket = appState.tickets.find(t => t.id === ticketId);
    
    // Render the timeline notes inside the active row
    renderInlineNotes(ticketId, appState.selectedTicket.progressNotes);
  } else {
    appState.selectedTicket = null;
  }
}

function closeAllDetailDropdowns() {
  document.querySelectorAll('tr.master-row').forEach(r => r.classList.remove('selected'));
  document.querySelectorAll('tr.detail-row').forEach(r => r.classList.remove('active'));
  appState.selectedTicket = null;
}

// Render notes list inside the inline dropdown cell
function renderInlineNotes(ticketId, notesStr) {
  const container = document.getElementById(`notes-timeline-${ticketId}`);
  if (!container) return;
  
  container.innerHTML = '';
  
  if (!notesStr || !notesStr.trim()) {
    container.innerHTML = '<div class="no-notes">Belum ada progress note.</div>';
    return;
  }
  
  const items = notesStr.split(/\n\n+/);
  items.forEach(item => {
    if (!item.trim()) return;
    const lines = item.split('\n');
    const headerLine = lines[0];
    const bodyContent = lines.slice(1).join('\n');
    
    const noteDiv = document.createElement('div');
    noteDiv.className = 'note-item';
    
    if (headerLine.startsWith('[') && headerLine.includes(']')) {
      const meta = headerLine.replace(/[\[\]]/g, '');
      noteDiv.innerHTML = `
        <div class="note-meta">${escapeHTML(meta)}</div>
        <div class="note-body">${escapeHTML(bodyContent || '')}</div>
      `;
    } else {
      noteDiv.innerHTML = `<div class="note-body">${escapeHTML(item)}</div>`;
    }
    container.appendChild(noteDiv);
  });
  container.scrollTop = container.scrollHeight;
}

// Append new progress note inside detailed row
async function appendInlineProgressNote(ticketId) {
  if (!appState.isAdmin) {
    alert('Akses ditolak: Anda harus berada dalam Mode Admin.');
    return;
  }

  const ticket = appState.tickets.find(t => t.id === ticketId);
  if (!ticket) return;
  
  const textInput = document.getElementById(`new-note-text-${ticketId}`);
  const noteContent = textInput.value.trim();
  if (!noteContent) return;
  
  const dateObj = new Date();
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  const timestamp = `${dateObj.getDate()} ${months[dateObj.getMonth()]} ${dateObj.getFullYear()}`;
  
  let userSignature = 'User';
  if (!appState.isDemoMode && appState.currentUser) {
    userSignature = appState.currentUser.name || appState.currentUser.username.split('@')[0];
  } else if (ticket.pic) {
    userSignature = ticket.pic;
  }
  
  const newNoteHeader = `[${timestamp} - ${userSignature}]`;
  const appendedString = `${newNoteHeader}\n${noteContent}`;
  
  let updatedNotes = ticket.progressNotes || '';
  if (updatedNotes.trim()) {
    updatedNotes = `${updatedNotes}\n\n${appendedString}`;
  } else {
    updatedNotes = appendedString;
  }
  
  try {
    if (appState.isDemoMode) {
      ticket.progressNotes = updatedNotes;
      localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
      renderInlineNotes(ticketId, updatedNotes);
      textInput.value = '';
      showToast('Progress note berhasil ditambahkan!');
    } else {
      // SharePoint Graph update
      await updateSharePointListItemFields(ticketId, {
        ProgressNotes: updatedNotes
      });
      
      ticket.progressNotes = updatedNotes;
      renderInlineNotes(ticketId, updatedNotes);
      textInput.value = '';
      showToast('Progress note disinkronkan ke SharePoint!');
    }
    
    addAuditLog('ADD_NOTE', `Menambahkan progress note pada tiket ${ticket.ticketId || ('TCK-' + String(ticketId).padStart(3, '0'))}: "${noteContent}"`);
  } catch (error) {
    console.error('Note Append Failed:', error);
    alert('Gagal menambahkan note: ' + error.message);
  }
}

// Save Inline fields details
async function saveInlineTicket(ticketId) {
  if (!appState.isAdmin) {
    alert('Akses ditolak: Anda harus berada dalam Mode Admin.');
    return;
  }

  const ticket = appState.tickets.find(t => t.id === ticketId);
  if (!ticket) return;
  
  const pic = document.getElementById(`edit-pic-${ticketId}`).value.trim();
  const dueDate = document.getElementById(`edit-duedate-${ticketId}`).value;
  const status = document.getElementById(`edit-status-${ticketId}`).value;
  const rootCause = document.getElementById(`edit-rootcause-${ticketId}`).value.trim();
  const solusi = document.getElementById(`edit-solusi-${ticketId}`).value.trim();
  const managerFeedback = document.getElementById(`edit-feedback-${ticketId}`).value.trim();
  
  const updatedTicket = {
    ...ticket,
    pic,
    dueDate,
    status,
    rootCause,
    solusi,
    managerFeedback
  };
  
  try {
    if (appState.isDemoMode) {
      const idx = appState.tickets.findIndex(t => t.id === ticketId);
      if (idx !== -1) {
        appState.tickets[idx] = updatedTicket;
      }
      localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
      
      closeAllDetailDropdowns();
      populatePICFilter();
      renderTable();
      renderCharts();
      showToast('Detail ticket diperbarui!');
    } else {
      // Graph API fields resolution
      const fieldsPayload = {};
      const token = await getAccessToken();
      const rawRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items/${ticketId}?$expand=fields`, {
        headers: { Authorization: `Bearer ${token}` }
      });
      
      if (rawRes.ok) {
        const rawItem = await rawRes.json();
        const rawFields = rawItem.fields || {};
        const mapAndAdd = (possibleKeys, value) => {
          for (const k of possibleKeys) {
            if (rawFields[k] !== undefined) {
              fieldsPayload[k] = value;
              return;
            }
          }
          fieldsPayload[possibleKeys[0]] = value;
        };
        
        mapAndAdd(['PIC', 'Koordinator'], pic);
        mapAndAdd(['DueDate', 'Due_x0020_Date', 'TargetSelesai', 'Target_Selesai'], dueDate ? new Date(dueDate).toISOString() : null);
        mapAndAdd(['Status'], status);
        mapAndAdd(['RootCause', 'Root_x0020_Cause', 'Penyebab'], rootCause);
        mapAndAdd(['Solusi', 'ActionPlan', 'Action_Plan'], solusi);
        mapAndAdd(['ManagerFeedback', 'Manager_x0020_Feedback', 'Feedback'], managerFeedback);
      } else {
        // Standalone fallback
        fieldsPayload['PIC'] = pic;
        fieldsPayload['Due_x0020_Date'] = dueDate ? new Date(dueDate).toISOString() : null;
        fieldsPayload['Status'] = status;
        fieldsPayload['Root_x0020_Cause'] = rootCause;
        fieldsPayload['Solusi'] = solusi;
        fieldsPayload['Manager_x0020_Feedback'] = managerFeedback;
      }
      
      await updateSharePointListItemFields(ticketId, fieldsPayload);
      
      const idx = appState.tickets.findIndex(t => t.id === ticketId);
      if (idx !== -1) {
        appState.tickets[idx] = updatedTicket;
      }
      
      closeAllDetailDropdowns();
      populatePICFilter();
      renderTable();
      renderCharts();
      showToast('Perubahan disinkronkan ke SharePoint!');
    }
    
    addAuditLog('UPDATE_TICKET', `Memperbarui tiket ${updatedTicket.ticketId || ('TCK-' + String(ticketId).padStart(3, '0'))} (${updatedTicket.nama}): Status=${status}, PIC=${pic}`);
  } catch (error) {
    console.error('Save ticket failed:', error);
    alert('Gagal memperbarui ticket: ' + error.message);
  }
}

// Date formatter utility
function formatDateString(dateStr) {
  if (!dateStr) return '';
  const date = new Date(dateStr);
  if (isNaN(date.getTime())) return dateStr;
  
  const months = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];
  return `${date.getDate()} ${months[date.getMonth()]} ${date.getFullYear()}`;
}

// HTML escaping utility for security (preventing XSS)
function escapeHTML(str) {
  if (!str) return '';
  return String(str)
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#039;');
}

// Graph API helper operations
async function updateSharePointListItemFields(itemId, fields) {
  const token = await getAccessToken();
  if (!token) throw new Error('Unauthenticated');
  
  const url = `https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items/${itemId}/fields`;
  const response = await fetch(url, {
    method: 'PATCH',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(fields)
  });
  
  if (!response.ok) {
    const errData = await response.json();
    throw new Error(errData.error?.message || 'Gagal update data.');
  }
  return await response.json();
}

async function createSharePointListItem(fields) {
  const token = await getAccessToken();
  if (!token) throw new Error('Unauthenticated');
  
  const url = `https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items`;
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${token}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ fields })
  });
  
  if (!response.ok) {
    const errData = await response.json();
    throw new Error(errData.error?.message || 'Gagal membuat item baru.');
  }
  return await response.json();
}

// Render Dashboard Analytics (6 metrics cards & PIC workload bar chart)
function renderCharts() {
  // 1. Calculate active counts
  let totalCount = appState.tickets.length;
  let openCount = 0;
  let progressCount = 0;
  let escalatedCount = 0;
  let overdueCount = 0;
  let doneCount = 0;
  
  const today = new Date().toISOString().substring(0, 10);
  
  appState.tickets.forEach(t => {
    const isOverdue = t.status !== 'Done' && t.dueDate && t.dueDate < today;
    if (t.status === 'Done') {
      doneCount++;
    } else if (isOverdue || t.status === 'Overdue') {
      overdueCount++;
    } else if (t.status === 'Escalated') {
      escalatedCount++;
    } else if (t.status === 'On Progress' || t.status === 'Waiting Employee' || t.status === 'Waiting Vendor') {
      progressCount++;
    } else {
      openCount++;
    }
  });
  
  // Update DOM metric elements
  const elTotal = document.getElementById('count-total');
  const elOpen = document.getElementById('count-open');
  const elProgress = document.getElementById('count-progress');
  const elEscalated = document.getElementById('count-escalated');
  const elOverdue = document.getElementById('count-overdue');
  const elDone = document.getElementById('count-done');
  
  if (elTotal) elTotal.textContent = totalCount;
  if (elOpen) elOpen.textContent = openCount;
  if (elProgress) elProgress.textContent = progressCount;
  if (elEscalated) elEscalated.textContent = escalatedCount;
  if (elOverdue) elOverdue.textContent = overdueCount;
  if (elDone) elDone.textContent = doneCount;
  
  checkAndTriggerOverdueAlerts(overdueCount);

  // 2. If user is on Dashboard page, re-render it
  if (appState.activePage === 'dashboard') {
    renderDashboardPage();
  }
}

// Toolbar Handlers
function handleSearch(e) {
  appState.searchQuery = e.target.value;
  renderTable();
}

function handleFilterChange() {
  appState.statusFilter = document.getElementById('statusFilter').value;
  appState.picFilter = document.getElementById('picFilter').value;
  renderTable();
}

// Present mode toggling without locking layout overlays
function togglePresentationMode(e) {
  const active = e.target.checked;
  
  if (active) {
    document.body.classList.add('present-active');
  } else {
    document.body.classList.remove('present-active');
  }
  
  closeAllDetailDropdowns();
  renderTable();
}

function exitPresentationMode() {
  document.getElementById('presentModeSwitch').checked = false;
  document.body.classList.remove('present-active');
  
  closeAllDetailDropdowns();
  renderTable();
}

// Import Modal
function openImportModal() {
  if (!appState.isAdmin) {
    openPasscodeModal('import');
    return;
  }
  document.getElementById('importModal').classList.add('active');
  resetImportState();
}

function closeImportModal() {
  document.getElementById('importModal').classList.remove('active');
}

function resetImportState() {
  parsedExcelHeaders = [];
  parsedExcelRows = [];
  document.getElementById('excelFileInput').value = '';
  document.getElementById('dragDropText').textContent = 'Pilih atau seret file Excel/CSV di sini';
  document.getElementById('mappingSection').style.display = 'none';
  document.getElementById('syncProgressSection').style.display = 'none';
  document.getElementById('runSyncBtn').style.display = 'none';
}

// Parse excel file
function handleExcelUpload(e) {
  const file = e.target.files[0];
  if (!file) return;
  
  document.getElementById('dragDropText').textContent = `Memproses: ${file.name}...`;
  
  const reader = new FileReader();
  reader.onload = function(evt) {
    try {
      const data = evt.target.result;
      const workbook = XLSX.read(data, { type: 'binary', cellDates: true });
      const firstSheetName = workbook.SheetNames[0];
      const worksheet = workbook.Sheets[firstSheetName];
      const rawData = XLSX.utils.sheet_to_json(worksheet, { header: 1 });
      
      if (rawData.length === 0) {
        alert('File Excel kosong!');
        resetImportState();
        return;
      }
      
      parsedExcelHeaders = rawData[0].map(h => String(h || '').trim());
      parsedExcelRows = [];
      
      for (let i = 1; i < rawData.length; i++) {
        const row = rawData[i];
        if (row.length === 0 || row.every(cell => cell === null || cell === undefined || cell === '')) continue;
        
        const rowObj = {};
        parsedExcelHeaders.forEach((header, idx) => {
          rowObj[header] = row[idx] !== undefined ? row[idx] : '';
        });
        parsedExcelRows.push(rowObj);
      }
      
      document.getElementById('dragDropText').innerHTML = `
        <strong>File terunggah: ${file.name}</strong><br>
        Ditemukan ${parsedExcelRows.length} baris data dan ${parsedExcelHeaders.length} kolom.
      `;
      
      showColumnMappingUI();
      
    } catch (err) {
      console.error(err);
      alert('Gagal membaca file Excel: ' + err.message);
      resetImportState();
    }
  };
  
  reader.readAsBinaryString(file);
}

function showColumnMappingUI() {
  const mappingSection = document.getElementById('mappingSection');
  mappingSection.style.display = 'block';
  
  const mapNik = document.getElementById('mapNikSelect');
  const mapNama = document.getElementById('mapNamaSelect');
  const mapKendala = document.getElementById('mapKendalaSelect');
  const mapDetail = document.getElementById('mapDetailSelect');
  const mapSource = document.getElementById('mapSourceSelect');
  
  const populateDropdown = (select, matchPatterns) => {
    select.innerHTML = '<option value="">-- Pilih Kolom --</option>';
    parsedExcelHeaders.forEach(h => {
      const opt = document.createElement('option');
      opt.value = h;
      opt.textContent = h;
      select.appendChild(opt);
    });
    
    const match = parsedExcelHeaders.find(h => {
      const normalized = h.toLowerCase().replace(/[^a-z0-9]/g, '');
      return matchPatterns.some(pat => normalized.includes(pat));
    });
    if (match) select.value = match;
  };
  
  populateDropdown(mapNik, ['nik', 'employeeid', 'idkaryawan', 'empcode', 'nomorinduk']);
  populateDropdown(mapNama, ['nama', 'name', 'karyawan', 'employee']);
  populateDropdown(mapKendala, ['kendala', 'jenis', 'issue', 'masalah', 'kategori']);
  populateDropdown(mapDetail, ['detail', 'deskripsi', 'description', 'keterangan']);
  populateDropdown(mapSource, ['source', 'sumber', 'sumberdata', 'asal']);
  
  document.getElementById('runSyncBtn').style.display = 'inline-flex';
}

// Bulk Sync execution logic
async function executeBulkSync() {
  if (!appState.isAdmin) {
    alert('Akses ditolak: Anda harus berada dalam Mode Admin.');
    return;
  }
  const colNik = document.getElementById('mapNikSelect').value;
  const colNama = document.getElementById('mapNamaSelect').value;
  const colKendala = document.getElementById('mapKendalaSelect').value;
  const colDetail = document.getElementById('mapDetailSelect').value;
  const colSource = document.getElementById('mapSourceSelect').value;
  
  if (!colNik || !colNama || !colKendala) {
    alert('Kolom NIK, Nama Karyawan, dan Jenis Kendala wajib dipetakan!');
    return;
  }
  
  const defaultPic = document.getElementById('defaultPicInput').value.trim();
  const defaultDays = parseInt(document.getElementById('defaultDueDateInput').value) || 0;
  
  let targetDueDate = '';
  if (defaultDays > 0) {
    const targetDate = new Date();
    targetDate.setDate(targetDate.getDate() + defaultDays);
    targetDueDate = targetDate.toISOString().substring(0, 10);
  }
  
  const progressSection = document.getElementById('syncProgressSection');
  progressSection.style.display = 'block';
  document.getElementById('runSyncBtn').disabled = true;
  
  const total = parsedExcelRows.length;
  let processed = 0;
  let createdCount = 0;
  let updatedCount = 0;
  let unchangedCount = 0;
  
  const progressBar = document.getElementById('syncProgressBar');
  const progressText = document.getElementById('syncProgressText');
  const resultsDiv = document.getElementById('syncResultsSummary');
  resultsDiv.innerHTML = '';
  
  for (const row of parsedExcelRows) {
    const nik = String(row[colNik] || '').trim();
    const name = String(row[colNama] || '').trim();
    const issueType = String(row[colKendala] || '').trim();
    const detailText = colDetail ? String(row[colDetail] || '').trim() : '';
    const sourceVal = colSource ? String(row[colSource] || '').trim() : 'Excel Import';
    
    if (!nik || !issueType) {
      processed++;
      continue;
    }
    
    const match = appState.tickets.find(t => 
      t.status !== 'Done' && 
      String(t.employeeId).trim().toLowerCase() === nik.toLowerCase() && 
      String(t.kendala).trim().toLowerCase() === issueType.toLowerCase()
    );
    
    try {
      if (appState.isDemoMode) {
        if (match) {
          match.nama = name;
          match.sourceData = sourceVal;
          if (detailText) match.detail = detailText;
          updatedCount++;
        } else {
          const newId = String(appState.tickets.length + 1);
          const tckNum = 'TCK-' + String(newId).padStart(3, '0');
          
          appState.tickets.push({
            id: newId,
            ticketId: tckNum,
            employeeId: nik,
            nama: name,
            sourceData: sourceVal,
            kendala: issueType,
            detail: detailText,
            rootCause: '',
            solusi: '',
            pic: defaultPic || '',
            dueDate: targetDueDate || '',
            status: 'Open',
            progressNotes: `[${new Date().toLocaleDateString('id-ID')} - System]\nIssue di-import secara masal via file Excel.`,
            managerFeedback: ''
          });
          createdCount++;
        }
        
        processed++;
        const pct = Math.round((processed / total) * 100);
        progressBar.style.width = `${pct}%`;
        progressText.textContent = `Progress: ${processed}/${total} baris (${pct}%)`;
        
      } else {
        // SharePoint / Graph Sync
        if (match) {
          const needsUpdate = match.nama !== name || match.sourceData !== sourceVal || (detailText && match.detail !== detailText);
          
          if (needsUpdate) {
            const fieldsPayload = {};
            const token = await getAccessToken();
            const rawRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items/${match.id}?$expand=fields`, {
              headers: { Authorization: `Bearer ${token}` }
            });
            
            if (rawRes.ok) {
              const rawItem = await rawRes.json();
              const rawFields = rawItem.fields || {};
              const mapAndAdd = (possibleKeys, value) => {
                for (const k of possibleKeys) {
                  if (rawFields[k] !== undefined) {
                    fieldsPayload[k] = value;
                    return;
                  }
                }
                fieldsPayload[possibleKeys[0]] = value;
              };
              
              mapAndAdd(['NamaKaryawan', 'Nama_x0020_Karyawan', 'Nama_Karyawan', 'Nama'], name);
              mapAndAdd(['SourceData', 'Source_x0020_Data', 'Source_Data', 'Source'], sourceVal);
              if (detailText) mapAndAdd(['DetailKendala', 'Detail_x0020_Kendala', 'Detail_Kendala', 'Detail'], detailText);
              
              await updateSharePointListItemFields(match.id, fieldsPayload);
              
              match.nama = name;
              match.sourceData = sourceVal;
              if (detailText) match.detail = detailText;
              updatedCount++;
            } else {
              unchangedCount++;
            }
          } else {
            unchangedCount++;
          }
        } else {
          // Create in SharePoint
          const fieldsPayload = {
            Title: `TCK-${Date.now().toString().slice(-6)}`,
            Employee_x0020_ID: nik,
            Nama_x0020_Karyawan: name,
            Source_x0020_Data: sourceVal,
            Jenis_x0020_Kendala: issueType,
            Detail_x0020_Kendala: detailText,
            Status: 'Open',
            Progress_x0020_Notes: `[System Sync]\nIssue di-import secara masal via file Excel.`
          };
          
          if (defaultPic) fieldsPayload['PIC'] = defaultPic;
          if (targetDueDate) fieldsPayload['Due_x0020_Date'] = new Date(targetDueDate).toISOString();
          
          const createdSpItem = await createSharePointListItem(fieldsPayload);
          appState.tickets.push(mapSharePointItemToModel(createdSpItem));
          createdCount++;
        }
        
        processed++;
        const pct = Math.round((processed / total) * 100);
        progressBar.style.width = `${pct}%`;
        progressText.textContent = `Progress: ${processed}/${total} baris (${pct}%)`;
        
        await new Promise(r => setTimeout(r, 100));
      }
    } catch (err) {
      console.error(err);
      resultsDiv.innerHTML += `<div style="color: var(--color-overdue); font-size: 12px; margin-top: 4px;">Baris ${processed+1} (${name}): ${err.message}</div>`;
      processed++;
    }
  }
  
  document.getElementById('runSyncBtn').disabled = false;
  
  if (appState.isDemoMode) {
    localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
  }
  
  resultsDiv.innerHTML += `
    <div style="font-weight: 600; margin-top: 12px; font-size: 14px; color: var(--text-main);">
      Sinkronisasi Selesai!
    </div>
    <div style="font-size: 13px; color: var(--text-muted); margin-top: 6px;">
      - Issue Baru Dibuat: <span style="color: var(--color-done); font-weight: 600;">${createdCount}</span><br>
      - Issue Lama Diperbarui: <span style="color: var(--color-open); font-weight: 600;">${updatedCount}</span><br>
      - Baris Tidak Berubah: ${unchangedCount}
    </div>
  `;
  
  populatePICFilter();
  renderTable();
  renderCharts();
  showToast('Sinkronisasi massal selesai!');
  addAuditLog('BULK_SYNC', `Sinkronisasi masal Excel selesai. Total diproses: ${total} baris (Baru: ${createdCount}, Update: ${updatedCount})`);
}

// Toast notification helper
function showToast(message) {
  const toast = document.createElement('div');
  toast.style.position = 'fixed';
  toast.style.bottom = '20px';
  toast.style.right = '20px';
  toast.style.backgroundColor = 'var(--bg-sidebar)';
  toast.style.color = 'var(--text-on-dark)';
  toast.style.padding = '12px 24px';
  toast.style.borderRadius = 'var(--radius-sm)';
  toast.style.boxShadow = 'var(--shadow-lg)';
  toast.style.zIndex = '9999';
  toast.style.fontSize = '14px';
  toast.style.fontWeight = '600';
  toast.style.opacity = '0';
  toast.style.transition = 'opacity 0.25s ease';
  
  toast.textContent = message;
  document.body.appendChild(toast);
  
  setTimeout(() => toast.style.opacity = '1', 50);
  setTimeout(() => {
    toast.style.opacity = '0';
    setTimeout(() => toast.remove(), 250);
  }, 3000);
}

// ----------------------------------------------------
// TICKET NUMBERING & CREATION
// ----------------------------------------------------
function generateNextTicketId() {
  const currentYear = new Date().getFullYear();
  const pattern = new RegExp(`^WCO-${currentYear}-(\\d{3})$`);
  let maxNum = 0;
  
  appState.tickets.forEach(t => {
    if (t.ticketId) {
      const match = t.ticketId.match(pattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
  });
  
  const queue = JSON.parse(localStorage.getItem('co_dashboard_offline_queue') || '[]');
  queue.forEach(item => {
    if (item.ticketId) {
      const match = item.ticketId.match(pattern);
      if (match) {
        const num = parseInt(match[1], 10);
        if (num > maxNum) maxNum = num;
      }
    }
  });
  
  const nextNum = maxNum + 1;
  return `WCO-${currentYear}-${String(nextNum).padStart(3, '0')}`;
}

function openCreateModal() {
  if (!appState.isAdmin) {
    openPasscodeModal('unlock');
    return;
  }
  document.getElementById('createNikInput').value = '';
  document.getElementById('createNamaInput').value = '';
  document.getElementById('createKendalaInput').value = '';
  document.getElementById('createSourceInput').value = 'Manual Create';
  document.getElementById('createDetailInput').value = '';
  document.getElementById('createPicInput').value = '';
  document.getElementById('createDueDateInput').value = '';
  document.getElementById('createIssueModal').classList.add('active');
}

function closeCreateModal() {
  document.getElementById('createIssueModal').classList.remove('active');
}

async function saveNewTicket() {
  if (!appState.isAdmin) {
    alert('Akses ditolak: Anda harus berada dalam Mode Admin.');
    return;
  }
  const employeeId = document.getElementById('createNikInput').value.trim();
  const nama = document.getElementById('createNamaInput').value.trim();
  const kendala = document.getElementById('createKendalaInput').value.trim();
  const sourceData = document.getElementById('createSourceInput').value.trim() || 'Manual Create';
  const detail = document.getElementById('createDetailInput').value.trim();
  const pic = document.getElementById('createPicInput').value.trim();
  const dueDate = document.getElementById('createDueDateInput').value;

  if (!employeeId || !nama || !kendala) {
    alert('NIK Karyawan, Nama Karyawan, dan Jenis Kendala wajib diisi!');
    return;
  }

  const tempId = 'WCO-TEMP-' + Date.now();
  const todayStr = new Date().toLocaleDateString('id-ID');
  const progressNotes = `[${todayStr} - System]\nTiket dibuat secara manual.`;
  
  const ticketObj = {
    id: tempId,
    ticketId: tempId,
    employeeId,
    nama,
    sourceData,
    kendala,
    detail,
    rootCause: '',
    solusi: '',
    pic,
    dueDate,
    status: 'Open',
    progressNotes,
    managerFeedback: ''
  };

  try {
    if (appState.isDemoMode || !navigator.onLine) {
      // Offline/Demo save
      const actualTicketId = generateNextTicketId();
      ticketObj.id = String(Date.now());
      ticketObj.ticketId = actualTicketId;

      if (!navigator.onLine && !appState.isDemoMode) {
        ticketObj.offlineCreatedAt = new Date().toISOString();
        ticketObj.progressNotes = `[Offline Created: ${new Date().toLocaleString('id-ID')}]\n` + ticketObj.progressNotes;
        
        const queue = JSON.parse(localStorage.getItem('co_dashboard_offline_queue') || '[]');
        queue.push(ticketObj);
        localStorage.setItem('co_dashboard_offline_queue', JSON.stringify(queue));
        showToast('Isu disimpan offline. Akan disinkronkan saat online.');
        addAuditLog('CREATE_OFFLINE', `Menyimpan isu offline: ${ticketObj.ticketId} - ${nama}`);
      } else {
        showToast('Isu baru berhasil dibuat!');
        addAuditLog('CREATE_TICKET', `Membuat isu baru: ${ticketObj.ticketId} - ${nama}`);
      }

      appState.tickets.push(ticketObj);
      if (appState.isDemoMode) {
        localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
      } else {
        localStorage.setItem('co_dashboard_tickets_api_cache', JSON.stringify(appState.tickets));
      }
      
      closeCreateModal();
      populatePICFilter();
      renderTable();
      renderCharts();
    } else {
      // Online Graph API mode
      const actualTicketId = generateNextTicketId();
      const fieldsPayload = {
        Title: actualTicketId,
        Employee_x0020_ID: employeeId,
        Nama_x0020_Karyawan: nama,
        Source_x0020_Data: sourceData,
        Jenis_x0020_Kendala: kendala,
        Detail_x0020_Kendala: detail,
        Status: 'Open',
        Progress_x0020_Notes: progressNotes
      };
      if (pic) fieldsPayload['PIC'] = pic;
      if (dueDate) fieldsPayload['Due_x0020_Date'] = new Date(dueDate).toISOString();

      document.getElementById('loadingIndicator').style.display = 'block';
      const createdSpItem = await createSharePointListItem(fieldsPayload);
      const newTicketModel = mapSharePointItemToModel(createdSpItem);
      
      appState.tickets.push(newTicketModel);
      localStorage.setItem('co_dashboard_tickets_api_cache', JSON.stringify(appState.tickets));
      
      closeCreateModal();
      populatePICFilter();
      renderTable();
      renderCharts();
      showToast('Isu baru berhasil disinkronkan ke SharePoint!');
      addAuditLog('CREATE_TICKET', `Membuat isu online: ${newTicketModel.ticketId} - ${nama}`);
    }
  } catch (error) {
    console.error('Save ticket failed:', error);
    alert('Gagal menyimpan isu baru: ' + error.message);
  } finally {
    document.getElementById('loadingIndicator').style.display = 'none';
  }
}

// ----------------------------------------------------
// TOMBSTONES & SINGLE DELETION
// ----------------------------------------------------
async function deleteTicketLocalOrRemote(ticketId) {
  const idx = appState.tickets.findIndex(t => t.id === ticketId);
  if (idx === -1) return;
  const ticket = appState.tickets[idx];
  
  if (appState.isDemoMode) {
    appState.tickets.splice(idx, 1);
    localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
  } else {
    appState.tickets.splice(idx, 1);
    localStorage.setItem('co_dashboard_tickets_api_cache', JSON.stringify(appState.tickets));
    
    if (navigator.onLine) {
      try {
        const token = await getAccessToken();
        const url = `https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items/${ticketId}`;
        await fetch(url, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        addAuditLog('DELETE_TICKET', `Menghapus tiket ${ticket.ticketId || ticketId} di SharePoint`);
      } catch (err) {
        console.error('Failed to delete online, queueing deletion tombstone:', err);
        addTombstone(ticketId);
      }
    } else {
      addTombstone(ticketId);
    }
  }
}

function addTombstone(ticketId) {
  const tombstones = JSON.parse(localStorage.getItem('co_dashboard_tombstones') || '[]');
  if (!tombstones.includes(ticketId)) {
    tombstones.push(ticketId);
    localStorage.setItem('co_dashboard_tombstones', JSON.stringify(tombstones));
  }
  addAuditLog('DELETE_OFFLINE', `Menghapus tiket offline (tombstone disimpan): ${ticketId}`);
}

// ----------------------------------------------------
// BULK ACTIONS & SELECTIONS
// ----------------------------------------------------
async function deleteBulkTickets() {
  if (!appState.isAdmin) {
    pendingBulkAction = { type: 'delete' };
    openPasscodeModal('bulk');
    return;
  }

  const selectedCheckboxes = document.querySelectorAll('.ticket-checkbox:checked');
  if (selectedCheckboxes.length === 0) return;

  if (!confirm(`Apakah Anda yakin ingin menghapus ${selectedCheckboxes.length} isu terpilih?`)) {
    return;
  }

  document.getElementById('loadingIndicator').style.display = 'block';
  for (const cb of selectedCheckboxes) {
    const id = cb.dataset.id;
    await deleteTicketLocalOrRemote(id);
  }
  document.getElementById('loadingIndicator').style.display = 'none';

  clearBulkSelection();
  populatePICFilter();
  renderTable();
  renderCharts();
  showToast('Isu terpilih berhasil dihapus!');
  addAuditLog('BULK_DELETE', `Menghapus massal ${selectedCheckboxes.length} isu`);
}

async function applyBulkAction() {
  if (!appState.isAdmin) {
    pendingBulkAction = { type: 'update' };
    openPasscodeModal('bulk');
    return;
  }

  const selectedCheckboxes = document.querySelectorAll('.ticket-checkbox:checked');
  if (selectedCheckboxes.length === 0) return;

  const status = document.getElementById('bulkStatusSelect').value;
  const pic = document.getElementById('bulkPicInput').value.trim();

  if (!status && !pic) {
    alert('Pilih status baru atau isi PIC baru untuk melakukan update massal!');
    return;
  }

  document.getElementById('loadingIndicator').style.display = 'block';
  
  for (const cb of selectedCheckboxes) {
    const id = cb.dataset.id;
    const ticket = appState.tickets.find(t => t.id === id);
    if (!ticket) continue;

    const fieldsPayload = {};
    if (status) {
      ticket.status = status;
      fieldsPayload['Status'] = status;
    }
    if (pic) {
      ticket.pic = pic;
      fieldsPayload['PIC'] = pic;
    }

    if (appState.isDemoMode) {
      // Handled locally
    } else {
      if (navigator.onLine) {
        try {
          const token = await getAccessToken();
          const rawRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items/${id}?$expand=fields`, {
            headers: { Authorization: `Bearer ${token}` }
          });
          
          const payload = {};
          if (rawRes.ok) {
            const rawItem = await rawRes.json();
            const rawFields = rawItem.fields || {};
            const mapAndAdd = (possibleKeys, value) => {
              for (const k of possibleKeys) {
                if (rawFields[k] !== undefined) {
                  payload[k] = value;
                  return;
                }
              }
              payload[possibleKeys[0]] = value;
            };
            if (status) mapAndAdd(['Status'], status);
            if (pic) mapAndAdd(['PIC', 'Koordinator'], pic);
          } else {
            if (status) payload['Status'] = status;
            if (pic) payload['PIC'] = pic;
          }

          await updateSharePointListItemFields(id, payload);
        } catch (err) {
          console.error(`Failed to sync bulk update online for ticket ${id}:`, err);
        }
      }
    }
  }

  if (appState.isDemoMode) {
    localStorage.setItem('co_dashboard_tickets_mock', JSON.stringify(appState.tickets));
  } else {
    localStorage.setItem('co_dashboard_tickets_api_cache', JSON.stringify(appState.tickets));
  }

  document.getElementById('loadingIndicator').style.display = 'none';

  clearBulkSelection();
  populatePICFilter();
  renderTable();
  renderCharts();
  showToast('Update massal berhasil diterapkan!');
  addAuditLog('BULK_UPDATE', `Memperbarui massal status=${status || '-'}, PIC=${pic || '-'} untuk ${selectedCheckboxes.length} isu`);
}

function updateBulkActionBar() {
  const selectedCheckboxes = document.querySelectorAll('.ticket-checkbox:checked');
  const bar = document.getElementById('bulkActionBar');
  const countSpan = document.getElementById('bulkSelectedCount');
  
  if (selectedCheckboxes.length > 0) {
    countSpan.textContent = selectedCheckboxes.length;
    bar.classList.add('active');
  } else {
    bar.classList.remove('active');
  }
}

function clearBulkSelection() {
  document.querySelectorAll('.ticket-checkbox').forEach(cb => cb.checked = false);
  const selectAll = document.getElementById('selectAllTickets');
  if (selectAll) selectAll.checked = false;
  updateBulkActionBar();
}

// ----------------------------------------------------
// MEETING SUMMARY & EXPORT
// ----------------------------------------------------
function openMeetingSummary() {
  document.getElementById('reportDate').value = new Date().toISOString().substring(0, 10);
  
  let authorName = 'System / Viewer';
  if (!appState.isDemoMode && appState.currentUser) {
    authorName = appState.currentUser.name;
  } else if (appState.isAdmin) {
    authorName = 'Administrator';
  }
  document.getElementById('reportAuthor').textContent = authorName;

  let totalCount = appState.tickets.length;
  let openCount = 0;
  let progressCount = 0;
  let escalatedCount = 0;
  let overdueCount = 0;
  let doneCount = 0;
  const today = new Date().toISOString().substring(0, 10);

  appState.tickets.forEach(t => {
    const isOverdue = t.status !== 'Done' && t.dueDate && t.dueDate < today;
    if (t.status === 'Done') {
      doneCount++;
    } else if (isOverdue || t.status === 'Overdue') {
      overdueCount++;
    } else if (t.status === 'Escalated') {
      escalatedCount++;
    } else if (t.status === 'On Progress' || t.status === 'Waiting Employee' || t.status === 'Waiting Vendor') {
      progressCount++;
    } else {
      openCount++;
    }
  });

  const activeCount = totalCount - doneCount;

  document.getElementById('report-val-total').textContent = totalCount;
  document.getElementById('report-val-active').textContent = activeCount;
  document.getElementById('report-val-overdue').textContent = overdueCount;
  document.getElementById('report-val-escalated').textContent = escalatedCount;
  document.getElementById('report-val-done').textContent = doneCount;

  const criticalList = appState.tickets.filter(t => {
    const isOverdue = t.status !== 'Done' && t.dueDate && t.dueDate < today;
    return t.status !== 'Done' && (isOverdue || t.status === 'Overdue' || t.status === 'Escalated');
  });

  const criticalTbody = document.getElementById('reportCriticalTickets');
  if (criticalList.length === 0) {
    criticalTbody.innerHTML = `<tr><td colspan="6" style="text-align: center; color: var(--text-light); padding: 12px; font-style: italic;">Tidak ada isu kritikal saat ini.</td></tr>`;
  } else {
    criticalTbody.innerHTML = criticalList.map(t => {
      const isOverdue = t.status !== 'Done' && t.dueDate && t.dueDate < today;
      const displayStatus = isOverdue ? 'Overdue' : t.status;
      const statusColor = isOverdue ? 'var(--color-overdue)' : 'var(--color-escalated)';
      return `<tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 8px 10px; font-weight: 600;">${escapeHTML(t.ticketId || ('TCK-' + t.id))}</td>
        <td style="padding: 8px 10px;">${escapeHTML(t.nama)}</td>
        <td style="padding: 8px 10px;">${escapeHTML(t.kendala)}</td>
        <td style="padding: 8px 10px; font-weight: 600; color: ${statusColor};">${escapeHTML(displayStatus)}</td>
        <td style="padding: 8px 10px;">${escapeHTML(t.pic || '-')}</td>
        <td style="padding: 8px 10px; font-family: monospace;">${t.dueDate ? escapeHTML(formatDateString(t.dueDate)) : '-'}</td>
      </tr>`;
    }).join('');
  }

  const picWorkload = {};
  appState.tickets.filter(t => t.status !== 'Done').forEach(t => {
    const picName = t.pic ? t.pic.trim() : 'Unassigned';
    picWorkload[picName] = (picWorkload[picName] || 0) + 1;
  });

  const sortedWorkload = Object.entries(picWorkload).sort((a, b) => b[1] - a[1]);
  const workloadTbody = document.getElementById('reportPicWorkload');
  if (sortedWorkload.length === 0) {
    workloadTbody.innerHTML = `<tr><td colspan="2" style="text-align: center; color: var(--text-light); padding: 12px; font-style: italic;">Tidak ada beban kerja aktif.</td></tr>`;
  } else {
    workloadTbody.innerHTML = sortedWorkload.map(([picName, count]) => {
      return `<tr style="border-bottom: 1px solid var(--border-color);">
        <td style="padding: 8px 10px;">${escapeHTML(picName)}</td>
        <td style="padding: 8px 10px; text-align: center; font-weight: 700;">${count}</td>
      </tr>`;
    }).join('');
  }

  const minutesTextarea = document.getElementById('reportMinutesTextarea');
  minutesTextarea.value = '';
  document.getElementById('reportMinutesPrintText').textContent = '';

  document.getElementById('meetingSummaryModal').classList.add('active');
  addAuditLog('OPEN_SUMMARY', 'Membuka ringkasan rapat mingguan');
}

function closeMeetingSummary() {
  document.getElementById('meetingSummaryModal').classList.remove('active');
}

function exportMeetingSummaryHtml() {
  const title = document.getElementById('reportTitle').textContent.trim() || 'Weekly CO Coordination Report';
  const dateVal = document.getElementById('reportDate').value;
  const author = document.getElementById('reportAuthor').textContent;
  const total = document.getElementById('report-val-total').textContent;
  const active = document.getElementById('report-val-active').textContent;
  const overdue = document.getElementById('report-val-overdue').textContent;
  const escalated = document.getElementById('report-val-escalated').textContent;
  const done = document.getElementById('report-val-done').textContent;
  const criticalRows = document.getElementById('reportCriticalTickets').innerHTML;
  const workloadRows = document.getElementById('reportPicWorkload').innerHTML;
  const minutesText = document.getElementById('reportMinutesTextarea').value;

  const htmlContent = `
<!DOCTYPE html>
<html lang="id">
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
  <title>${escapeHTML(title)}</title>
  <style>
    body {
      font-family: 'Segoe UI', -apple-system, BlinkMacSystemFont, Roboto, sans-serif;
      line-height: 1.6;
      color: #334155;
      max-width: 900px;
      margin: 0 auto;
      padding: 40px 20px;
      background-color: #f8fafc;
    }
    .report-card {
      background-color: #ffffff;
      border: 1px solid #e2e8f0;
      border-radius: 12px;
      box-shadow: 0 4px 6px -1px rgba(0, 0, 0, 0.05);
      padding: 40px;
    }
    .header {
      border-bottom: 3px solid #2563eb;
      padding-bottom: 20px;
      margin-bottom: 30px;
    }
    .header h1 {
      font-size: 24px;
      color: #0f172a;
      margin: 0 0 10px 0;
    }
    .meta {
      display: flex;
      gap: 30px;
      font-size: 14px;
      color: #64748b;
    }
    .section-title {
      font-size: 16px;
      font-weight: 700;
      color: #0f172a;
      margin-top: 30px;
      margin-bottom: 15px;
      border-bottom: 1px solid #cbd5e1;
      padding-bottom: 8px;
      text-transform: uppercase;
      letter-spacing: 0.5px;
    }
    .metrics-grid {
      display: grid;
      grid-template-columns: repeat(5, 1fr);
      gap: 15px;
      margin-bottom: 30px;
    }
    .metric-card {
      background-color: #f8fafc;
      border: 1px solid #cbd5e1;
      border-radius: 8px;
      padding: 15px;
      text-align: center;
    }
    .metric-card .label {
      font-size: 11px;
      font-weight: 600;
      color: #64748b;
      text-transform: uppercase;
    }
    .metric-card .value {
      font-size: 24px;
      font-weight: 800;
      color: #0f172a;
      margin-top: 5px;
    }
    table {
      width: 100%;
      border-collapse: collapse;
      margin-bottom: 30px;
    }
    th, td {
      border: 1px solid #cbd5e1;
      padding: 12px;
      font-size: 14px;
      text-align: left;
    }
    th {
      background-color: #f1f5f9;
      color: #475569;
      font-weight: 600;
    }
    .minutes-content {
      white-space: pre-wrap;
      background-color: #fafafa;
      border: 1px solid #e2e8f0;
      border-radius: 8px;
      padding: 20px;
      font-size: 15px;
      line-height: 1.7;
    }
    .footer {
      text-align: center;
      margin-top: 40px;
      font-size: 12px;
      color: #94a3b8;
    }
    @media print {
      body {
        background-color: #fff;
        padding: 0;
      }
      .report-card {
        border: none;
        box-shadow: none;
        padding: 0;
      }
    }
  </style>
</head>
<body>
  <div class="report-card">
    <div class="header">
      <h1>${escapeHTML(title)}</h1>
      <div class="meta">
        <span>Tanggal: <strong>${escapeHTML(dateVal)}</strong></span>
        <span>Pembuat: <strong>${escapeHTML(author)}</strong></span>
      </div>
    </div>

    <div class="section-title">I. Ringkasan Status Isu</div>
    <div class="metrics-grid">
      <div class="metric-card">
        <div class="label">Total Isu</div>
        <div class="value">${escapeHTML(total)}</div>
      </div>
      <div class="metric-card" style="border-color: #bfdbfe; background-color: #eff6ff;">
        <div class="label" style="color: #2563eb;">Isu Aktif</div>
        <div class="value" style="color: #2563eb;">${escapeHTML(active)}</div>
      </div>
      <div class="metric-card" style="border-color: #fecaca; background-color: #fef2f2;">
        <div class="label" style="color: #dc2626;">Jatuh Tempo</div>
        <div class="value" style="color: #dc2626;">${escapeHTML(overdue)}</div>
      </div>
      <div class="metric-card" style="border-color: #ddd6fe; background-color: #f5f3ff;">
        <div class="label" style="color: #7c3aed;">Eskalasi</div>
        <div class="value" style="color: #7c3aed;">${escapeHTML(escalated)}</div>
      </div>
      <div class="metric-card" style="border-color: #a7f3d0; background-color: #ecfdf5;">
        <div class="label" style="color: #059669;">Done</div>
        <div class="value" style="color: #059669;">${escapeHTML(done)}</div>
      </div>
    </div>

    <div class="section-title">II. Isu Kritikal (Harus Dibahas Segera)</div>
    <table>
      <thead>
        <tr>
          <th style="width: 120px;">Ticket ID</th>
          <th>Nama Karyawan</th>
          <th>Kendala</th>
          <th style="width: 120px;">Status</th>
          <th style="width: 140px;">PIC</th>
          <th style="width: 120px;">Due Date</th>
        </tr>
      </thead>
      <tbody>
        ${criticalRows}
      </tbody>
    </table>

    <div class="section-title">III. Distribusi Beban Kerja PIC (Isu Aktif)</div>
    <table style="max-width: 450px;">
      <thead>
        <tr>
          <th>PIC / Koordinator</th>
          <th style="width: 150px; text-align: center;">Jumlah Isu Aktif</th>
        </tr>
      </thead>
      <tbody>
        ${workloadRows}
      </tbody>
    </table>

    <div class="section-title">IV. Catatan Rapat & Tindak Lanjut</div>
    <div class="minutes-content">${escapeHTML(minutesText || 'Belum ada catatan rapat.')}</div>

    <div class="footer">
      Laporan dibuat secara otomatis melalui Weekly CO Collaboration Dashboard.
    </div>
  </div>
</body>
</html>
  `;

  const blob = new Blob([htmlContent], { type: 'text/html;charset=utf-8;' });
  const filename = `WeeklyCO_Report_${dateVal || new Date().toISOString().substring(0, 10)}.html`;
  
  const link = document.createElement('a');
  link.href = URL.createObjectURL(blob);
  link.setAttribute('download', filename);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);

  addAuditLog('EXPORT_REPORT_HTML', `Mengekspor ringkasan rapat mingguan ke ${filename}`);
  showToast('Laporan berhasil diekspor sebagai HTML!');
}

// ----------------------------------------------------
// NOTIFICATIONS & OVERDUE ALARMS
// ----------------------------------------------------
function initNotifications() {
  if ('Notification' in window) {
    if (Notification.permission === 'default') {
      Notification.requestPermission();
    }
  }
}

let sessionOverdueAlerted = false;

function checkAndTriggerOverdueAlerts(overdueCount) {
  const alertBadge = document.getElementById('overdueHeaderAlert');
  const alertCountSpan = document.getElementById('overdueAlertCount');

  if (overdueCount > 0) {
    if (alertBadge) {
      alertBadge.style.display = 'flex';
      alertCountSpan.textContent = overdueCount;
    }

    if (!sessionOverdueAlerted) {
      sessionOverdueAlerted = true;
      showToast(`Peringatan: Terdapat ${overdueCount} tiket yang Overdue!`);
      
      if ('Notification' in window && Notification.permission === 'granted') {
        new Notification('Weekly CO Overdue Alert', {
          body: `Terdapat ${overdueCount} isu yang melebihi batas waktu penyelesaian. Silakan periksa dashboard!`,
          icon: './icon-192.png'
        });
      }
    }
  } else {
    if (alertBadge) {
      alertBadge.style.display = 'none';
    }
  }
}

// ----------------------------------------------------
// AUTO SYNC & BACKGROUND STORAGE SYNC
// ----------------------------------------------------
let autoSyncInterval = null;

function initAutoSync() {
  if (autoSyncInterval) clearInterval(autoSyncInterval);
  autoSyncInterval = setInterval(async () => {
    if (navigator.onLine && !appState.isDemoMode && appState.currentUser && !appState.selectedTicket) {
      console.log('[Sync] Background delta polling triggered...');
      await loadSharePointDataQuietly();
    }
  }, 60000);

  window.addEventListener('online', () => {
    showToast('Koneksi internet terdeteksi. Menyinkronkan data...');
    syncOfflineData();
  });

  window.addEventListener('storage', (e) => {
    if (appState.isDemoMode && e.key === 'co_dashboard_tickets_mock') {
      console.log('[Sync] Cross-tab update detected for Demo Mode');
      appState.tickets = JSON.parse(e.newValue || '[]');
      populatePICFilter();
      renderTable();
      renderCharts();
    } else if (!appState.isDemoMode && e.key === 'co_dashboard_tickets_api_cache') {
      console.log('[Sync] Cross-tab update detected for API Mode');
      appState.tickets = JSON.parse(e.newValue || '[]');
      populatePICFilter();
      renderTable();
      renderCharts();
    }
  });
}

async function loadSharePointDataQuietly() {
  try {
    const token = await getAccessToken();
    if (!token) return;
    
    if (!appState.config.siteId || !appState.config.listId) {
      await loadSharePointData();
      return;
    }

    const itemsRes = await fetch(`https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items?$expand=fields&$top=5000`, {
      headers: { Authorization: `Bearer ${token}` }
    });
    
    if (itemsRes.ok) {
      const itemsData = await itemsRes.json();
      const freshTickets = itemsData.value.map(item => mapSharePointItemToModel(item));
      
      appState.tickets = freshTickets;
      localStorage.setItem('co_dashboard_tickets_api_cache', JSON.stringify(appState.tickets));
      
      populatePICFilter();
      renderTable();
      renderCharts();
      console.log('[Sync] Background delta sync completed successfully.');
    }
  } catch (error) {
    console.warn('[Sync] Background sync failed:', error);
  }
}

async function syncOfflineData() {
  if (appState.isDemoMode) return;
  if (!navigator.onLine) return;
  if (!appState.currentUser) return;

  const tombstones = JSON.parse(localStorage.getItem('co_dashboard_tombstones') || '[]');
  const offlineQueue = JSON.parse(localStorage.getItem('co_dashboard_offline_queue') || '[]');

  if (tombstones.length === 0 && offlineQueue.length === 0) return;

  document.getElementById('loadingIndicator').style.display = 'block';
  showToast('Memulai sinkronisasi data offline...');

  // 1. Process deletions (tombstones)
  if (tombstones.length > 0) {
    const token = await getAccessToken();
    const remainingTombstones = [];

    for (const ticketId of tombstones) {
      try {
        const url = `https://graph.microsoft.com/v1.0/sites/${appState.config.siteId}/lists/${appState.config.listId}/items/${ticketId}`;
        const res = await fetch(url, {
          method: 'DELETE',
          headers: { Authorization: `Bearer ${token}` }
        });
        if (res.ok || res.status === 404) {
          addAuditLog('SYNC_DELETE', `Menyinkronkan penghapusan tiket ${ticketId}`);
        } else {
          remainingTombstones.push(ticketId);
        }
      } catch (err) {
        console.error('Failed to sync tombstone deletion for:', ticketId, err);
        remainingTombstones.push(ticketId);
      }
    }
    localStorage.setItem('co_dashboard_tombstones', JSON.stringify(remainingTombstones));
  }

  // 2. Process creations
  if (offlineQueue.length > 0) {
    const remainingCreations = [];

    for (const ticket of offlineQueue) {
      try {
        const actualTicketId = generateNextTicketId();
        const originalOfflineTime = new Date(ticket.offlineCreatedAt).toLocaleString('id-ID');
        const updatedProgressNotes = `[System Sync - Offline Created at ${originalOfflineTime}]\n` + ticket.progressNotes;

        const fieldsPayload = {
          Title: actualTicketId,
          Employee_x0020_ID: ticket.employeeId,
          Nama_x0020_Karyawan: ticket.nama,
          Source_x0020_Data: ticket.sourceData,
          Jenis_x0020_Kendala: ticket.kendala,
          Detail_x0020_Kendala: ticket.detail,
          Status: ticket.status,
          Progress_x0020_Notes: updatedProgressNotes
        };
        if (ticket.pic) fieldsPayload['PIC'] = ticket.pic;
        if (ticket.dueDate) fieldsPayload['Due_x0020_Date'] = new Date(ticket.dueDate).toISOString();

        const createdSpItem = await createSharePointListItem(fieldsPayload);
        const newTicketModel = mapSharePointItemToModel(createdSpItem);

        const tempIdx = appState.tickets.findIndex(t => t.ticketId === ticket.ticketId);
        if (tempIdx !== -1) {
          appState.tickets[tempIdx] = newTicketModel;
        } else {
          appState.tickets.push(newTicketModel);
        }

        addAuditLog('SYNC_CREATE', `Menyinkronkan pembuatan tiket offline: ${newTicketModel.ticketId}`);
      } catch (err) {
        console.error('Failed to sync offline creation for:', ticket, err);
        remainingCreations.push(ticket);
      }
    }
    localStorage.setItem('co_dashboard_offline_queue', JSON.stringify(remainingCreations));
  }

  document.getElementById('loadingIndicator').style.display = 'none';

  localStorage.setItem('co_dashboard_tickets_api_cache', JSON.stringify(appState.tickets));
  
  populatePICFilter();
  renderTable();
  renderCharts();
  
  showToast('Sinkronisasi data offline selesai!');
}

// ----------------------------------------------------
// PAGE NAVIGATION & DASHBOARD
// ----------------------------------------------------

function switchPage(page) {
  appState.activePage = page;

  // Update nav button active state
  document.querySelectorAll('.page-nav-btn').forEach(btn => {
    btn.classList.toggle('active', btn.dataset.page === page);
  });

  // Show/hide page sections
  document.querySelectorAll('.page-section').forEach(section => {
    section.classList.remove('active');
  });

  if (page === 'dashboard') {
    document.getElementById('pageDashboard').classList.add('active');
    renderDashboardPage();
  } else {
    document.getElementById('pageTabel').classList.add('active');
  }
}

function renderDashboardPage() {
  const today = new Date().toISOString().substring(0, 10);
  const theme = document.body.getAttribute('data-theme') || 'light';
  const labelColor = theme === 'dark' ? '#94a3b8' : '#64748b';
  const gridColor  = theme === 'dark' ? '#1e293b' : '#e2e8f0';

  // ---- 1. PIC Workload Chart ----
  const picCtx = document.getElementById('workloadChartCtx');
  if (picCtx) {
    if (workloadChart) workloadChart.destroy();

    const activeTickets = appState.tickets.filter(t => t.status !== 'Done');
    const picWorkload = {};
    activeTickets.forEach(t => {
      const picName = t.pic ? t.pic.trim() : 'Unassigned';
      picWorkload[picName] = (picWorkload[picName] || 0) + 1;
    });

    const sortedPic = Object.entries(picWorkload).sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]));
    const picLabels = sortedPic.map(i => i[0]);
    const picData   = sortedPic.map(i => i[1]);

    workloadChart = new Chart(picCtx, {
      type: 'bar',
      data: {
        labels: picLabels,
        datasets: [{
          label: 'Isu Aktif',
          data: picData,
          backgroundColor: theme === 'dark' ? 'rgba(99, 102, 241, 0.7)' : 'rgba(99, 102, 241, 0.8)',
          borderColor: '#6366f1',
          borderWidth: 1,
          borderRadius: 4,
          barThickness: 18
        }]
      },
      options: {
        indexAxis: 'y',
        responsive: true,
        maintainAspectRatio: false,
        scales: {
          x: {
            grid: { color: gridColor },
            ticks: { color: labelColor, font: { size: 12 }, stepSize: 1 },
            beginAtZero: true
          },
          y: {
            grid: { display: false },
            ticks: { color: labelColor, font: { size: 12 } }
          }
        },
        plugins: {
          legend: { display: false },
          tooltip: { callbacks: { label: ctx => ` ${ctx.raw} isu aktif` } }
        }
      }
    });
  }

  // ---- 2. Kategori Distribution Chart ----
  const katCtx = document.getElementById('kategoriChartCtx');
  if (katCtx) {
    if (kategoriChart) kategoriChart.destroy();

    const katCount = {};
    appState.tickets.forEach(t => {
      const cat = t.kendala ? t.kendala.trim() : 'Lainnya';
      katCount[cat] = (katCount[cat] || 0) + 1;
    });

    const sortedKat = Object.entries(katCount).sort((a, b) => b[1] - a[1]);
    const katLabels = sortedKat.map(i => i[0]);
    const katData   = sortedKat.map(i => i[1]);

    const palette = [
      'rgba(99,102,241,0.8)',  'rgba(59,130,246,0.8)', 'rgba(16,185,129,0.8)',
      'rgba(245,158,11,0.8)', 'rgba(239,68,68,0.8)',  'rgba(139,92,246,0.8)',
      'rgba(8,145,178,0.8)',  'rgba(249,115,22,0.8)', 'rgba(20,184,166,0.8)'
    ];

    kategoriChart = new Chart(katCtx, {
      type: 'doughnut',
      data: {
        labels: katLabels,
        datasets: [{
          data: katData,
          backgroundColor: katLabels.map((_, i) => palette[i % palette.length]),
          borderColor: theme === 'dark' ? '#151f32' : '#ffffff',
          borderWidth: 2
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: {
            position: 'right',
            labels: { color: labelColor, font: { size: 11 }, padding: 12, boxWidth: 12 }
          },
          tooltip: { callbacks: { label: ctx => ` ${ctx.label}: ${ctx.raw} isu` } }
        }
      }
    });
  }

  // ---- 3. Kategori Stats Table ----
  const tbody = document.getElementById('kategoriStatsTbody');
  if (!tbody) return;

  const katStats = {};
  appState.tickets.forEach(t => {
    const cat = t.kendala ? t.kendala.trim() : 'Lainnya';
    if (!katStats[cat]) katStats[cat] = { total: 0, done: 0, active: 0 };
    katStats[cat].total++;
    if (t.status === 'Done') {
      katStats[cat].done++;
    } else {
      katStats[cat].active++;
    }
  });

  const sorted = Object.entries(katStats).sort((a, b) => b[1].total - a[1].total);

  if (sorted.length === 0) {
    tbody.innerHTML = `<tr><td colspan="5" style="text-align:center; color: var(--text-light); padding: 24px; font-style: italic;">Belum ada data isu.</td></tr>`;
    return;
  }

  const maxTotal = Math.max(...sorted.map(([, v]) => v.total), 1);

  tbody.innerHTML = sorted.map(([cat, stats]) => {
    const pct = Math.round((stats.done / stats.total) * 100);
    const barWidth = Math.round((stats.total / maxTotal) * 100);
    return `<tr>
      <td style="font-weight: 600; color: var(--text-main);">${escapeHTML(cat)}</td>
      <td style="text-align: center; font-weight: 700; font-size: 15px;">${stats.total}</td>
      <td style="text-align: center; color: var(--color-progress); font-weight: 600;">${stats.active}</td>
      <td style="text-align: center; color: var(--color-done); font-weight: 600;">${stats.done}</td>
      <td>
        <div style="display:flex; align-items:center; gap:8px;">
          <div class="kategori-bar-bg" style="flex:1;">
            <div class="kategori-bar-fill" style="width: ${barWidth}%;"></div>
          </div>
          <span style="font-size:11px; font-weight:700; color:var(--text-muted); min-width:32px; text-align:right;">${pct}%</span>
        </div>
      </td>
    </tr>`;
  }).join('');
}
