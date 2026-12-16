(() => {
  'use strict';

  const STATUS_OPTIONS = ['New', 'Contacted', 'Won', 'Lost'];

  // Kept strictly in memory for the current tab session (never persisted to storage)
  let sessionPassword = '';
  let allLeads = [];
  let filteredLeads = [];

  const loginView = document.getElementById('admin-login-view');
  const dashboardView = document.getElementById('admin-dashboard-view');
  const logoutBtn = document.getElementById('admin-logout-btn');

  const loginForm = document.getElementById('admin-login-form');
  const passwordInput = document.getElementById('admin-password-input');
  const loginError = document.getElementById('admin-login-error');
  const loginBtn = document.getElementById('admin-login-btn');

  const refreshBtn = document.getElementById('refresh-leads-btn');
  const exportCsvBtn = document.getElementById('export-csv-btn');

  const statTotal = document.getElementById('stat-total');
  const statNew = document.getElementById('stat-new');
  const statContacted = document.getElementById('stat-contacted');
  const statWon = document.getElementById('stat-won');

  const searchInput = document.getElementById('filter-search');
  const statusFilter = document.getElementById('filter-status');
  const serviceFilter = document.getElementById('filter-service');

  const feedbackEl = document.getElementById('admin-feedback');
  const countLabel = document.getElementById('leads-count-label');
  const leadsTbody = document.getElementById('leads-tbody');
  const emptyState = document.getElementById('leads-empty');

  function showLoginError(message) {
    if (!loginError) return;
    loginError.textContent = message;
    loginError.hidden = false;
  }

  function clearLoginError() {
    if (!loginError) return;
    loginError.textContent = '';
    loginError.hidden = true;
  }

  function showFeedback(message, isError = false) {
    if (!feedbackEl) return;
    feedbackEl.textContent = message;
    feedbackEl.classList.toggle('admin-feedback--error', isError);
    feedbackEl.hidden = false;
  }

  function clearFeedback() {
    if (!feedbackEl) return;
    feedbackEl.textContent = '';
    feedbackEl.classList.remove('admin-feedback--error');
    feedbackEl.hidden = true;
  }

  function formatDate(isoString) {
    if (!isoString) return '—';
    const date = new Date(isoString);
    if (Number.isNaN(date.getTime())) return '—';
    return date.toLocaleString('en-IN', {
      day: '2-digit',
      month: 'short',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  }

  function buildWhatsAppUrl(phoneRaw) {
    let digits = String(phoneRaw || '').replace(/\D/g, '');
    if (!digits) return '';
    if (digits.length === 10 && /^[6-9]/.test(digits)) {
      digits = `91${digits}`;
    } else if (digits.length === 11 && digits.startsWith('0') && /^[6-9]/.test(digits.slice(1))) {
      digits = `91${digits.slice(1)}`;
    }
    return `https://wa.me/${digits}`;
  }

  function updateStats(leads) {
    const counts = { total: leads.length, New: 0, Contacted: 0, Won: 0 };
    leads.forEach((lead) => {
      if (lead.status === 'New') counts.New += 1;
      if (lead.status === 'Contacted') counts.Contacted += 1;
      if (lead.status === 'Won') counts.Won += 1;
    });
    if (statTotal) statTotal.textContent = String(counts.total);
    if (statNew) statNew.textContent = String(counts.New);
    if (statContacted) statContacted.textContent = String(counts.Contacted);
    if (statWon) statWon.textContent = String(counts.Won);
  }

  function applyFilters() {
    const query = (searchInput ? searchInput.value : '').trim().toLowerCase();
    const wantedStatus = statusFilter ? statusFilter.value : '';
    const wantedService = serviceFilter ? serviceFilter.value : '';

    filteredLeads = allLeads.filter((lead) => {
      if (wantedStatus && lead.status !== wantedStatus) return false;
      if (wantedService && lead.service !== wantedService) return false;
      if (query) {
        const haystack = [
          lead.name,
          lead.phone,
          lead.business,
          lead.service,
          lead.budget,
          lead.message,
        ]
          .filter(Boolean)
          .join(' ')
          .toLowerCase();
        if (!haystack.includes(query)) return false;
      }
      return true;
    });

    renderLeadsTable(filteredLeads);
  }

  async function handleStatusUpdate(lead, nextStatus, selectEl) {
    const previousStatus = lead.status || 'New';
    if (nextStatus === previousStatus) return;

    selectEl.disabled = true;
    clearFeedback();

    try {
      const response = await fetch('/.netlify/functions/update-lead', {
        method: 'PATCH',
        headers: {
          'Content-Type': 'application/json',
          'X-Admin-Password': sessionPassword,
        },
        body: JSON.stringify({ id: lead.id, status: nextStatus }),
      });

      let result = {};
      try {
        result = await response.json();
      } catch {
        result = {};
      }

      if (response.status === 401) {
        handleLogout('Your session password was rejected. Please sign in again.');
        return;
      }

      if (!response.ok || !result.ok) {
        selectEl.value = previousStatus;
        selectEl.dataset.status = previousStatus;
        showFeedback(result.error || 'Could not update lead status.', true);
        return;
      }

      lead.status = nextStatus;
      selectEl.dataset.status = nextStatus;
      updateStats(allLeads);
      showFeedback(`Updated ${lead.name} to "${nextStatus}".`);

      if (statusFilter && statusFilter.value) {
        applyFilters();
      }
    } catch {
      selectEl.value = previousStatus;
      selectEl.dataset.status = previousStatus;
      showFeedback('Network error while updating status.', true);
    } finally {
      selectEl.disabled = false;
    }
  }

  function createCell(label, text, className = '') {
    const td = document.createElement('td');
    td.dataset.label = label;
    if (className) td.className = className;
    td.textContent = text;
    return td;
  }

  function renderLeadsTable(leads) {
    if (!leadsTbody) return;
    leadsTbody.replaceChildren();

    if (countLabel) {
      const noun = leads.length === 1 ? 'lead' : 'leads';
      countLabel.textContent = `Showing ${leads.length} ${noun} (newest first)`;
    }

    if (leads.length === 0) {
      if (emptyState) emptyState.hidden = false;
      return;
    }

    if (emptyState) emptyState.hidden = true;

    const fragment = document.createDocumentFragment();

    leads.forEach((lead) => {
      const tr = document.createElement('tr');

      tr.appendChild(createCell('Date', formatDate(lead.created_at), 'admin-cell-date'));
      tr.appendChild(createCell('Name', lead.name || '—', 'admin-cell-name'));
      tr.appendChild(createCell('Phone', lead.phone || '—', 'admin-cell-phone'));
      tr.appendChild(createCell('Business', lead.business || '—'));
      tr.appendChild(createCell('Service', lead.service || '—'));
      tr.appendChild(createCell('Budget', lead.budget || '—'));
      tr.appendChild(createCell('Message', lead.message || '—', 'admin-cell-message'));

      const statusTd = document.createElement('td');
      statusTd.dataset.label = 'Status';
      const select = document.createElement('select');
      select.className = 'admin-status-select';
      select.setAttribute('aria-label', `Status for ${lead.name || 'lead'}`);
      const currentStatus = STATUS_OPTIONS.includes(lead.status) ? lead.status : 'New';
      select.dataset.status = currentStatus;

      STATUS_OPTIONS.forEach((statusOption) => {
        const opt = document.createElement('option');
        opt.value = statusOption;
        opt.textContent = statusOption;
        select.appendChild(opt);
      });
      select.value = currentStatus;

      select.addEventListener('change', () => {
        handleStatusUpdate(lead, select.value, select);
      });
      statusTd.appendChild(select);
      tr.appendChild(statusTd);

      const actionTd = document.createElement('td');
      actionTd.dataset.label = 'Action';
      const waUrl = buildWhatsAppUrl(lead.phone);
      const waLink = document.createElement('a');
      waLink.className = 'admin-wa-btn';
      waLink.textContent = 'Open WhatsApp';
      if (waUrl) {
        waLink.href = waUrl;
        waLink.target = '_blank';
        waLink.rel = 'noopener noreferrer';
      } else {
        waLink.href = '#';
        waLink.setAttribute('aria-disabled', 'true');
      }
      actionTd.appendChild(waLink);
      tr.appendChild(actionTd);

      fragment.appendChild(tr);
    });

    leadsTbody.appendChild(fragment);
  }

  function sanitizeCsvCell(value) {
    let str = String(value ?? '').replace(/\r?\n/g, ' ');
    if (/^[=+\-@\t\r]/.test(str)) {
      str = `'${str}`;
    }
    return `"${str.replace(/"/g, '""')}"`;
  }

  function exportCsv() {
    if (filteredLeads.length === 0) {
      showFeedback('There are no leads in the current view to export.', true);
      return;
    }

    const headers = [
      'Date',
      'Name',
      'Phone',
      'Business',
      'Service',
      'Budget',
      'Message',
      'Status',
    ];

    const rows = filteredLeads.map((lead) => [
      formatDate(lead.created_at),
      lead.name || '',
      lead.phone || '',
      lead.business || '',
      lead.service || '',
      lead.budget || '',
      lead.message || '',
      lead.status || 'New',
    ]);

    const csvLines = [headers, ...rows].map((row) => row.map(sanitizeCsvCell).join(','));
    const blob = new Blob([csvLines.join('\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);

    const anchor = document.createElement('a');
    anchor.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    anchor.download = `brand-spark-studio-leads-${stamp}.csv`;
    document.body.appendChild(anchor);
    anchor.click();
    document.body.removeChild(anchor);
    URL.revokeObjectURL(url);
  }

  async function fetchLeads(password) {
    const response = await fetch('/.netlify/functions/get-leads', {
      method: 'GET',
      headers: {
        'X-Admin-Password': password,
      },
    });

    let data = {};
    try {
      data = await response.json();
    } catch {
      data = {};
    }

    if (!response.ok) {
      const error = new Error(data.error || 'Unable to load leads.');
      error.status = response.status;
      throw error;
    }

    return Array.isArray(data.leads) ? data.leads : [];
  }

  function handleLogout(reasonMessage = '') {
    sessionPassword = '';
    allLeads = [];
    filteredLeads = [];
    if (leadsTbody) leadsTbody.replaceChildren();
    clearFeedback();
    if (dashboardView) dashboardView.hidden = true;
    if (logoutBtn) logoutBtn.hidden = true;
    if (loginView) loginView.hidden = false;
    if (loginForm) loginForm.reset();
    if (reasonMessage) {
      showLoginError(reasonMessage);
    } else {
      clearLoginError();
    }
    if (passwordInput) passwordInput.focus();
  }

  if (loginForm) {
    loginForm.addEventListener('submit', async (event) => {
      event.preventDefault();
      clearLoginError();

      const candidate = passwordInput ? passwordInput.value.trim() : '';
      if (!candidate) {
        showLoginError('Please enter your admin password.');
        if (passwordInput) passwordInput.focus();
        return;
      }

      if (loginBtn) {
        loginBtn.disabled = true;
        loginBtn.textContent = 'Verifying...';
      }

      try {
        const leads = await fetchLeads(candidate);
        sessionPassword = candidate;
        allLeads = leads;
        updateStats(allLeads);
        applyFilters();

        if (passwordInput) passwordInput.value = '';
        if (loginView) loginView.hidden = true;
        if (dashboardView) dashboardView.hidden = false;
        if (logoutBtn) logoutBtn.hidden = false;
      } catch (error) {
        showLoginError(error.message || 'Unable to sign in right now.');
      } finally {
        if (loginBtn) {
          loginBtn.disabled = false;
          loginBtn.textContent = 'Unlock Dashboard';
        }
      }
    });
  }

  if (logoutBtn) {
    logoutBtn.addEventListener('click', () => handleLogout(''));
  }

  if (refreshBtn) {
    refreshBtn.addEventListener('click', async () => {
      if (!sessionPassword) return;
      clearFeedback();
      refreshBtn.disabled = true;
      refreshBtn.textContent = 'Refreshing...';

      try {
        allLeads = await fetchLeads(sessionPassword);
        updateStats(allLeads);
        applyFilters();
        showFeedback('Lead list refreshed.');
      } catch (error) {
        if (error.status === 401) {
          handleLogout('Your session password was rejected. Please sign in again.');
        } else {
          showFeedback(error.message || 'Unable to refresh leads.', true);
        }
      } finally {
        refreshBtn.disabled = false;
        refreshBtn.textContent = 'Refresh';
      }
    });
  }

  if (exportCsvBtn) {
    exportCsvBtn.addEventListener('click', exportCsv);
  }

  [searchInput, statusFilter, serviceFilter].forEach((control) => {
    if (!control) return;
    control.addEventListener('input', applyFilters);
    control.addEventListener('change', applyFilters);
  });
})();
