import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';
import { searchLocalNoviSadAddresses } from './ns-streets.js';

const SUPABASE_URL = 'https://piylbcgjwpxjumqjhnyt.supabase.co';
const SUPABASE_ANON_KEY = 'eyJhbGciOiJIUzI1NiIsInR5cCI6IkpXVCJ9.eyJpc3MiOiJzdXBhYmFzZSIsInJlZiI6InBpeWxiY2dqd3B4anVtcWpobnl0Iiwicm9sZSI6ImFub24iLCJpYXQiOjE3OTM5NDExNDcsImV4cCI6MjEwOTUxNzE0N30.mlz0jucAAHlrZ0V-DqdpLMWBs9qC4KPGFH7TCkWVJCQ';
const COMPANY_PORTAL_VERSION = 'company-portal v0.5.34';
const MAX_DEBUG_LOGS = 250;
const FREQUENT_CUSTOMERS_STORAGE_KEY = 'flash_company_frequent_customers_v1';

const debugLogs = [];
function companyLog(tag, message) {
  const now = new Date();
  const ts = now.toTimeString().slice(0, 8) + '.' + String(now.getMilliseconds()).padStart(3, '0');
  const line = `[${ts}] [${tag}] ${message}`;
  debugLogs.push(line);
  if (debugLogs.length > MAX_DEBUG_LOGS) debugLogs.shift();
}

const supabase = createClient(SUPABASE_URL, SUPABASE_ANON_KEY);

const state = {
  user: null,
  company: null,
  member: null,
  memberRole: 'owner',
  memberBranchId: null,
  teamMembers: [],
  invitesClaimedForUid: null,
  passwordRecoveryMode: false,
  lastSignupEmail: '',
  branches: [],
  orders: [],
  ordersTab: 'active',
  pendingOrderDraft: null,
  filters: {
    search: '',
    branchId: '',
    status: '',
    dateRange: 'all',
  },
  regBranches: [],
  waypoints: [],
  selectedDelivery: { address: '', lat: 0, lng: 0, pickedDisplay: '' },
  newBranchGeo: { address: '', lat: 0, lng: 0, pickedDisplay: '' },
  osrmCache: new Map(),
  osrmInflight: new Map(),
  prevOrdersSnap: new Map(),
  ordersLoadSeq: 0,
  ordersReloadTimer: null,
  lastPollAt: 0,
  realtimeChannel: null,
  realtimeCompanyId: null,
  refreshTimer: null,
};

// --- DOM Elements ---
const authOverlayEl = document.getElementById('co-auth-overlay');
const authTabsEl = document.getElementById('co-auth-tabs');
const tabAuthLoginBtn = document.getElementById('tab-co-auth-login');
const tabAuthRegisterBtn = document.getElementById('tab-co-auth-register');
const emailLoginForm = document.getElementById('co-email-login-form');
const loginEmailEl = document.getElementById('co-login-email');
const loginPasswordEl = document.getElementById('co-login-password');
const btnForgotOpen = document.getElementById('btn-co-forgot-open');
const btnEmailLogin = document.getElementById('btn-co-email-login');
const emailRegisterForm = document.getElementById('co-email-register-form');
const authRegFullNameEl = document.getElementById('co-reg-fullname');
const authRegEmailEl = document.getElementById('co-reg-email');
const authRegPasswordEl = document.getElementById('co-reg-password');
const authRegPasswordConfirmEl = document.getElementById('co-reg-password-confirm');
const btnEmailRegister = document.getElementById('btn-co-email-register');
const btnResendConfirm = document.getElementById('btn-co-resend-confirm');
const resetRequestForm = document.getElementById('co-reset-request-form');
const resetEmailEl = document.getElementById('co-reset-email');
const btnResetSend = document.getElementById('btn-co-reset-send');
const btnResetBack = document.getElementById('btn-co-reset-back');
const newPasswordForm = document.getElementById('co-new-password-form');
const newPasswordEl = document.getElementById('co-new-password');
const newPasswordConfirmEl = document.getElementById('co-new-password-confirm');
const btnNewPasswordSave = document.getElementById('btn-co-new-password-save');
const authDividerEl = document.getElementById('co-auth-divider');
const btnGoogleLogin = document.getElementById('btn-co-google-login');
const authStatusEl = document.getElementById('co-auth-status');
const shellEl = document.getElementById('co-shell');
const approvalPillEl = document.getElementById('co-approval-pill');
const userLabelEl = document.getElementById('co-user-label');
const btnTeamTop = document.getElementById('btn-co-team');
const teamCountEl = document.getElementById('co-team-count');
const btnBranchesTop = document.getElementById('btn-co-branches');
const branchesCountEl = document.getElementById('co-branches-count');
const btnOpenDebug = document.getElementById('btn-co-open-debug');
const btnRefresh = document.getElementById('btn-co-refresh');
const btnLogout = document.getElementById('btn-co-logout');

const onboardingEl = document.getElementById('co-onboarding');
const tabOnbCreateBtn = document.getElementById('tab-onb-create');
const tabOnbJoinBtn = document.getElementById('tab-onb-join');
const createPaneEl = document.getElementById('co-create-pane');
const joinPaneEl = document.getElementById('co-join-pane');
const joinForm = document.getElementById('co-join-form');
const joinCompanyCodeEl = document.getElementById('join-company-code');
const joinFullNameEl = document.getElementById('join-full-name');
const joinStatusEl = document.getElementById('join-status');
const btnJoinSubmit = document.getElementById('btn-join-submit');
const registerForm = document.getElementById('co-register-form');
const regCompanyNameEl = document.getElementById('reg-company-name');
const regContactNameEl = document.getElementById('reg-contact-name');
const regPhoneEl = document.getElementById('reg-phone');
const regPibEl = document.getElementById('reg-pib');
const regNotesEl = document.getElementById('reg-notes');
const btnRegAddBranch = document.getElementById('btn-reg-add-branch');
const regBranchesListEl = document.getElementById('reg-branches-list');
const regStatusEl = document.getElementById('reg-status');
const btnRegSubmit = document.getElementById('btn-reg-submit');

const pendingBannerEl = document.getElementById('co-pending-banner');
const pendingTitleEl = document.getElementById('co-pending-title');
const pendingDescEl = document.getElementById('co-pending-desc');
const pendingBranchesPreviewEl = document.getElementById('co-pending-branches-preview');
const btnPendingEditBranches = document.getElementById('btn-pending-edit-branches');
const btnPendingCheck = document.getElementById('btn-pending-check');

const workspaceEl = document.getElementById('co-workspace');
const orderForm = document.getElementById('co-order-form');
const branchSelectEl = document.getElementById('co-branch-select');
const btnManageBranchesInline = document.getElementById('btn-co-manage-branches-inline');
const selectedBranchInfoEl = document.getElementById('co-selected-branch-info');
const btnAddWaypoint = document.getElementById('btn-co-add-waypoint');
const waypointsContainerEl = document.getElementById('co-waypoints-container');
const deliveryInputEl = document.getElementById('co-delivery-input');
const deliveryCoordHintEl = document.getElementById('co-delivery-coord-hint');
const deliverySuggestionsEl = document.getElementById('co-delivery-suggestions');
const frequentCustomersWrapEl = document.getElementById('co-frequent-customers-wrap');
const frequentCustomersListEl = document.getElementById('co-frequent-customers-list');
const customerPhoneEl = document.getElementById('co-customer-phone');
const phoneSuggestionsEl = document.getElementById('co-phone-suggestions');
const goodsCostEl = document.getElementById('co-goods-cost');
const paymentSelectEl = document.getElementById('co-payment-select');
const tariffSelectEl = document.getElementById('co-tariff-select');
const orderNotesEl = document.getElementById('co-order-notes');
const orderFeedbackEl = document.getElementById('co-order-feedback');
const btnSubmitOrder = document.getElementById('btn-co-submit-order');

const tabActiveBtn = document.getElementById('tab-co-active');
const tabHistoryBtn = document.getElementById('tab-co-history');
const activeCountEl = document.getElementById('co-active-count');
const historyCountEl = document.getElementById('co-history-count');
const filterSearchEl = document.getElementById('co-filter-search');
const filterBranchEl = document.getElementById('co-filter-branch');
const filterStatusEl = document.getElementById('co-filter-status');
const filterDateEl = document.getElementById('co-filter-date');
const filterSummaryEl = document.getElementById('co-filter-summary');
const btnExportCsv = document.getElementById('btn-co-export-csv');
const btnFilterReset = document.getElementById('btn-co-filter-reset');
const statsBarEl = document.getElementById('co-stats-bar');
const ordersListEl = document.getElementById('co-orders-list');

const debugModalEl = document.getElementById('co-debug-modal');
const btnCloseDebug = document.getElementById('btn-co-close-debug');
const debugCategoryEl = document.getElementById('co-debug-category');
const debugCommentEl = document.getElementById('co-debug-comment');
const debugIncludeLogsEl = document.getElementById('co-debug-include-logs');
const debugLogCountEl = document.getElementById('co-debug-log-count');
const debugLogPreviewEl = document.getElementById('co-debug-log-preview');
const debugSendStatusEl = document.getElementById('co-debug-send-status');
const btnCopyDebugLog = document.getElementById('btn-co-copy-debug-log');
const btnSendDebugReport = document.getElementById('btn-co-send-debug-report');

const confirmOrderModalEl = document.getElementById('co-confirm-order-modal');
const btnCloseConfirmOrder = document.getElementById('btn-co-close-confirm');
const confirmOrderBodyEl = document.getElementById('co-confirm-order-body');
const confirmOrderStatusEl = document.getElementById('co-confirm-order-status');
const btnConfirmOrderEdit = document.getElementById('btn-co-confirm-edit');
const btnConfirmOrderSend = document.getElementById('btn-co-confirm-send');

const branchesModalEl = document.getElementById('co-branches-modal');
const btnCloseBranchesModal = document.getElementById('btn-close-co-branches');
const branchesModalListEl = document.getElementById('co-branches-list');
const addBranchForm = document.getElementById('co-add-branch-form');
const newBranchNameEl = document.getElementById('new-branch-name');
const newBranchPhoneEl = document.getElementById('new-branch-phone');
const newBranchAddressEl = document.getElementById('new-branch-address');
const newBranchSuggestionsEl = document.getElementById('new-branch-suggestions');
const newBranchDefaultEl = document.getElementById('new-branch-default');
const newBranchFeedbackEl = document.getElementById('new-branch-feedback');
const btnSaveNewBranch = document.getElementById('btn-save-new-branch');

const teamModalEl = document.getElementById('co-team-modal');
const btnCloseTeamModal = document.getElementById('btn-close-co-team');
const teamJoinCodeEl = document.getElementById('co-team-join-code');
const btnCopyJoinCode = document.getElementById('btn-co-copy-join-code');
const btnRegenJoinCode = document.getElementById('btn-co-regen-join-code');
const inviteMemberForm = document.getElementById('co-invite-member-form');
const inviteMemberEmailEl = document.getElementById('invite-member-email');
const inviteMemberNameEl = document.getElementById('invite-member-name');
const inviteMemberBranchEl = document.getElementById('invite-member-branch');
const inviteMemberFeedbackEl = document.getElementById('invite-member-feedback');
const btnInviteMemberSubmit = document.getElementById('btn-invite-member-submit');
const teamListEl = document.getElementById('co-team-list');

function getCompanyId() {
  return state.company?.user_id || state.member?.company_user_id || state.user?.id || null;
}

function isCompanyOwner() {
  if (!state.user || !state.company) return false;
  return state.company.user_id === state.user.id || state.memberRole === 'owner';
}

// --- Utilities ---
function escapeHtml(text) {
  return String(text ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function showFeedback(el, msg, isErr = false) {
  if (!el) return;
  if (!msg) {
    el.className = 'form-feedback hidden';
    el.textContent = '';
    return;
  }
  el.className = `form-feedback ${isErr ? 'err' : 'ok'}`;
  el.textContent = msg;
}

function encodePaymentMeta(pay, timeTariff) {
  return `${pay || 'CASH'}|LEGAL_ENTITY|${timeTariff || 'DAY'}`;
}

function isTransitStop(osmKey, osmValue) {
  const k = String(osmKey || '').toLowerCase();
  const v = String(osmValue || '').toLowerCase();
  return k === 'public_transport' || ['bus_stop', 'tram_stop', 'platform', 'stop_position', 'bus_station', 'station'].includes(v);
}

const nominatimCache = new Map();
let nominatimLastReqMs = 0;

async function searchNominatim(query) {
  const trimmed = String(query || '').trim();
  if (trimmed.length < 2) return [];
  const qFull = /novi\s*sad/i.test(trimmed) ? `${trimmed}, Serbia` : `${trimmed}, Novi Sad, Serbia`;
  const cacheKey = qFull.toLowerCase();
  if (nominatimCache.has(cacheKey)) return nominatimCache.get(cacheKey);
  try {
    const nowMs = Date.now();
    const waitMs = Math.max(0, nominatimLastReqMs + 1100 - nowMs);
    nominatimLastReqMs = nowMs + waitMs;
    if (waitMs > 0) {
      await new Promise((r) => setTimeout(r, waitMs));
    }
    const res = await fetch(`https://nominatim.openstreetmap.org/search?q=${encodeURIComponent(qFull)}&format=jsonv2&addressdetails=1&limit=5&countrycodes=rs`);
    if (!res.ok) return [];
    const arr = await res.json();
    if (!Array.isArray(arr)) return [];
    const mapped = arr
      .filter((it) => !isTransitStop(it.class, it.type))
      .map((it) => {
        const a = it.address || {};
        const road = a.road || a.pedestrian || a.footway || it.name || '';
        const num = a.house_number ? ` ${a.house_number}` : '';
        const city = a.city || a.town || a.village || 'Novi Sad';
        const address = `${road}${num}, ${city}`.trim();
        const poiName = it.name && it.name !== road ? it.name : null;
        const display = [poiName, `${road}${num}`, city].filter(Boolean).join(', ');
        return {
          name: poiName,
          address,
          lat: Number(it.lat || 0),
          lng: Number(it.lon || 0),
          display,
          hasHouseNumber: Boolean(a.house_number),
        };
      })
      .filter((x) => x.address && x.lat && x.lng);
    if (nominatimCache.size >= 100) {
      const oldest = nominatimCache.keys().next().value;
      if (oldest) nominatimCache.delete(oldest);
    }
    nominatimCache.set(cacheKey, mapped);
    return mapped;
  } catch (_) {
    return [];
  }
}

async function searchAddressNoviSad(query) {
  const q = String(query || '').trim();
  if (q.length < 2) return [];
  // Autocomplete on typing uses Photon only; Nominatim is reserved for explicit submit fallback
  const nomPromise = Promise.resolve([]);
  const photonCtrl = new AbortController();
  const photonTimer = setTimeout(() => photonCtrl.abort(), 5000);
  const photonPromise = fetch(
    `https://photon.komoot.io/api/?q=${encodeURIComponent(q + ' Novi Sad')}&lat=45.255&lon=19.845&limit=8`,
    { signal: photonCtrl.signal },
  )
    .then((res) => res.json())
    .then((json) => (json.features || [])
      .filter((f) => {
        const p = f.properties || {};
        return !isTransitStop(p.osm_key, p.osm_value);
      })
      .map((f) => {
        const p = f.properties || {};
        const street = p.street || p.name || '';
        const num = p.housenumber ? ` ${p.housenumber}` : '';
        const city = p.city || 'Novi Sad';
        const label = [p.name && p.name !== street ? p.name : null, `${street}${num}`, city].filter(Boolean).join(', ');
        return {
          name: p.name && p.name !== street ? p.name : null,
          address: `${street}${num}, ${city}`.trim(),
          lat: f.geometry.coordinates[1],
          lng: f.geometry.coordinates[0],
          display: label,
          hasHouseNumber: Boolean(p.housenumber),
        };
      }))
    .catch(() => [])
    .finally(() => clearTimeout(photonTimer));

  const [nomRaw, photonMatches] = await Promise.all([nomPromise, photonPromise]);
  const nomMatches = [...nomRaw].sort((a, b) => Number(Boolean(b.hasHouseNumber)) - Number(Boolean(a.hasHouseNumber)));
  const seen = new Set();
  const merged = [];
  for (const item of [...nomMatches, ...photonMatches]) {
    const key = String(item.address || '').trim().toLowerCase();
    if (!key || seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
    if (merged.length >= 8) break;
  }
  return merged;
}

async function resolveFallbackGeocode(text) {
  const trimmed = String(text || '').trim();
  if (!trimmed) return { name: null, address: '', lat: 0, lng: 0 };
  if (/\d/.test(trimmed)) {
    const nom = await searchNominatim(trimmed);
    const exact = nom.find((x) => x.hasHouseNumber) || nom[0];
    if (exact) return exact;
  }
  const matches = await searchAddressNoviSad(trimmed);
  return matches[0] || { name: null, address: trimmed, lat: 0, lng: 0 };
}

function wireAutocomplete(inputEl, listEl, onPick) {
  let timer = null;
  let searchSeq = 0;
  let currentItems = [];
  let activeIndex = -1;

  const updateActiveHighlight = () => {
    if (!listEl) return;
    const els = listEl.querySelectorAll('.suggestion-item');
    els.forEach((el, i) => el.classList.toggle('active', i === activeIndex));
    if (activeIndex >= 0 && els[activeIndex]) {
      els[activeIndex].scrollIntoView({ block: 'nearest' });
    }
  };

  const closeList = () => {
    clearTimeout(timer);
    searchSeq++;
    currentItems = [];
    activeIndex = -1;
    listEl?.classList.add('hidden');
  };

  const renderItems = (items) => {
    if (!listEl) return;
    listEl.innerHTML = '';
    currentItems = items;
    activeIndex = -1;
    if (!items.length) {
      listEl.classList.add('hidden');
      return;
    }
    items.forEach((item, idx) => {
      const div = document.createElement('div');
      div.className = 'suggestion-item';
      div.textContent = item.display;
      div.addEventListener('mouseenter', () => {
        activeIndex = idx;
        updateActiveHighlight();
      });
      div.addEventListener('pointerdown', (e) => {
        e.preventDefault();
        closeList();
        onPick(item);
      });
      listEl.appendChild(div);
    });
    listEl.classList.remove('hidden');
  };

  inputEl?.addEventListener('input', () => {
    clearTimeout(timer);
    const seq = ++searchSeq;
    const raw = inputEl.value || '';
    const localItems = searchLocalNoviSadAddresses(raw, 8);
    if (localItems.length > 0) {
      renderItems(localItems);
      return;
    }
    timer = setTimeout(async () => {
      const items = await searchAddressNoviSad(raw);
      if (seq !== searchSeq || document.activeElement !== inputEl) {
        closeList();
        return;
      }
      renderItems(items);
    }, 350);
  });

  inputEl?.addEventListener('blur', () => {
    clearTimeout(timer);
    searchSeq++;
    setTimeout(() => closeList(), 160);
  });

  inputEl?.addEventListener('keydown', (e) => {
    const isOpen = listEl && !listEl.classList.contains('hidden') && currentItems.length > 0;
    if (e.key === 'Escape') {
      closeList();
      return;
    }
    if (!isOpen) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      activeIndex = (activeIndex + 1) % currentItems.length;
      updateActiveHighlight();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      activeIndex = activeIndex <= 0 ? currentItems.length - 1 : activeIndex - 1;
      updateActiveHighlight();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      const picked = currentItems[activeIndex >= 0 ? activeIndex : 0];
      if (picked) {
        onPick(picked);
        e._autocompletePicked = true;
      }
      closeList();
    }
  });
}

// --- OSRM & ETA Helpers ---
function vehicleEtaFactor(vehicleType) {
  switch ((vehicleType || 'CAR').toUpperCase()) {
    case 'BIKE':
    case 'BICYCLE':
      return 2.15;
    case 'MOTORCYCLE':
    case 'SCOOTER':
      return 1.08;
    case 'WALKING':
    case 'FOOT':
      return 4.5;
    default:
      return 1.35;
  }
}

function haversineMeters(a, b) {
  const R = 6371000;
  const dLat = ((b[0] - a[0]) * Math.PI) / 180;
  const dLng = ((b[1] - a[1]) * Math.PI) / 180;
  const s1 = Math.sin(dLat / 2);
  const s2 = Math.sin(dLng / 2);
  const c = s1 * s1 + Math.cos((a[0] * Math.PI) / 180) * Math.cos((b[0] * Math.PI) / 180) * s2 * s2;
  return 2 * R * Math.atan2(Math.sqrt(c), Math.sqrt(Math.max(0, 1 - c)));
}

function buildFallbackRoute(points, vehicleType) {
  const factor = vehicleEtaFactor(vehicleType);
  let totalDist = 0;
  let totalDur = 0;
  for (let i = 0; i < points.length - 1; i++) {
    const dist = haversineMeters(points[i], points[i + 1]) * 1.32;
    totalDist += dist;
    totalDur += (dist / (32000 / 3600)) * factor;
  }
  return { distance: totalDist, duration: totalDur, isFallback: true };
}

let osrmLastReqMs = 0;
let osrmBackoffUntilMs = 0;

async function fetchOsrmEta(points, vehicleType) {
  if (!Array.isArray(points) || points.length < 2) return null;
  const factor = vehicleEtaFactor(vehicleType);
  const key = `${factor}|${points.map((p) => `${Number(p[0]).toFixed(4)},${Number(p[1]).toFixed(4)}`).join(';')}`;
  if (state.osrmCache.has(key)) return state.osrmCache.get(key);
  if (state.osrmInflight.has(key)) return state.osrmInflight.get(key);
  if (Date.now() < osrmBackoffUntilMs) return buildFallbackRoute(points, vehicleType);

  const coordStr = points.map((p) => `${Number(p[1])},${Number(p[0])}`).join(';');
  const url = `https://router.project-osrm.org/route/v1/driving/${coordStr}?overview=false&steps=false`;
  const promise = (async () => {
    let tId = null;
    try {
      const nowMs = Date.now();
      const waitMs = Math.max(0, osrmLastReqMs + 350 - nowMs);
      osrmLastReqMs = nowMs + waitMs;
      if (waitMs > 0) {
        await new Promise((r) => setTimeout(r, waitMs));
      }
      if (Date.now() < osrmBackoffUntilMs) {
        return buildFallbackRoute(points, vehicleType);
      }
      const controller = new AbortController();
      tId = setTimeout(() => controller.abort(), 5000);
      const res = await fetch(url, { signal: controller.signal });
      if (res.status === 429) {
        osrmBackoffUntilMs = Date.now() + 15000;
        companyLog('OSRM/429', 'Rate limit — 15s fallback backoff');
        throw new Error('HTTP 429');
      }
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const json = await res.json();
      const route = json?.routes?.[0];
      if (!route) throw new Error('No route');
      const result = {
        distance: Number(route.distance || 0),
        duration: Number(route.duration || 0) * factor,
        isFallback: false,
      };
      if (state.osrmCache.size > 120) {
        const oldest = state.osrmCache.keys().next().value;
        if (oldest) state.osrmCache.delete(oldest);
      }
      state.osrmCache.set(key, result);
      return result;
    } catch (_) {
      return buildFallbackRoute(points, vehicleType);
    } finally {
      clearTimeout(tId);
      state.osrmInflight.delete(key);
    }
  })();

  state.osrmInflight.set(key, promise);
  return promise;
}

function formatDurationMin(seconds) {
  const mins = Math.max(1, Math.round(Number(seconds || 0) / 60));
  return `${mins} min`;
}

function formatKm(meters) {
  return `${(Number(meters || 0) / 1000).toFixed(1)} km`;
}

function parseWaypoints(raw) {
  if (!raw) return [];
  try {
    const parsed = typeof raw === 'string' ? JSON.parse(raw) : raw;
    return Array.isArray(parsed) ? parsed : [];
  } catch (_) {
    return [];
  }
}

// --- Onboarding Multi-Branch Builder ---
function addRegBranchDraft(initial = {}) {
  state.regBranches.push({
    branch_name: initial.branch_name || (state.regBranches.length === 0 ? 'Glavna filijala' : `Filijala ${state.regBranches.length + 1}`),
    address: initial.address || '',
    lat: Number(initial.lat || 0),
    lng: Number(initial.lng || 0),
    phone: initial.phone || '',
    is_default: state.regBranches.length === 0 ? true : Boolean(initial.is_default),
  });
  renderRegBranches();
}

function renderRegBranches() {
  if (!regBranchesListEl) return;
  regBranchesListEl.innerHTML = '';
  state.regBranches.forEach((b, idx) => {
    const card = document.createElement('div');
    card.className = 'branch-row-card';
    const hasCoords = Boolean(b.lat && b.lng);
    card.innerHTML = `
      <div class="branch-row-head">
        <strong>Filijala #${idx + 1}</strong>
        <div style="display:flex;align-items:center;gap:10px">
          <label class="checkbox-row">
            <input type="radio" name="reg-default-branch" ${b.is_default ? 'checked' : ''} />
            <span>Podrazumevana</span>
          </label>
          ${state.regBranches.length > 1 ? '<button type="button" class="btn btn-xs btn-danger act-del-branch">Ukloni</button>' : ''}
        </div>
      </div>
      <div class="grid-2">
        <div class="field">
          <label>Naziv filijale *</label>
          <input type="text" class="reg-b-name" value="${escapeHtml(b.branch_name)}" placeholder="npr. Centar / Liman" required />
        </div>
        <div class="field">
          <label>Telefon filijale</label>
          <input type="tel" class="reg-b-phone" value="${escapeHtml(b.phone)}" placeholder="06x xxx xxxx" />
        </div>
      </div>
      <div class="field autocomplete-field">
        <label>Adresa preuzimanja *</label>
        <input type="text" class="reg-b-addr" value="${escapeHtml(b.address)}" placeholder="Ulica i broj, Novi Sad" autocomplete="off" required />
        <div class="reg-b-coord ${hasCoords ? 'coord-ok' : 'coord-warn'}">
          ${hasCoords ? `✓ Koordinate pronađene (${b.lat.toFixed(4)}, ${b.lng.toFixed(4)})` : 'Izaberite predlog iz liste radi tačne GPS lokacije'}
        </div>
        <div class="suggestions hidden reg-b-sug"></div>
      </div>
    `;
    const nameEl = card.querySelector('.reg-b-name');
    const phoneEl = card.querySelector('.reg-b-phone');
    const addrEl = card.querySelector('.reg-b-addr');
    const coordEl = card.querySelector('.reg-b-coord');
    const sugEl = card.querySelector('.reg-b-sug');
    const defRadio = card.querySelector('input[type="radio"]');

    nameEl?.addEventListener('input', () => { b.branch_name = nameEl.value; });
    phoneEl?.addEventListener('input', () => { b.phone = phoneEl.value; });
    addrEl?.addEventListener('input', () => {
      b.address = addrEl.value;
      b.lat = 0;
      b.lng = 0;
      if (coordEl) {
        coordEl.className = 'reg-b-coord coord-warn';
        coordEl.textContent = 'Izaberite predlog iz liste radi tačne GPS lokacije';
      }
    });
    defRadio?.addEventListener('change', () => {
      state.regBranches.forEach((item, i) => { item.is_default = (i === idx); });
    });
    card.querySelector('.act-del-branch')?.addEventListener('click', () => {
      const wasDefault = b.is_default;
      state.regBranches.splice(idx, 1);
      if (wasDefault && state.regBranches[0]) state.regBranches[0].is_default = true;
      renderRegBranches();
    });
    wireAutocomplete(addrEl, sugEl, (picked) => {
      if (picked.isLocalStreetOnly) {
        b.address = picked.streetPrefix;
        b.lat = picked.lat;
        b.lng = picked.lng;
        if (addrEl) {
          addrEl.value = picked.streetPrefix;
          addrEl.focus();
        }
        if (coordEl) {
          coordEl.className = 'reg-b-coord';
          coordEl.textContent = `Dodajte kućni broj (npr. ${picked.streetName} 5)`;
        }
        return;
      }
      b.address = picked.address;
      b.lat = picked.lat;
      b.lng = picked.lng;
      if (addrEl) addrEl.value = picked.address;
      if (coordEl) {
        coordEl.className = picked.needsCoordRefine ? 'reg-b-coord' : 'reg-b-coord coord-ok';
        coordEl.textContent = picked.needsCoordRefine
          ? `✓ Adresa spremna (${picked.address})`
          : `✓ Koordinate pronađene (${b.lat.toFixed(4)}, ${b.lng.toFixed(4)})`;
      }
    });
    regBranchesListEl.appendChild(card);
  });
}

btnRegAddBranch?.addEventListener('click', () => addRegBranchDraft());

registerForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.user) return;
  showFeedback(regStatusEl, '');
  const companyName = regCompanyNameEl.value.trim();
  const phone = regPhoneEl.value.trim();
  if (!companyName || !phone) {
    showFeedback(regStatusEl, 'Unesite naziv firme i kontakt telefon.', true);
    return;
  }
  if (!state.regBranches.length) {
    showFeedback(regStatusEl, 'Dodajte barem jednu filijalu.', true);
    return;
  }

  btnRegSubmit.disabled = true;
  btnRegSubmit.textContent = 'Šaljem registraciju...';
  try {
    const resolvedBranches = [];
    for (let i = 0; i < state.regBranches.length; i++) {
      const b = state.regBranches[i];
      const bName = (b.branch_name || '').trim();
      const bAddrRaw = (b.address || '').trim();
      if (!bName || !bAddrRaw) {
        showFeedback(regStatusEl, `Popunite naziv i adresu za Filijalu #${i + 1}.`, true);
        return;
      }
      let finalAddr = bAddrRaw;
      let lat = Number(b.lat || 0);
      let lng = Number(b.lng || 0);
      if (!lat || !lng) {
        const geo = await resolveFallbackGeocode(bAddrRaw);
        finalAddr = geo.address || bAddrRaw;
        lat = Number(geo.lat || 0);
        lng = Number(geo.lng || 0);
      }
      if (!lat || !lng) {
        showFeedback(regStatusEl, `Nismo pronašli koordinate za "${bAddrRaw}" (Filijala #${i + 1}). Izaberite predlog iz padajuće liste.`, true);
        return;
      }
      resolvedBranches.push({
        company_user_id: state.user.id,
        branch_name: bName,
        address: finalAddr,
        lat,
        lng,
        phone: (b.phone || '').trim() || phone,
        is_default: Boolean(b.is_default),
        is_active: true,
      });
    }
    if (!resolvedBranches.some((x) => x.is_default) && resolvedBranches[0]) {
      resolvedBranches[0].is_default = true;
    }

    const { error: accErr } = await supabase.from('company_accounts').insert({
      user_id: state.user.id,
      email: state.user.email || null,
      company_name: companyName,
      contact_name: regContactNameEl.value.trim() || null,
      phone,
      pib: regPibEl.value.trim() || null,
      notes: regNotesEl.value.trim() || null,
      is_approved: false,
      approved_at: null,
      approved_by: null,
    });
    if (accErr) throw accErr;

    const { error: brErr } = await supabase.from('company_branches').insert(resolvedBranches);
    if (brErr) throw brErr;

    await loadPortalData();
  } catch (err) {
    showFeedback(regStatusEl, `Greška pri registraciji: ${err?.message || err}`, true);
  } finally {
    btnRegSubmit.disabled = false;
    btnRegSubmit.textContent = 'Pošalji registraciju na odobrenje';
  }
});

// --- Branch Management Modal ---
function renderBranchSelect() {
  if (!branchSelectEl) return;
  const prev = branchSelectEl.value;
  branchSelectEl.innerHTML = '';
  const activeBranches = state.branches.filter((b) => b.is_active !== false);
  if (!activeBranches.length) {
    const opt = document.createElement('option');
    opt.value = '';
    opt.textContent = '-- Dodajte filijalu da biste slali porudžbine --';
    branchSelectEl.appendChild(opt);
    if (selectedBranchInfoEl) selectedBranchInfoEl.textContent = '';
    return;
  }
  activeBranches.forEach((b) => {
    if (state.memberBranchId && !isCompanyOwner() && b.id !== state.memberBranchId) return;
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = `${b.is_default ? '★ ' : ''}${b.branch_name} — ${b.address}`;
    branchSelectEl.appendChild(opt);
  });
  const chosen = (state.memberBranchId && !isCompanyOwner() ? activeBranches.find((b) => b.id === state.memberBranchId) : null)
    || activeBranches.find((b) => b.id === prev)
    || activeBranches.find((b) => b.is_default)
    || activeBranches[0];
  if (chosen) branchSelectEl.value = chosen.id;
  branchSelectEl.disabled = Boolean(state.memberBranchId && !isCompanyOwner());
  updateSelectedBranchHint();
}

function updateSelectedBranchHint() {
  if (!selectedBranchInfoEl) return;
  const b = state.branches.find((x) => x.id === branchSelectEl?.value);
  if (!b) {
    selectedBranchInfoEl.textContent = '';
    return;
  }
  selectedBranchInfoEl.textContent = `Preuzimanje: ${b.address}${b.phone ? ` • Tel: ${b.phone}` : ''}`;
}

branchSelectEl?.addEventListener('change', updateSelectedBranchHint);

function renderBranchesModal() {
  if (branchesCountEl) branchesCountEl.textContent = String(state.branches.length);
  if (!branchesModalListEl) return;
  branchesModalListEl.innerHTML = '';
  if (!state.branches.length) {
    branchesModalListEl.innerHTML = '<div class="muted small">Još uvek nema unetih filijala.</div>';
    return;
  }
  state.branches.forEach((b) => {
    const card = document.createElement('div');
    card.className = 'branch-row-card';
    card.innerHTML = `
      <div class="branch-row-head">
        <div>
          <strong>${escapeHtml(b.branch_name)}</strong>
          ${b.is_default ? '<span class="badge badge-ok" style="margin-left:6px">Podrazumevana</span>' : ''}
        </div>
        <div style="display:flex;gap:6px">
          ${!b.is_default ? '<button type="button" class="btn btn-xs btn-secondary act-set-default">Podrazumevana</button>' : ''}
          ${state.branches.length > 1 ? '<button type="button" class="btn btn-xs btn-danger act-delete-branch">Obriši</button>' : ''}
        </div>
      </div>
      <div class="muted small">${escapeHtml(b.address)}${b.phone ? ` • ${escapeHtml(b.phone)}` : ''}</div>
    `;
    card.querySelector('.act-set-default')?.addEventListener('click', async () => {
      const companyId = getCompanyId();
      if (!companyId) return;
      await supabase.from('company_branches').update({ is_default: false }).eq('company_user_id', companyId);
      await supabase.from('company_branches').update({ is_default: true }).eq('id', b.id);
      await loadPortalData();
      renderBranchesModal();
    });
    card.querySelector('.act-delete-branch')?.addEventListener('click', async () => {
      if (state.branches.length <= 1) return;
      if (!confirm(`Obrisati filijalu "${b.branch_name}"?`)) return;
      await supabase.from('company_branches').delete().eq('id', b.id);
      if (b.is_default) {
        const remaining = state.branches.find((x) => x.id !== b.id);
        if (remaining) {
          await supabase.from('company_branches').update({ is_default: true }).eq('id', remaining.id);
        }
      }
      await loadPortalData();
      renderBranchesModal();
    });
    branchesModalListEl.appendChild(card);
  });
}

function openBranchesModal() {
  showFeedback(newBranchFeedbackEl, '');
  renderBranchesModal();
  branchesModalEl?.classList.remove('hidden');
}

btnBranchesTop?.addEventListener('click', openBranchesModal);
btnPendingEditBranches?.addEventListener('click', openBranchesModal);
btnManageBranchesInline?.addEventListener('click', openBranchesModal);
btnCloseBranchesModal?.addEventListener('click', () => branchesModalEl?.classList.add('hidden'));
branchesModalEl?.addEventListener('click', (e) => {
  if (e.target === branchesModalEl) branchesModalEl.classList.add('hidden');
});

wireAutocomplete(newBranchAddressEl, newBranchSuggestionsEl, (picked) => {
  if (picked.isLocalStreetOnly) {
    newBranchAddressEl.value = picked.streetPrefix;
    newBranchAddressEl.focus();
    state.newBranchGeo = { address: '', lat: 0, lng: 0, pickedDisplay: '' };
    return;
  }
  newBranchAddressEl.value = picked.address;
  state.newBranchGeo = {
    address: picked.address,
    lat: picked.needsCoordRefine ? 0 : picked.lat,
    lng: picked.needsCoordRefine ? 0 : picked.lng,
    pickedDisplay: picked.needsCoordRefine ? '' : picked.address,
  };
});

addBranchForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.user || !state.company) return;
  showFeedback(newBranchFeedbackEl, '');
  const bName = newBranchNameEl.value.trim();
  const bAddrRaw = newBranchAddressEl.value.trim();
  if (!bName || !bAddrRaw) {
    showFeedback(newBranchFeedbackEl, 'Unesite naziv i adresu filijale.', true);
    return;
  }
  btnSaveNewBranch.disabled = true;
  btnSaveNewBranch.textContent = 'Čuvam...';
  try {
    let lat = state.newBranchGeo.lat;
    let lng = state.newBranchGeo.lng;
    let finalAddr = bAddrRaw;
    if (!lat || !lng || state.newBranchGeo.pickedDisplay !== bAddrRaw) {
      const geo = await resolveFallbackGeocode(bAddrRaw);
      finalAddr = geo.address || bAddrRaw;
      lat = Number(geo.lat || 0);
      lng = Number(geo.lng || 0);
    }
    if (!lat || !lng) {
      showFeedback(newBranchFeedbackEl, 'Adresa nije prepoznata na mapi. Izaberite predlog iz padajuće liste.', true);
      return;
    }
    const companyId = getCompanyId();
    if (!companyId) return;
    const setDefault = Boolean(newBranchDefaultEl.checked) || state.branches.length === 0;
    if (setDefault && state.branches.length > 0) {
      await supabase.from('company_branches').update({ is_default: false }).eq('company_user_id', companyId);
    }
    const { error } = await supabase.from('company_branches').insert({
      company_user_id: companyId,
      branch_name: bName,
      address: finalAddr,
      lat,
      lng,
      phone: newBranchPhoneEl.value.trim() || state.company.phone || null,
      is_default: setDefault,
      is_active: true,
    });
    if (error) throw error;
    addBranchForm.reset();
    state.newBranchGeo = { address: '', lat: 0, lng: 0, pickedDisplay: '' };
    showFeedback(newBranchFeedbackEl, `✅ Filijala "${bName}" uspešno dodata.`);
    await loadPortalData();
    renderBranchesModal();
  } catch (err) {
    showFeedback(newBranchFeedbackEl, `Greška: ${err?.message || err}`, true);
  } finally {
    btnSaveNewBranch.disabled = false;
    btnSaveNewBranch.textContent = 'Sačuvaj filijalu';
  }
});

// --- Order Waypoints & Delivery Autocomplete ---
function renderWaypoints() {
  if (!waypointsContainerEl) return;
  waypointsContainerEl.innerHTML = '';
  state.waypoints.forEach((wp, idx) => {
    const row = document.createElement('div');
    row.className = 'waypoint-row';
    row.innerHTML = `
      <div class="branch-row-head">
        <span class="small">Usputna stanica #${idx + 1}</span>
        <button type="button" class="btn btn-xs btn-danger act-rm-wp">Ukloni</button>
      </div>
      <div class="field autocomplete-field">
        <input type="text" class="wp-addr" value="${escapeHtml(wp.address)}" placeholder="Adresa usputne stanice..." autocomplete="off" />
        <div class="suggestions hidden wp-sug"></div>
      </div>
      <div class="grid-2">
        <div class="field">
          <input type="number" class="wp-goods" min="0" step="10" value="${Number(wp.goodsCost || 0)}" placeholder="Cena robe (RSD)" />
        </div>
        <div class="field">
          <input type="text" class="wp-note" value="${escapeHtml(wp.note)}" placeholder="Napomena za stanicu" />
        </div>
      </div>
    `;
    const addrEl = row.querySelector('.wp-addr');
    const sugEl = row.querySelector('.wp-sug');
    const goodsEl = row.querySelector('.wp-goods');
    const noteEl = row.querySelector('.wp-note');

    addrEl?.addEventListener('input', () => {
      wp.address = addrEl.value;
      wp.lat = 0;
      wp.lng = 0;
    });
    goodsEl?.addEventListener('input', () => { wp.goodsCost = Number(goodsEl.value || 0); });
    noteEl?.addEventListener('input', () => { wp.note = noteEl.value; });
    row.querySelector('.act-rm-wp')?.addEventListener('click', () => {
      state.waypoints.splice(idx, 1);
      renderWaypoints();
    });
    wireAutocomplete(addrEl, sugEl, (picked) => {
      if (picked.isLocalStreetOnly) {
        wp.address = picked.streetPrefix;
        wp.pickedLabel = '';
        wp.lat = 0;
        wp.lng = 0;
        if (addrEl) {
          addrEl.value = picked.streetPrefix;
          addrEl.focus();
        }
        return;
      }
      const label = picked.name ? `${picked.name}, ${picked.address}` : picked.address;
      wp.address = label;
      wp.pickedLabel = picked.needsCoordRefine ? '' : label;
      wp.lat = picked.needsCoordRefine ? 0 : picked.lat;
      wp.lng = picked.needsCoordRefine ? 0 : picked.lng;
      if (addrEl) addrEl.value = label;
    });
    waypointsContainerEl.appendChild(row);
  });
}

btnAddWaypoint?.addEventListener('click', () => {
  state.waypoints.push({ address: '', pickedLabel: '', lat: 0, lng: 0, goodsCost: 0, note: '' });
  renderWaypoints();
});

deliveryInputEl?.addEventListener('input', () => {
  if (state.selectedDelivery.pickedDisplay && deliveryInputEl.value !== state.selectedDelivery.pickedDisplay) {
    state.selectedDelivery = { address: '', lat: 0, lng: 0, pickedDisplay: '' };
    if (deliveryCoordHintEl) {
      deliveryCoordHintEl.className = 'muted small';
      deliveryCoordHintEl.textContent = 'Izaberite predlog iz liste ili unesite punu adresu sa brojem.';
    }
  }
});

wireAutocomplete(deliveryInputEl, deliverySuggestionsEl, (picked) => {
  if (picked.isLocalStreetOnly) {
    deliveryInputEl.value = picked.streetPrefix;
    deliveryInputEl.focus();
    state.selectedDelivery = {
      address: '',
      lat: picked.lat,
      lng: picked.lng,
      pickedDisplay: '',
      needsCoordRefine: true,
    };
    if (deliveryCoordHintEl) {
      deliveryCoordHintEl.className = 'muted small';
      deliveryCoordHintEl.textContent = `Dodajte kućni broj (npr. ${picked.streetName} 5).`;
    }
    return;
  }
  deliveryInputEl.value = picked.address;
  state.selectedDelivery = {
    name: picked.name || null,
    address: picked.address,
    lat: picked.lat,
    lng: picked.lng,
    pickedDisplay: picked.address,
    needsCoordRefine: Boolean(picked.needsCoordRefine),
  };
  if (deliveryCoordHintEl) {
    deliveryCoordHintEl.className = picked.needsCoordRefine ? 'muted small' : 'coord-ok';
    deliveryCoordHintEl.textContent = picked.needsCoordRefine
      ? `✓ Adresa spremna (${picked.address}) — koordinate se preciziraju pri slanju.`
      : `✓ Koordinate dostave spremne (${picked.lat.toFixed(4)}, ${picked.lng.toFixed(4)})`;
  }
});

// --- Enter confirms active field only; Submit opens confirmation modal ---
orderForm?.addEventListener('keydown', (e) => {
  if (e.key !== 'Enter') return;
  const tag = e.target?.tagName;
  if (tag !== 'INPUT' && tag !== 'SELECT') return;
  e.preventDefault();
  const focusables = Array.from(orderForm.querySelectorAll('select, input, textarea'))
    .filter((el) => !el.disabled && el.type !== 'hidden' && el.offsetParent !== null);
  const idx = focusables.indexOf(e.target);
  if (idx >= 0 && idx + 1 < focusables.length) {
    const nextEl = focusables[idx + 1];
    nextEl.focus();
    if (nextEl.tagName === 'INPUT' && typeof nextEl.select === 'function') {
      nextEl.select();
    }
  } else {
    e.target.blur();
  }
});

function closeConfirmOrderModal() {
  confirmOrderModalEl?.classList.add('hidden');
  showFeedback(confirmOrderStatusEl, '');
}

function renderConfirmOrderModal(draft) {
  if (!confirmOrderBodyEl || !draft) return;
  const { branch, delivery, deliveryRaw, waypointsPayload, paymentLabel, tariffLabel, goodsCost, customerPhone, notes } = draft;
  const hasDeliveryCoords = Boolean(delivery.lat && delivery.lng);
  const finalDeliveryAddr = String(delivery.address || deliveryRaw || '').trim();
  const warnings = [];
  if (!hasDeliveryCoords) {
    warnings.push(`Adresa dostave „${finalDeliveryAddr}“ nije pronađena na mapi (moguća greška u kucanju). Kliknite „✏️ Izmeni“ da je proverite ili izaberete iz liste, ili pošaljite ovako ako ste sigurni.`);
  }
  if (finalDeliveryAddr && !/\d/.test(finalDeliveryAddr) && !delivery.name) {
    warnings.push(`U adresi dostave nedostaje kućni broj (npr. „Milenka Grčića 5“). Kliknite „✏️ Izmeni“ da dopunite broj.`);
  }
  waypointsPayload.forEach((w) => {
    const wpAddr = String(w.address || '').trim();
    if (!w.lat || !w.lng) {
      warnings.push(`Usputna stanica „${wpAddr}“ nije pronađena na mapi (nema GPS koordinate).`);
    } else if (wpAddr && !/\d/.test(wpAddr)) {
      warnings.push(`U usputnoj stanici „${wpAddr}“ nedostaje kućni broj.`);
    }
  });
  const warnBannerHtml = warnings.length
    ? `<div class="confirm-warn-banner"><strong>⚠️ Provera adrese pre slanja:</strong><ul>${warnings.map((w) => `<li>${escapeHtml(w)}</li>`).join('')}</ul></div>`
    : '';
  const wpHtml = waypointsPayload.length
    ? `<ol class="confirm-waypoints">${waypointsPayload.map((w) => {
        const extra = [
          Number(w.goodsCost || 0) > 0 ? `Roba: ${Number(w.goodsCost)} RSD` : null,
          w.note ? w.note : null,
        ].filter(Boolean).join(' • ');
        return `<li>${escapeHtml(w.address)}${extra ? ` <span class="muted small">(${escapeHtml(extra)})</span>` : ''}</li>`;
      }).join('')}</ol>`
    : '<span class="muted small">Nema usputnih stanica</span>';

  confirmOrderBodyEl.innerHTML = `
    ${warnBannerHtml}
    <div class="confirm-row">
      <span class="confirm-label">🏢 Filijala preuzimanja</span>
      <span class="confirm-val">${escapeHtml(branch.branch_name)} — ${escapeHtml(branch.address)}</span>
    </div>
    <div class="confirm-row">
      <span class="confirm-label">🛑 Usputne stanice (${waypointsPayload.length})</span>
      <div class="confirm-val">${wpHtml}</div>
    </div>
    <div class="confirm-row">
      <span class="confirm-label">📍 Adresa dostave (kupac)</span>
      <span class="confirm-val">${escapeHtml(finalDeliveryAddr)}</span>
      <span class="${hasDeliveryCoords ? 'coord-ok' : 'coord-warn'}">
        ${hasDeliveryCoords ? `✓ GPS koordinate spremne (${delivery.lat.toFixed(4)}, ${delivery.lng.toFixed(4)})` : '⚠️ GPS koordinate nisu automatski pronađene (dispečer/kurir dopunjava)'}
      </span>
    </div>
    <div class="confirm-row">
      <span class="confirm-label">📞 Telefon kupca</span>
      <span class="confirm-val">${customerPhone ? escapeHtml(customerPhone) : '<span class="muted small">Nije uneto</span>'}</span>
    </div>
    <div class="confirm-row">
      <span class="confirm-label">💰 Cena robe / plaćanje / tarifa</span>
      <span class="confirm-val">Otkup: ${Number(goodsCost || 0)} RSD • ${escapeHtml(paymentLabel)} • ${escapeHtml(tariffLabel)}</span>
    </div>
    <div class="confirm-row">
      <span class="confirm-label">📝 Napomena</span>
      <div class="confirm-note">${notes ? escapeHtml(notes) : '<span class="muted small">Bez napomene</span>'}</div>
    </div>
  `;
  showFeedback(confirmOrderStatusEl, '');
  confirmOrderModalEl?.classList.remove('hidden');
}

let preparingOrder = false;
orderForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (preparingOrder || submittingOrder || !state.user || !state.company?.is_approved) return;
  showFeedback(orderFeedbackEl, '');

  const branch = state.branches.find((b) => b.id === branchSelectEl.value);
  if (!branch) {
    showFeedback(orderFeedbackEl, 'Izaberite ili dodajte filijalu preuzimanja.', true);
    return;
  }
  const deliveryRaw = deliveryInputEl.value.trim();
  if (!deliveryRaw) {
    showFeedback(orderFeedbackEl, 'Unesite adresu dostave kupca.', true);
    return;
  }

  preparingOrder = true;
  btnSubmitOrder.disabled = true;
  btnSubmitOrder.textContent = 'Pripremam pregled...';
  try {
    let delivery = state.selectedDelivery;
    if (delivery.needsCoordRefine || !delivery.lat || !delivery.lng || delivery.pickedDisplay !== deliveryRaw) {
      const geo = await resolveFallbackGeocode(deliveryRaw);
      const hasHouseNumber = /\d/.test(deliveryRaw);
      const keepRawAddress = hasHouseNumber && Boolean(delivery.address || /\D\s+\d/.test(deliveryRaw));
      const geoOk = Boolean(geo.lat && geo.lng);
      delivery = {
        name: delivery.name || geo.name || null,
        address: keepRawAddress
          ? (delivery.address && deliveryRaw === delivery.pickedDisplay ? delivery.address : deliveryRaw)
          : (geo.address || deliveryRaw),
        lat: geoOk ? Number(geo.lat) : (delivery.needsCoordRefine ? 0 : Number(delivery.lat || 0)),
        lng: geoOk ? Number(geo.lng) : (delivery.needsCoordRefine ? 0 : Number(delivery.lng || 0)),
        pickedDisplay: deliveryRaw,
      };
    }

    const waypointsPayload = [];
    for (const wp of state.waypoints) {
      const rawAddr = (wp.address || '').trim();
      if (!rawAddr) continue;
      let lat = Number(wp.lat || 0);
      let lng = Number(wp.lng || 0);
      let finalAddr = rawAddr;
      if ((!lat && !lng) || (wp.pickedLabel && wp.pickedLabel !== rawAddr)) {
        const geo = await resolveFallbackGeocode(rawAddr);
        finalAddr = geo.name ? `${geo.name}, ${geo.address}` : (geo.address || rawAddr);
        lat = Number(geo.lat || 0);
        lng = Number(geo.lng || 0);
      }
      waypointsPayload.push({
        address: finalAddr,
        lat,
        lng,
        surcharge: 80,
        goodsCost: Number(wp.goodsCost || 0),
        note: (wp.note || '').trim() || null,
        isCustomerDropoff: false,
      });
    }

    const pickupLabel = branch.branch_name && branch.branch_name.toLowerCase() !== state.company.company_name.toLowerCase()
      ? `${state.company.company_name} — ${branch.branch_name}`
      : state.company.company_name;

    const goodsCost = Number(goodsCostEl.value || 0);
    const customerPhone = customerPhoneEl.value.trim() || null;
    const notes = orderNotesEl.value.trim() || null;
    const paymentLabel = paymentSelectEl.options[paymentSelectEl.selectedIndex]?.textContent || paymentSelectEl.value;
    const tariffLabel = tariffSelectEl.options[tariffSelectEl.selectedIndex]?.textContent || tariffSelectEl.value;

    state.pendingOrderDraft = {
      branch,
      delivery,
      deliveryRaw,
      waypointsPayload,
      paymentLabel,
      tariffLabel,
      goodsCost,
      customerPhone,
      notes,
      insertPayload: {
        created_by_email: state.user.email || null,
        company_user_id: getCompanyId(),
        company_branch_id: branch.id,
        company_name: state.company.company_name,
        order_source: 'company',
        assigned_courier_id: null,
        assigned_courier_email: null,
        assigned_courier_name: null,
        dispatch_status: 'UNASSIGNED',
        trip_status: 'CALL_RECEIVED',
        pickup_name: pickupLabel,
        pickup_address: branch.address,
        pickup_lat: Number(branch.lat || 0),
        pickup_lng: Number(branch.lng || 0),
        delivery_address: delivery.address || deliveryRaw,
        delivery_lat: Number(delivery.lat || 0),
        delivery_lng: Number(delivery.lng || 0),
        waypoints_json: JSON.stringify(waypointsPayload),
        goods_cost: goodsCost,
        payment_method: encodePaymentMeta(paymentSelectEl.value, tariffSelectEl.value),
        customer_phone: customerPhone,
        notes,
        offer_expires_at: null,
        no_auto_expire: true,
        updated_by_role: 'company',
      },
    };

    renderConfirmOrderModal(state.pendingOrderDraft);
  } catch (err) {
    companyLog('ORDER/PREP_ERR', err?.message || String(err));
    showFeedback(orderFeedbackEl, `Greška pri pripremi porudžbine: ${err?.message || err}`, true);
  } finally {
    preparingOrder = false;
    btnSubmitOrder.disabled = false;
    btnSubmitOrder.textContent = '📨 Pošalji porudžbinu dispečeru';
  }
});

let submittingOrder = false;
async function confirmAndSendPendingOrder() {
  const draft = state.pendingOrderDraft;
  if (submittingOrder || !draft || !state.user || !state.company?.is_approved) return;
  submittingOrder = true;
  if (btnConfirmOrderSend) {
    btnConfirmOrderSend.disabled = true;
    btnConfirmOrderSend.textContent = 'Šaljem...';
  }
  if (btnConfirmOrderEdit) btnConfirmOrderEdit.disabled = true;
  showFeedback(confirmOrderStatusEl, '');

  try {
    const { error } = await supabase.from('dispatch_orders').insert(draft.insertPayload);
    if (error) throw error;

    companyLog('ORDER', `Poslata porudžbina iz filijale "${draft.branch.branch_name}" -> ${draft.delivery.address || draft.deliveryRaw}`);

    const keptBranch = draft.branch.id;
    state.pendingOrderDraft = null;
    closeConfirmOrderModal();

    orderForm.reset();
    lastFrequentNoteApplied = '';
    branchSelectEl.value = keptBranch;
    updateSelectedBranchHint();
    state.waypoints = [];
    renderWaypoints();
    state.selectedDelivery = { address: '', lat: 0, lng: 0, pickedDisplay: '' };
    if (deliveryCoordHintEl) {
      deliveryCoordHintEl.className = 'muted small';
      deliveryCoordHintEl.textContent = 'Izaberite predlog iz liste ili unesite punu adresu sa brojem.';
    }
    showFeedback(orderFeedbackEl, '✅ Porudžbina je poslata dispečerskom centru (čeka dodelu kuriru).');
    state.ordersTab = 'active';
    await loadOrdersOnly();
  } catch (err) {
    companyLog('ORDER/ERR', err?.message || String(err));
    showFeedback(confirmOrderStatusEl, `Greška pri slanju porudžbine: ${err?.message || err}`, true);
  } finally {
    submittingOrder = false;
    if (btnConfirmOrderSend) {
      btnConfirmOrderSend.disabled = false;
      btnConfirmOrderSend.textContent = '✅ Potvrdi i pošalji';
    }
    if (btnConfirmOrderEdit) btnConfirmOrderEdit.disabled = false;
  }
}

btnConfirmOrderSend?.addEventListener('click', confirmAndSendPendingOrder);
btnConfirmOrderEdit?.addEventListener('click', closeConfirmOrderModal);
btnCloseConfirmOrder?.addEventListener('click', closeConfirmOrderModal);
confirmOrderModalEl?.addEventListener('click', (e) => {
  if (e.target === confirmOrderModalEl) closeConfirmOrderModal();
});
document.addEventListener('keydown', (e) => {
  if (e.key === 'Escape' && confirmOrderModalEl && !confirmOrderModalEl.classList.contains('hidden')) {
    closeConfirmOrderModal();
  }
});

// --- Time, Filter & Status Helpers ---
function formatDateTimeSr(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}.${yyyy}. ${hh}:${min}`;
}

function formatShortTimeSr(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const hh = String(d.getHours()).padStart(2, '0');
  const min = String(d.getMinutes()).padStart(2, '0');
  return `${dd}.${mm}. ${hh}:${min}`;
}

function formatClockTimeSr(iso) {
  if (!iso) return '';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return '';
  return d.toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
}

function formatDurationBetween(startIso, endIso) {
  if (!startIso || !endIso) return '';
  const diffMin = Math.round((new Date(endIso).getTime() - new Date(startIso).getTime()) / 60000);
  if (!Number.isFinite(diffMin) || diffMin < 0) return '';
  if (diffMin < 60) return `${Math.max(1, diffMin)} min`;
  const h = Math.floor(diffMin / 60);
  const m = diffMin % 60;
  return m > 0 ? `${h}h ${m}m` : `${h}h`;
}

function populateFilterBranchSelect() {
  if (!filterBranchEl) return;
  const lockedBranchId = (!isCompanyOwner() && state.memberBranchId) ? state.memberBranchId : '';
  const prev = lockedBranchId || state.filters.branchId || filterBranchEl.value || '';
  filterBranchEl.innerHTML = lockedBranchId ? '' : '<option value="">Sve filijale</option>';
  state.branches.forEach((b) => {
    if (lockedBranchId && b.id !== lockedBranchId) return;
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = b.branch_name;
    filterBranchEl.appendChild(opt);
  });
  if (lockedBranchId) {
    filterBranchEl.value = lockedBranchId;
    state.filters.branchId = lockedBranchId;
    filterBranchEl.disabled = true;
  } else if (prev && state.branches.some((b) => b.id === prev)) {
    filterBranchEl.value = prev;
    filterBranchEl.disabled = false;
  } else {
    filterBranchEl.value = '';
    state.filters.branchId = '';
    filterBranchEl.disabled = false;
  }
}

function orderMatchesDateRange(createdAtIso, range) {
  if (!range || range === 'all') return true;
  if (!createdAtIso) return false;
  const createdMs = new Date(createdAtIso).getTime();
  if (!Number.isFinite(createdMs)) return false;

  const now = new Date();
  const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();
  if (range === 'today') return createdMs >= startOfToday;
  if (range === 'yesterday') {
    const startOfYesterday = startOfToday - 24 * 60 * 60 * 1000;
    return createdMs >= startOfYesterday && createdMs < startOfToday;
  }
  if (range === '7d') return createdMs >= (now.getTime() - 7 * 24 * 60 * 60 * 1000);
  if (range === '30d') return createdMs >= (now.getTime() - 30 * 24 * 60 * 60 * 1000);
  return true;
}

function orderMatchesFilters(o) {
  const { search, branchId, status, dateRange } = state.filters;
  if (branchId && o.company_branch_id !== branchId) return false;
  if (!orderMatchesDateRange(o.created_at, dateRange)) return false;

  const ds = (o.dispatch_status || 'UNASSIGNED').toUpperCase();
  const ts = (o.trip_status || '').toUpperCase();
  if (status === 'WAITING') {
    if (!['UNASSIGNED', 'OFFERED', 'REJECTED', 'EXPIRED'].includes(ds)) return false;
  } else if (status === 'IN_PROGRESS') {
    if (ds !== 'ACCEPTED' || ts === 'COMPLETED') return false;
  } else if (status === 'COMPLETED') {
    if (ds !== 'COMPLETED' && ts !== 'COMPLETED') return false;
  } else if (status === 'CANCELLED') {
    if (ds !== 'CANCELLED') return false;
  }

  if (search) {
    const q = search.toLowerCase();
    const haystack = [
      o.order_code ? `#${o.order_code}` : '',
      String(o.order_code || ''),
      o.pickup_name,
      o.pickup_address,
      o.delivery_address,
      o.customer_phone,
      o.assigned_courier_name,
      o.assigned_courier_email,
      o.notes,
    ]
      .filter(Boolean)
      .join(' ')
      .toLowerCase();
    if (!haystack.includes(q)) return false;
  }
  return true;
}

function hasActiveFilters() {
  return Boolean(
    state.filters.search
    || state.filters.branchId
    || state.filters.status
    || (state.filters.dateRange && state.filters.dateRange !== 'all')
  );
}

// --- Orders Status, 5-Step Progress & Live ETA ---
function orderStepInfo(o) {
  const ds = (o.dispatch_status || 'UNASSIGNED').toUpperCase();
  const ts = (o.trip_status || 'CALL_RECEIVED').toUpperCase();

  if (ds === 'CANCELLED') {
    return { stepIdx: -1, badgeText: 'Otkazano', badgeCls: 'badge-err', isFinished: true };
  }
  if (ds === 'COMPLETED' || ts === 'COMPLETED') {
    return { stepIdx: 4, badgeText: 'Dostavljeno', badgeCls: 'badge-ok', isFinished: true };
  }
  if (ds === 'UNASSIGNED' || ds === 'REJECTED' || ds === 'EXPIRED') {
    return { stepIdx: 0, badgeText: 'Čeka dodelu dispečera', badgeCls: 'badge-wait', isFinished: false };
  }
  if (ds === 'OFFERED') {
    return { stepIdx: 0, badgeText: 'Dodeljeno kuriru — čeka potvrdu', badgeCls: 'badge-wait', isFinished: false };
  }
  // ACCEPTED (pokriva i Android TripStatus i Web Dispečer nazive)
  switch (ts) {
    case 'EN_ROUTE_PICKUP':
      return { stepIdx: 2, badgeText: 'Kurir ide po robu', badgeCls: 'badge-cyan', isFinished: false };
    case 'AT_PICKUP':
      return { stepIdx: 2, badgeText: 'Kurir je na preuzimanju', badgeCls: 'badge-cyan', isFinished: false };
    case 'PICKED_UP':
    case 'EN_ROUTE_CUSTOMER':
    case 'EN_ROUTE_DELIVERY':
      return { stepIdx: 3, badgeText: 'Roba preuzeta — ka kupcu', badgeCls: 'badge-info', isFinished: false };
    case 'EN_ROUTE_WAYPOINT':
      return { stepIdx: 3, badgeText: 'Ka usputnoj stanici', badgeCls: 'badge-info', isFinished: false };
    case 'AT_WAYPOINT':
      return { stepIdx: 3, badgeText: 'Na usputnoj stanici', badgeCls: 'badge-info', isFinished: false };
    case 'AT_CUSTOMER':
    case 'AT_DELIVERY':
      return { stepIdx: 3, badgeText: 'Kurir je na adresi kupca', badgeCls: 'badge-ok', isFinished: false };
    default:
      return { stepIdx: 1, badgeText: 'Kurir prihvatio', badgeCls: 'badge-info', isFinished: false };
  }
}

async function computeAndRenderOrderEta(o, boxEl) {
  if (!boxEl || o.dispatch_status !== 'ACCEPTED') return;
  const cLat = Number(o.courier_lat || 0);
  const cLng = Number(o.courier_lng || 0);
  const gpsTimeStr = o.courier_location_updated_at
    ? `<div class="muted small">GPS ažuriran: ${escapeHtml(formatClockTimeSr(o.courier_location_updated_at))}</div>`
    : '';

  if (!cLat || !cLng) {
    boxEl.innerHTML = `<div class="muted">Kurir <strong>${escapeHtml(o.assigned_courier_name || 'dodeljen')}</strong> je prihvatio — čekamo validnu GPS poziciju kurira za ETA.</div>`;
    return;
  }

  const cPt = [cLat, cLng];
  const pPt = (Number(o.pickup_lat) && Number(o.pickup_lng)) ? [Number(o.pickup_lat), Number(o.pickup_lng)] : null;
  const dPt = (Number(o.delivery_lat) && Number(o.delivery_lng)) ? [Number(o.delivery_lat), Number(o.delivery_lng)] : null;
  const wps = parseWaypoints(o.waypoints_json)
    .filter((w) => w && !w.visited && !w.isVisited && Number(w.lat) && Number(w.lng))
    .map((w) => [Number(w.lat), Number(w.lng)]);
  const ts = (o.trip_status || 'CALL_RECEIVED').toUpperCase();
  const pickedAlready = [
    'PICKED_UP',
    'EN_ROUTE_WAYPOINT',
    'AT_WAYPOINT',
    'EN_ROUTE_CUSTOMER',
    'EN_ROUTE_DELIVERY',
    'AT_CUSTOMER',
    'AT_DELIVERY',
  ].includes(ts);

  if (!pickedAlready) {
    if (!pPt) {
      boxEl.innerHTML = `<div><strong>🚗 Kurir je dodeljen i aktivan</strong></div>${gpsTimeStr}`;
      return;
    }
    const pickupRoute = ts === 'AT_PICKUP'
      ? { duration: 60, distance: 0 }
      : await fetchOsrmEta([cPt, pPt], o.courier_vehicle_type);
    if (!boxEl.isConnected) return;

    const pickupLine = ts === 'AT_PICKUP'
      ? '<div><strong>📍 Kurir je stigao na preuzimanje</strong></div>'
      : `<div><strong>🚗 Dolazak po robu:</strong> ~${formatDurationMin(pickupRoute.duration)} (${formatKm(pickupRoute.distance)})</div>`;

    if (dPt) {
      const fullRoute = await fetchOsrmEta([cPt, pPt, ...wps, dPt], o.courier_vehicle_type);
      if (!boxEl.isConnected) return;
      const totalWithHandling = Number(fullRoute.duration || 0) + (ts === 'AT_PICKUP' ? 90 : 180);
      boxEl.innerHTML = `
        ${pickupLine}
        <div><strong>📦 Procenjena dostava kupcu:</strong> ~${formatDurationMin(totalWithHandling)} ukupno (${formatKm(fullRoute.distance)})</div>
        ${gpsTimeStr}
      `;
    } else {
      boxEl.innerHTML = `${pickupLine}${gpsTimeStr}`;
    }
  } else {
    if (ts === 'AT_CUSTOMER' || ts === 'AT_DELIVERY') {
      boxEl.innerHTML = `<div><strong>🏁 Kurir je stigao na adresu kupca.</strong></div>${gpsTimeStr}`;
      return;
    }
    if (!dPt) {
      boxEl.innerHTML = `<div><strong>📦 Roba je preuzeta</strong> — kurir je na putu ka kupcu.</div>${gpsTimeStr}`;
      return;
    }
    const delivRoute = await fetchOsrmEta([cPt, ...wps, dPt], o.courier_vehicle_type);
    if (!boxEl.isConnected) return;
    boxEl.innerHTML = `
      <div><strong>📦 Dolazak kod kupca:</strong> ~${formatDurationMin(delivRoute.duration)} (${formatKm(delivRoute.distance)})</div>
      ${gpsTimeStr}
    `;
  }
}

function renderOrders() {
  const isDone = (o) => {
    const ds = (o.dispatch_status || '').toUpperCase();
    const ts = (o.trip_status || '').toUpperCase();
    return ds === 'COMPLETED' || ds === 'CANCELLED' || ts === 'COMPLETED';
  };
  const activeOrders = state.orders.filter((o) => !isDone(o));
  const historyOrders = state.orders.filter(isDone);

  if (activeCountEl) activeCountEl.textContent = String(activeOrders.length);
  if (historyCountEl) historyCountEl.textContent = String(historyOrders.length);
  tabActiveBtn?.classList.toggle('active', state.ordersTab === 'active');
  tabHistoryBtn?.classList.toggle('active', state.ordersTab === 'history');

  const baseList = state.ordersTab === 'active' ? activeOrders : historyOrders;
  const filteredList = baseList.filter(orderMatchesFilters);

  const filtering = hasActiveFilters();
  btnFilterReset?.classList.toggle('hidden', !filtering);
  if (filterSummaryEl) {
    filterSummaryEl.textContent = filtering
      ? `Prikazano ${filteredList.length} od ${baseList.length} porudžbina u ovom tabu`
      : `Ukupno u tabu: ${baseList.length}`;
  }
  renderCompanyStatsBar(filteredList);

  if (!ordersListEl) return;
  ordersListEl.innerHTML = '';

  if (!filteredList.length) {
    ordersListEl.innerHTML = `<div class="muted small" style="padding:12px 0">${
      filtering
        ? 'Nema porudžbina koje odgovaraju izabranim filterima.'
        : (state.ordersTab === 'active'
          ? 'Trenutno nemate aktivnih porudžbina. Pošaljite novu porudžbinu preko formulara levo.'
          : 'Još nema završenih ili otkazanih porudžbina.')
    }</div>`;
    return;
  }

  const stepsLabels = ['Čeka dodelu', 'Prihvaćeno', 'Po robu', 'Ka kupcu', 'Dostavljeno'];

  filteredList.forEach((o) => {
    const info = orderStepInfo(o);
    const wps = parseWaypoints(o.waypoints_json);
    const createdStr = formatShortTimeSr(o.created_at);
    const pickedStr = o.picked_up_at ? formatShortTimeSr(o.picked_up_at) : '';
    const deliveredIso = o.delivered_at || ((info.stepIdx === 4 && info.isFinished) ? o.updated_at : null);
    const deliveredFullStr = deliveredIso ? formatDateTimeSr(deliveredIso) : '';
    const totalDuration = (o.created_at && deliveredIso) ? formatDurationBetween(o.created_at, deliveredIso) : '';
    const cancelledFullStr = (o.dispatch_status || '').toUpperCase() === 'CANCELLED' ? formatDateTimeSr(o.updated_at) : '';

    const stepperHtml = info.stepIdx >= 0
      ? `<div class="stepper">${stepsLabels.map((lbl, idx) => {
          const cls = idx < info.stepIdx || (info.stepIdx === 4 && idx === 4) ? 'done' : (idx === info.stepIdx ? 'active' : '');
          return `<div class="step-chip ${cls}">${idx + 1}. ${lbl}</div>`;
        }).join('')}</div>`
      : '';

    const canCancel = (o.dispatch_status || '').toUpperCase() === 'UNASSIGNED';
    const showEta = (o.dispatch_status || '').toUpperCase() === 'ACCEPTED' && (o.trip_status || '').toUpperCase() !== 'COMPLETED';
    const card = document.createElement('div');
    card.className = `order-card${o.dispatch_status === 'UNASSIGNED' ? ' waiting' : ''}`;
    card.innerHTML = `
      <div class="order-card-top">
        <strong>#${escapeHtml(o.order_code || '?')} ${escapeHtml(o.pickup_name || o.pickup_address)}</strong>
        <div style="display:flex;align-items:center;gap:8px">
          <span class="muted small">${escapeHtml(createdStr)}</span>
          <span class="badge ${info.badgeCls}">${escapeHtml(info.badgeText)}</span>
        </div>
      </div>
      <div class="order-times-row">
        ${createdStr ? `<span>📤 Poslato: ${escapeHtml(createdStr)}</span>` : ''}
        ${o.accepted_at ? `<span>👍 Prihvaćeno: ${escapeHtml(formatShortTimeSr(o.accepted_at))}</span>` : ''}
        ${pickedStr ? `<span>📦 Preuzeto: ${escapeHtml(pickedStr)}</span>` : ''}
      </div>
      <div class="muted small">Preuzimanje: ${escapeHtml(o.pickup_address)}</div>
      ${wps.length ? `<div class="muted small">Usputne stanice (${wps.length}): ${escapeHtml(wps.map((w) => w.address).filter(Boolean).join(' → '))}</div>` : ''}
      <div>Dostava: <strong>${escapeHtml(o.delivery_address || 'Dopunjava dispečer/kurir')}</strong></div>
      <div class="muted small">
        Kurir: ${escapeHtml(o.assigned_courier_name || o.assigned_courier_email || 'Čeka dodelu')}
        • Otkup/roba: ${Number(o.goods_cost || 0)} RSD
        ${o.customer_phone ? `• Tel kupca: ${escapeHtml(o.customer_phone)}` : ''}
        ${o.created_by_email ? `• Nalog: ${escapeHtml(o.created_by_email)}` : ''}
      </div>
      ${o.notes ? `<div class="small" style="color:#ffd54f">Napomena: ${escapeHtml(o.notes)}</div>` : ''}
      ${stepperHtml}
      ${deliveredFullStr ? `<div class="delivered-banner"><span><strong>✅ Roba predata kupcu:</strong> ${escapeHtml(deliveredFullStr)}</span>${totalDuration ? `<span>⏱️ Ukupno: ${escapeHtml(totalDuration)}</span>` : ''}</div>` : ''}
      ${cancelledFullStr ? `<div class="cancelled-banner">❌ Otkazano: ${escapeHtml(cancelledFullStr)}</div>` : ''}
      ${showEta ? `<div class="eta-box" data-eta-order="${escapeHtml(o.id)}"><span class="muted">Računam ETA...</span></div>` : ''}
      ${canCancel ? '<div class="order-actions"><button type="button" class="btn btn-xs btn-danger act-cancel-order">Otkaži porudžbinu</button></div>' : ''}
    `;

    card.querySelector('.act-cancel-order')?.addEventListener('click', async () => {
      if (!confirm(`Otkazati porudžbinu #${o.order_code || ''}?`)) return;
      const { error } = await supabase
        .from('dispatch_orders')
        .update({
          dispatch_status: 'CANCELLED',
          updated_by_role: 'company',
          updated_at: new Date().toISOString(),
        })
        .eq('id', o.id)
        .eq('dispatch_status', 'UNASSIGNED');
      if (error) {
        companyLog('ORDER/CANCEL_ERR', `#${o.order_code || o.id}: ${error.message}`);
        alert(`Nije moguće otkazati: ${error.message}`);
      } else {
        companyLog('ORDER', `Otkazana porudžbina #${o.order_code || o.id}`);
      }
      await loadOrdersOnly();
    });

    ordersListEl.appendChild(card);

    if (showEta) {
      const box = card.querySelector(`[data-eta-order="${o.id}"]`);
      computeAndRenderOrderEta(o, box);
    }
  });
}

tabActiveBtn?.addEventListener('click', () => { state.ordersTab = 'active'; renderOrders(); });
tabHistoryBtn?.addEventListener('click', () => { state.ordersTab = 'history'; renderOrders(); });

filterSearchEl?.addEventListener('input', () => {
  state.filters.search = filterSearchEl.value.trim();
  renderOrders();
});
filterBranchEl?.addEventListener('change', () => {
  state.filters.branchId = filterBranchEl.value;
  renderOrders();
});
filterStatusEl?.addEventListener('change', () => {
  const val = filterStatusEl.value;
  state.filters.status = val;
  if (val === 'COMPLETED' || val === 'CANCELLED') state.ordersTab = 'history';
  else if (val === 'WAITING' || val === 'IN_PROGRESS') state.ordersTab = 'active';
  renderOrders();
});
filterDateEl?.addEventListener('change', () => {
  state.filters.dateRange = filterDateEl.value || 'all';
  renderOrders();
});
btnFilterReset?.addEventListener('click', () => {
  const lockedBranchId = (!isCompanyOwner() && state.memberBranchId) ? state.memberBranchId : '';
  state.filters = { search: '', branchId: lockedBranchId, status: '', dateRange: 'all' };
  if (filterSearchEl) filterSearchEl.value = '';
  if (filterBranchEl) filterBranchEl.value = lockedBranchId;
  if (filterStatusEl) filterStatusEl.value = '';
  if (filterDateEl) filterDateEl.value = 'all';
  renderOrders();
});

// --- Frequent Customers Memory (1-click chips + phone autocomplete) ---
function normalizePhoneDigits(str) {
  return String(str || '').replace(/\D/g, '');
}

function getFrequentStorageKey() {
  return `${FREQUENT_CUSTOMERS_STORAGE_KEY}_${getCompanyId() || 'anon'}`;
}

function loadCachedFrequentCustomers() {
  try {
    const raw = localStorage.getItem(getFrequentStorageKey());
    if (!raw) return [];
    const arr = JSON.parse(raw);
    return Array.isArray(arr) ? arr : [];
  } catch (_) {
    return [];
  }
}

function buildFrequentCustomers() {
  const byKey = new Map();
  const upsert = (entry) => {
    const addr = String(entry?.address || '').trim();
    if (!addr) return;
    const phone = String(entry?.phone || '').trim();
    const digits = normalizePhoneDigits(phone);
    const key = digits.length >= 6 ? `tel:${digits}` : `addr:${addr.toLowerCase()}`;
    const existing = byKey.get(key);
    const incCount = Math.max(1, Number(entry?.count || 1));
    const tsMs = Number(entry?.lastUsedMs || 0);
    if (!existing) {
      byKey.set(key, {
        key,
        address: addr,
        lat: Number(entry?.lat || 0),
        lng: Number(entry?.lng || 0),
        phone,
        note: String(entry?.note || '').trim(),
        count: incCount,
        lastUsedMs: tsMs,
      });
    } else {
      existing.count = Math.max(existing.count, incCount);
      if (tsMs >= existing.lastUsedMs) {
        existing.address = addr;
        if (Number(entry?.lat) && Number(entry?.lng)) {
          existing.lat = Number(entry.lat);
          existing.lng = Number(entry.lng);
        }
        if (phone) existing.phone = phone;
        if (entry?.note) existing.note = String(entry.note).trim();
        existing.lastUsedMs = tsMs;
      }
    }
  };

  loadCachedFrequentCustomers().forEach((c) => upsert(c));

  const orderAgg = new Map();
  (state.orders || []).forEach((o) => {
    const addr = String(o.delivery_address || '').trim();
    if (!addr || (o.dispatch_status || '').toUpperCase() === 'CANCELLED') return;
    const phone = String(o.customer_phone || '').trim();
    const digits = normalizePhoneDigits(phone);
    const key = digits.length >= 6 ? `tel:${digits}` : `addr:${addr.toLowerCase()}`;
    const ms = o.created_at ? new Date(o.created_at).getTime() : 0;
    const cur = orderAgg.get(key);
    if (!cur) {
      orderAgg.set(key, {
        key,
        address: addr,
        lat: Number(o.delivery_lat || 0),
        lng: Number(o.delivery_lng || 0),
        phone,
        note: String(o.notes || '').trim(),
        count: 1,
        lastUsedMs: Number.isFinite(ms) ? ms : 0,
      });
    } else {
      cur.count += 1;
      if (Number.isFinite(ms) && ms >= cur.lastUsedMs) {
        cur.address = addr;
        if (Number(o.delivery_lat) && Number(o.delivery_lng)) {
          cur.lat = Number(o.delivery_lat);
          cur.lng = Number(o.delivery_lng);
        }
        if (phone) cur.phone = phone;
        if (o.notes) cur.note = String(o.notes).trim();
        cur.lastUsedMs = ms;
      }
    }
  });
  orderAgg.forEach((v) => upsert(v));

  const list = Array.from(byKey.values())
    .sort((a, b) => (b.count - a.count) || (b.lastUsedMs - a.lastUsedMs))
    .slice(0, 40);
  try {
    localStorage.setItem(getFrequentStorageKey(), JSON.stringify(list));
  } catch (_) {}
  return list;
}

let lastFrequentNoteApplied = '';

function applyFrequentCustomer(cust) {
  if (!cust) return;
  if (deliveryInputEl) deliveryInputEl.value = cust.address || '';
  state.selectedDelivery = {
    address: cust.address || '',
    lat: Number(cust.lat || 0),
    lng: Number(cust.lng || 0),
    pickedDisplay: cust.address || '',
  };
  if (deliveryCoordHintEl) {
    if (cust.lat && cust.lng) {
      deliveryCoordHintEl.className = 'coord-ok';
      deliveryCoordHintEl.textContent = `✓ Koordinate učitane (${Number(cust.lat).toFixed(4)}, ${Number(cust.lng).toFixed(4)})`;
    } else {
      deliveryCoordHintEl.className = 'muted small';
      deliveryCoordHintEl.textContent = 'Izaberite predlog iz liste ili unesite punu adresu sa brojem.';
    }
  }
  if (customerPhoneEl) {
    customerPhoneEl.value = cust.phone || '';
  }
  if (orderNotesEl && (!orderNotesEl.value.trim() || orderNotesEl.value === lastFrequentNoteApplied)) {
    orderNotesEl.value = cust.note || '';
    lastFrequentNoteApplied = cust.note || '';
  }
  deliverySuggestionsEl?.classList.add('hidden');
  phoneSuggestionsEl?.classList.add('hidden');
}

function renderFrequentCustomersChips() {
  if (!frequentCustomersWrapEl || !frequentCustomersListEl) return;
  const top = buildFrequentCustomers().slice(0, 6);
  frequentCustomersListEl.innerHTML = '';
  if (!top.length) {
    frequentCustomersWrapEl.classList.add('hidden');
    return;
  }
  frequentCustomersWrapEl.classList.remove('hidden');
  top.forEach((c) => {
    const shortAddr = (c.address || '').split(',')[0].trim();
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = 'frequent-chip';
    chip.title = `${c.address}${c.phone ? ` • ${c.phone}` : ''}${c.note ? ` • ${c.note}` : ''}`;
    chip.innerHTML = `
      <span>📍 ${escapeHtml(shortAddr)}</span>
      <span class="frequent-chip-meta">${c.phone ? `${escapeHtml(c.phone)} • ` : ''}${c.count}×</span>
    `;
    chip.addEventListener('click', () => applyFrequentCustomer(c));
    frequentCustomersListEl.appendChild(chip);
  });
}

function wirePhoneCustomerAutocomplete() {
  if (!customerPhoneEl || !phoneSuggestionsEl) return;
  let matches = [];
  let activeIdx = -1;

  const closePhoneSug = () => {
    matches = [];
    activeIdx = -1;
    phoneSuggestionsEl.classList.add('hidden');
  };

  const updateActive = () => {
    const els = phoneSuggestionsEl.querySelectorAll('.suggestion-item');
    els.forEach((el, i) => el.classList.toggle('active', i === activeIdx));
  };

  customerPhoneEl.addEventListener('input', () => {
    const raw = customerPhoneEl.value.trim();
    const digits = normalizePhoneDigits(raw);
    if (digits.length < 3 && raw.length < 3) {
      closePhoneSug();
      return;
    }
    const qLower = raw.toLowerCase();
    matches = buildFrequentCustomers()
      .filter((c) => {
        const cDigits = normalizePhoneDigits(c.phone);
        if (digits.length >= 3 && cDigits.includes(digits)) return true;
        return (c.address || '').toLowerCase().includes(qLower);
      })
      .slice(0, 6);

    phoneSuggestionsEl.innerHTML = '';
    activeIdx = -1;
    if (!matches.length) {
      closePhoneSug();
      return;
    }
    matches.forEach((c, idx) => {
      const div = document.createElement('div');
      div.className = 'suggestion-item';
      div.textContent = `📞 ${c.phone || 'Bez tel.'} — ${c.address} (${c.count}×)`;
      div.addEventListener('mouseenter', () => {
        activeIdx = idx;
        updateActive();
      });
      div.addEventListener('mousedown', (e) => {
        e.preventDefault();
        applyFrequentCustomer(c);
        closePhoneSug();
      });
      phoneSuggestionsEl.appendChild(div);
    });
    phoneSuggestionsEl.classList.remove('hidden');
  });

  customerPhoneEl.addEventListener('keydown', (e) => {
    if (phoneSuggestionsEl.classList.contains('hidden') || !matches.length) return;
    if (e.key === 'ArrowDown') {
      e.preventDefault();
      e.stopPropagation();
      activeIdx = (activeIdx + 1) % matches.length;
      updateActive();
    } else if (e.key === 'ArrowUp') {
      e.preventDefault();
      e.stopPropagation();
      activeIdx = activeIdx <= 0 ? matches.length - 1 : activeIdx - 1;
      updateActive();
    } else if (e.key === 'Enter') {
      e.preventDefault();
      e.stopPropagation();
      const chosen = activeIdx >= 0 ? matches[activeIdx] : matches[0];
      if (chosen) {
        applyFrequentCustomer(chosen);
        closePhoneSug();
      }
    } else if (e.key === 'Escape') {
      e.preventDefault();
      e.stopPropagation();
      closePhoneSug();
    }
  });

  customerPhoneEl.addEventListener('blur', () => {
    setTimeout(closePhoneSug, 150);
  });
}

wirePhoneCustomerAutocomplete();

// --- Filtered Stats Strip & CSV Export ---
function companyPaymentLabel(raw) {
  const parts = String(raw || 'CASH').split('|');
  const pay = (parts[0] || 'CASH').toUpperCase();
  if (pay === 'ALL_PAID' || pay === 'CARD' || pay === 'ACCOUNT' || pay === 'ONLINE') return 'Sve plaćeno';
  if (pay === 'DELIVERY_ONLY') return 'Samo dostava';
  return 'Keš';
}

function renderCompanyStatsBar(filteredList) {
  if (!statsBarEl) return;
  if (!filteredList || !filteredList.length) {
    statsBarEl.classList.add('hidden');
    statsBarEl.innerHTML = '';
    return;
  }
  const delivered = filteredList.filter((o) => (
    (o.dispatch_status || '').toUpperCase() === 'COMPLETED' ||
    (o.trip_status || '').toUpperCase() === 'COMPLETED'
  ));
  const totalGoods = filteredList.reduce((sum, o) => sum + Number(o.goods_cost || 0), 0);
  const durs = delivered
    .map((o) => {
      const endIso = o.delivered_at || o.updated_at;
      if (!o.created_at || !endIso) return null;
      const m = Math.round((new Date(endIso).getTime() - new Date(o.created_at).getTime()) / 60000);
      return Number.isFinite(m) && m >= 0 ? Math.max(1, m) : null;
    })
    .filter((x) => x !== null);
  const avgMin = durs.length ? Math.round(durs.reduce((a, b) => a + b, 0) / durs.length) : null;

  statsBarEl.innerHTML = `
    <span class="co-stat-pill">📦 Prikazano: ${filteredList.length}</span>
    <span class="co-stat-pill">✅ Dostavljeno: ${delivered.length}</span>
    <span class="co-stat-pill">💰 Roba/otkup: ${Math.round(totalGoods).toLocaleString('sr-RS')} RSD</span>
    ${avgMin !== null ? `<span class="co-stat-pill">⏱️ Pros. vreme: ~${avgMin} min</span>` : ''}
  `;
  statsBarEl.classList.remove('hidden');
}

function companyCsvEscape(val) {
  let s = String(val ?? '').replace(/\r?\n/g, ' ');
  if (/^[=+\-@\t\r]/.test(s)) {
    s = `'${s}`;
  }
  if (s.includes(';') || s.includes('"') || s.includes(',')) {
    return `"${s.replace(/"/g, '""')}"`;
  }
  return s;
}

async function fetchAllCompanyOrdersForExport(maxRows = 3000) {
  const companyId = getCompanyId();
  if (!state.user || !companyId) return state.orders;
  const PAGE = 500;
  const all = [];
  for (let from = 0; from < maxRows; from += PAGE) {
    let query = supabase
      .from('dispatch_orders')
      .select('*')
      .eq('company_user_id', companyId)
      .order('created_at', { ascending: false })
      .range(from, Math.min(from + PAGE - 1, maxRows - 1));
    if (state.memberBranchId && !isCompanyOwner()) {
      query = query.eq('company_branch_id', state.memberBranchId);
    }
    const { data, error } = await query;
    if (error) {
      companyLog('CSV/ERR', error.message);
      return all.length ? all : state.orders;
    }
    if (!data || !data.length) break;
    all.push(...data);
    if (data.length < PAGE) break;
  }
  return all;
}

async function exportCompanyOrdersCsv() {
  if (btnExportCsv) btnExportCsv.disabled = true;
  try {
    const sourceOrders = state.orders.length >= 200
      ? await fetchAllCompanyOrdersForExport(3000)
      : state.orders;
    const isDone = (o) => {
      const ds = (o.dispatch_status || '').toUpperCase();
      const ts = (o.trip_status || '').toUpperCase();
      return ds === 'COMPLETED' || ds === 'CANCELLED' || ts === 'COMPLETED';
    };
    const baseList = state.ordersTab === 'active'
      ? sourceOrders.filter((o) => !isDone(o))
      : sourceOrders.filter(isDone);
    const filteredList = baseList.filter(orderMatchesFilters);
    if (!filteredList.length) {
      alert('Nema porudžbina u izabranom filteru za izvoz.');
      return;
    }

    const branchNameMap = new Map(state.branches.map((b) => [b.id, b.branch_name]));
    const headers = [
      'Datum',
      'Vreme',
      'Šifra',
      'Filijala',
      'Adresa dostave',
      'Telefon kupca',
      'Kurir',
      'Status',
      'Otkup/Roba RSD',
      'Način plaćanja',
      'Preuzeto',
      'Dostavljeno',
      'Trajanje min',
      'Napomena',
    ];
    const rows = filteredList.map((o) => {
      const dt = o.created_at ? new Date(o.created_at) : null;
      const dateStr = dt && Number.isFinite(dt.getTime()) ? dt.toLocaleDateString('sr-RS') : '';
      const timeStr = dt && Number.isFinite(dt.getTime()) ? dt.toLocaleTimeString('sr-RS', { hour: '2-digit', minute: '2-digit' }) : '';
      const info = orderStepInfo(o);
      const deliveredIso = o.delivered_at || ((info.stepIdx === 4 && info.isFinished) ? o.updated_at : null);
      let durMin = '';
      if (o.created_at && deliveredIso) {
        const m = Math.round((new Date(deliveredIso).getTime() - new Date(o.created_at).getTime()) / 60000);
        if (Number.isFinite(m) && m >= 0) durMin = String(Math.max(1, m));
      }
      return [
        dateStr,
        timeStr,
        o.order_code ? `#${o.order_code}` : '',
        branchNameMap.get(o.company_branch_id) || o.pickup_name || '',
        o.delivery_address || '',
        o.customer_phone || '',
        o.assigned_courier_name || o.assigned_courier_email || 'Čeka dodelu',
        info.badgeText,
        Number(o.goods_cost || 0),
        companyPaymentLabel(o.payment_method),
        o.picked_up_at ? formatShortTimeSr(o.picked_up_at) : '',
        deliveredIso ? formatShortTimeSr(deliveredIso) : '',
        durMin,
        o.notes || '',
      ];
    });

    const lines = [headers.map(companyCsvEscape).join(';')];
    rows.forEach((r) => lines.push(r.map(companyCsvEscape).join(';')));
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    const stamp = new Date().toISOString().slice(0, 10);
    a.download = `flash-firma-porudzbine-${stamp}.csv`;
    a.click();
    URL.revokeObjectURL(url);
  } finally {
    if (btnExportCsv) btnExportCsv.disabled = false;
  }
}

btnExportCsv?.addEventListener('click', exportCompanyOrdersCsv);

// --- Data Loading, Realtime & Diagnostics ---
function diffOrdersSnapshot(orders) {
  const nextSnap = new Map();
  for (const o of orders) {
    if (!o?.id) continue;
    const gpsSig = o.courier_lat && o.courier_lng
      ? `${Number(o.courier_lat).toFixed(4)},${Number(o.courier_lng).toFixed(4)}`
      : 'none';
    const sig = `${o.dispatch_status}|${o.trip_status}|${o.assigned_courier_id || ''}|${gpsSig}`;
    const prevSig = state.prevOrdersSnap.get(o.id);
    if (prevSig && prevSig !== sig) {
      companyLog('ORDER_SYNC', `#${o.order_code || o.id}: ${prevSig} -> ${sig}`);
    }
    nextSnap.set(o.id, sig);
  }
  state.prevOrdersSnap = nextSnap;
}

function scheduleOrdersReload(delayMs = 200) {
  clearTimeout(state.ordersReloadTimer);
  state.ordersReloadTimer = setTimeout(() => {
    loadOrdersOnly();
  }, delayMs);
}

async function loadOrdersOnly() {
  const companyId = getCompanyId();
  if (!state.user || !companyId || !state.company?.is_approved) return;
  const seq = ++state.ordersLoadSeq;
  let query = supabase
    .from('dispatch_orders')
    .select('*')
    .eq('company_user_id', companyId)
    .order('created_at', { ascending: false })
    .limit(200);
  if (state.memberBranchId && !isCompanyOwner()) {
    query = query.eq('company_branch_id', state.memberBranchId);
  }
  const { data, error } = await query;
  if (seq !== state.ordersLoadSeq) return;
  if (error) {
    companyLog('ORDERS/ERR', error.message);
    return;
  }
  state.orders = data || [];
  diffOrdersSnapshot(state.orders);
  renderFrequentCustomersChips();
  renderOrders();
}

function populateInviteBranchSelect() {
  if (!inviteMemberBranchEl) return;
  const prev = inviteMemberBranchEl.value;
  inviteMemberBranchEl.innerHTML = '<option value="">Sve filijale firme</option>';
  state.branches.forEach((b) => {
    const opt = document.createElement('option');
    opt.value = b.id;
    opt.textContent = b.branch_name;
    inviteMemberBranchEl.appendChild(opt);
  });
  if (prev && state.branches.some((b) => b.id === prev)) {
    inviteMemberBranchEl.value = prev;
  }
}

function renderTeamModal() {
  if (teamJoinCodeEl) teamJoinCodeEl.textContent = state.company?.join_code || 'FL-XXXXXX';
  populateInviteBranchSelect();
  if (!teamListEl) return;
  teamListEl.innerHTML = '';

  const members = state.teamMembers || [];
  if (!members.length) {
    teamListEl.innerHTML = '<div class="muted small">Još nema dodatih članova tima.</div>';
    return;
  }

  const statusMeta = {
    active: { text: 'Aktivan', cls: 'badge-ok' },
    invited: { text: 'Pozvan (čeka prijavu)', cls: 'badge-info' },
    pending: { text: 'Zahtev za odobrenje', cls: 'badge-wait' },
    revoked: { text: 'Deaktiviran', cls: 'badge-err' },
  };

  members.forEach((m) => {
    const isOwnerRow = m.member_role === 'owner' || m.member_user_id === state.company?.user_id;
    const sm = statusMeta[m.status] || { text: m.status, cls: 'badge-wait' };
    const card = document.createElement('div');
    card.className = 'team-member-card';
    const branchOptions = ['<option value="">Sve filijale</option>', ...state.branches.map((b) => (
      `<option value="${escapeHtml(b.id)}" ${m.branch_id === b.id ? 'selected' : ''}>${escapeHtml(b.branch_name)}</option>`
    ))].join('');

    card.innerHTML = `
      <div class="team-member-top">
        <div>
          <strong>${escapeHtml(m.full_name || m.email)}</strong>
          <span class="badge ${isOwnerRow ? 'badge-ok' : 'badge-cyan'}" style="margin-left:6px">${isOwnerRow ? 'Vlasnik' : 'Zaposleni'}</span>
        </div>
        <span class="badge ${sm.cls}">${escapeHtml(sm.text)}</span>
      </div>
      <div class="muted small">${escapeHtml(m.email)}</div>
      ${isOwnerRow ? '<div class="muted small">Puna prava za firmu, tim i sve filijale.</div>' : `
        <div class="team-member-controls">
          <label class="muted small">Filijala:</label>
          <select class="act-member-branch">${branchOptions}</select>
          ${m.status === 'pending' ? '<button type="button" class="btn btn-xs btn-primary act-approve-member">✅ Odobri</button>' : ''}
          ${m.status === 'active' ? '<button type="button" class="btn btn-xs btn-secondary act-revoke-member">Deaktiviraj</button>' : ''}
          ${m.status === 'revoked' ? '<button type="button" class="btn btn-xs btn-primary act-approve-member">Aktiviraj</button>' : ''}
          <button type="button" class="btn btn-xs btn-danger act-remove-member">Ukloni</button>
        </div>
      `}
    `;

    if (!isOwnerRow) {
      const brSel = card.querySelector('.act-member-branch');
      brSel?.addEventListener('change', async () => {
        const nextBranch = brSel.value || null;
        const { error } = await supabase.from('company_members').update({ branch_id: nextBranch }).eq('id', m.id);
        if (error) {
          showFeedback(inviteMemberFeedbackEl, `Greška izmene filijale: ${error.message}`, true);
          return;
        }
        showFeedback(inviteMemberFeedbackEl, `✅ Ažurirana filijala za ${m.email}.`);
        await loadPortalData();
        renderTeamModal();
      });
      card.querySelector('.act-approve-member')?.addEventListener('click', async () => {
        const nextBranch = brSel?.value || m.branch_id || null;
        const { error } = await supabase
          .from('company_members')
          .update({ status: 'active', branch_id: nextBranch })
          .eq('id', m.id);
        if (error) {
          showFeedback(inviteMemberFeedbackEl, `Greška odobrenja: ${error.message}`, true);
          return;
        }
        showFeedback(inviteMemberFeedbackEl, `✅ Nalog ${m.email} je odobren.`);
        await loadPortalData();
        renderTeamModal();
      });
      card.querySelector('.act-revoke-member')?.addEventListener('click', async () => {
        if (!confirm(`Deaktivirati pristup za ${m.email}?`)) return;
        const { error } = await supabase.from('company_members').update({ status: 'revoked' }).eq('id', m.id);
        if (error) {
          showFeedback(inviteMemberFeedbackEl, `Greška deaktivacije: ${error.message}`, true);
          return;
        }
        await loadPortalData();
        renderTeamModal();
      });
      card.querySelector('.act-remove-member')?.addEventListener('click', async () => {
        if (!confirm(`Trajno ukloniti člana ${m.email} iz tima?`)) return;
        const { error } = await supabase.from('company_members').delete().eq('id', m.id);
        if (error) {
          showFeedback(inviteMemberFeedbackEl, `Greška brisanja: ${error.message}`, true);
          return;
        }
        await loadPortalData();
        renderTeamModal();
      });
    }

    teamListEl.appendChild(card);
  });
}

function openTeamModal() {
  if (!isCompanyOwner()) return;
  showFeedback(inviteMemberFeedbackEl, '');
  renderTeamModal();
  teamModalEl?.classList.remove('hidden');
}

btnTeamTop?.addEventListener('click', openTeamModal);
btnCloseTeamModal?.addEventListener('click', () => teamModalEl?.classList.add('hidden'));
teamModalEl?.addEventListener('click', (e) => {
  if (e.target === teamModalEl) teamModalEl.classList.add('hidden');
});

btnCopyJoinCode?.addEventListener('click', async () => {
  const code = state.company?.join_code || '';
  if (!code) return;
  try {
    await navigator.clipboard.writeText(code);
    showFeedback(inviteMemberFeedbackEl, `✅ Kod firme ${code} je kopiran.`);
  } catch (err) {
    showFeedback(inviteMemberFeedbackEl, `Kod firme: ${code} (${err?.message || ''})`);
  }
});

btnRegenJoinCode?.addEventListener('click', async () => {
  const companyId = getCompanyId();
  if (!companyId || !isCompanyOwner()) return;
  if (!confirm('Generisati novi kod firme? Stari kod više neće važiti za nove zahteve.')) return;
  btnRegenJoinCode.disabled = true;
  try {
    const { data, error } = await supabase.rpc('regenerate_company_join_code', { p_company_user_id: companyId });
    if (error) throw error;
    if (state.company) state.company.join_code = data;
    renderTeamModal();
    showFeedback(inviteMemberFeedbackEl, `✅ Novi kod firme je: ${data}`);
  } catch (err) {
    showFeedback(inviteMemberFeedbackEl, `Greška promene koda: ${err?.message || err}`, true);
  } finally {
    btnRegenJoinCode.disabled = false;
  }
});

inviteMemberForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  const companyId = getCompanyId();
  if (!companyId || !isCompanyOwner()) return;
  const email = inviteMemberEmailEl?.value.trim().toLowerCase() || '';
  if (!email) {
    showFeedback(inviteMemberFeedbackEl, 'Unesite email adresu člana.', true);
    return;
  }
  if (email === (state.user?.email || '').toLowerCase()) {
    showFeedback(inviteMemberFeedbackEl, 'Vaš nalog je već vlasnik ove firme.', true);
    return;
  }
  btnInviteMemberSubmit.disabled = true;
  btnInviteMemberSubmit.textContent = 'Dodajem...';
  showFeedback(inviteMemberFeedbackEl, '');
  try {
    const { error } = await supabase.from('company_members').insert({
      company_user_id: companyId,
      email,
      full_name: inviteMemberNameEl?.value.trim() || null,
      member_role: 'staff',
      branch_id: inviteMemberBranchEl?.value || null,
      status: 'invited',
      invited_by: state.user?.email || null,
    });
    if (error) throw error;
    inviteMemberForm.reset();
    showFeedback(inviteMemberFeedbackEl, `✅ Pozivnica sačuvana za ${email}. Čim se prijavi tim email-om, ulazi u firmu.`);
    await loadPortalData();
    renderTeamModal();
  } catch (err) {
    showFeedback(inviteMemberFeedbackEl, `Greška dodavanja člana: ${err?.message || err}`, true);
  } finally {
    btnInviteMemberSubmit.disabled = false;
    btnInviteMemberSubmit.textContent = 'Dodaj člana';
  }
});

async function loadPortalData() {
  if (!state.user) return;
  if (state.invitesClaimedForUid !== state.user.id) {
    state.invitesClaimedForUid = state.user.id;
    try {
      const { data: claimRes, error: claimErr } = await supabase.rpc('claim_my_company_invites');
      if (claimErr) companyLog('INVITE/ERR', claimErr.message);
      else if (claimRes?.claimed) companyLog('INVITE', `Prihvaćena pozivnica za firmu ${claimRes.company_user_id}`);
    } catch (e) {
      companyLog('INVITE/ERR', e?.message || String(e));
    }
  }

  const [{ data: myMembers, error: memErr }, { data: ownAcc, error: ownAccErr }] = await Promise.all([
    supabase
      .from('company_members')
      .select('*')
      .eq('member_user_id', state.user.id)
      .order('created_at', { ascending: false }),
    supabase
      .from('company_accounts')
      .select('*')
      .eq('user_id', state.user.id)
      .maybeSingle(),
  ]);

  if (memErr) companyLog('MEMBER/ERR', memErr.message);
  if (ownAccErr) {
    companyLog('PORTAL/ERR', ownAccErr.message);
    authStatusEl.textContent = `Greška učitavanja naloga: ${ownAccErr.message}`;
    authStatusEl.classList.remove('hidden');
    return;
  }

  const memberRow = (myMembers || []).find((m) => m.status === 'active')
    || (myMembers || []).find((m) => m.status === 'pending')
    || (myMembers || []).find((m) => m.status === 'revoked')
    || null;

  const targetCompanyId = ownAcc?.user_id || memberRow?.company_user_id || null;
  let acc = ownAcc || null;
  if (!acc && targetCompanyId) {
    const { data: fetchedAcc, error: fErr } = await supabase
      .from('company_accounts')
      .select('*')
      .eq('user_id', targetCompanyId)
      .maybeSingle();
    if (fErr) companyLog('PORTAL/ERR', fErr.message);
    acc = fetchedAcc || null;
  }

  state.company = acc || null;
  state.member = memberRow;
  state.memberRole = (acc && acc.user_id === state.user.id) ? 'owner' : (memberRow?.member_role || 'staff');
  state.memberBranchId = (state.memberRole === 'owner') ? null : (memberRow?.branch_id || null);

  if (targetCompanyId && memberRow?.status !== 'pending' && memberRow?.status !== 'revoked') {
    const { data: brs, error: brErr } = await supabase
      .from('company_branches')
      .select('*')
      .eq('company_user_id', targetCompanyId)
      .order('is_default', { ascending: false })
      .order('created_at', { ascending: true });
    if (brErr) companyLog('BRANCHES/ERR', brErr.message);
    state.branches = brs || [];
  } else {
    state.branches = [];
  }

  if (branchesCountEl) branchesCountEl.textContent = String(state.branches.length);
  populateFilterBranchSelect();

  if (memberRow?.status === 'revoked') {
    state.teamMembers = [];
    approvalPillEl.textContent = 'Pristup deaktiviran';
    approvalPillEl.className = 'pill pill-pending';
    btnBranchesTop?.classList.add('hidden');
    btnTeamTop?.classList.add('hidden');
    btnPendingEditBranches?.classList.add('hidden');
    onboardingEl?.classList.add('hidden');
    pendingBannerEl?.classList.remove('hidden');
    workspaceEl?.classList.add('hidden');
    if (pendingTitleEl) pendingTitleEl.textContent = 'Pristup firmi je deaktiviran';
    if (pendingDescEl) {
      pendingDescEl.textContent = `Vlasnik firme "${state.company?.company_name || ''}" je deaktivirao pristup za ${state.user.email || ''}. Kontaktirajte vlasnika firme radi ponovne aktivacije.`;
    }
    if (pendingBranchesPreviewEl) pendingBranchesPreviewEl.innerHTML = '';
    return;
  }

  if (memberRow?.status === 'pending') {
    state.teamMembers = [];
    approvalPillEl.textContent = 'Čeka odobrenje firme';
    approvalPillEl.className = 'pill pill-pending';
    btnBranchesTop?.classList.add('hidden');
    btnTeamTop?.classList.add('hidden');
    btnPendingEditBranches?.classList.add('hidden');
    onboardingEl?.classList.add('hidden');
    pendingBannerEl?.classList.remove('hidden');
    workspaceEl?.classList.add('hidden');
    if (pendingTitleEl) pendingTitleEl.textContent = 'Zahtev za pridruživanje firmi je na čekanju';
    if (pendingDescEl) {
      pendingDescEl.textContent = `Vaš zahtev za pridruživanje firmi "${state.company?.company_name || ''}" (${state.user.email || ''}) je poslat. Čim vlasnik firme ili administrator odobri pristup, portal se automatski otvara.`;
    }
    if (pendingBranchesPreviewEl) pendingBranchesPreviewEl.innerHTML = '';
    return;
  }

  if (!state.company) {
    state.teamMembers = [];
    approvalPillEl.textContent = 'Novi nalog';
    approvalPillEl.className = 'pill pill-pending';
    btnBranchesTop?.classList.add('hidden');
    btnTeamTop?.classList.add('hidden');
    onboardingEl?.classList.remove('hidden');
    pendingBannerEl?.classList.add('hidden');
    workspaceEl?.classList.add('hidden');
    if (!state.regBranches.length) addRegBranchDraft();
    return;
  }

  const ownerMode = isCompanyOwner();
  if (ownerMode) {
    const { data: teamRows, error: teamErr } = await supabase
      .from('company_members')
      .select('*')
      .eq('company_user_id', state.company.user_id)
      .order('member_role', { ascending: true })
      .order('created_at', { ascending: true });
    if (teamErr) companyLog('TEAM/ERR', teamErr.message);
    state.teamMembers = teamRows || [];
    const pendingMembersCount = state.teamMembers.filter((m) => m.status === 'pending').length;
    if (teamCountEl) {
      teamCountEl.textContent = pendingMembersCount > 0
        ? `${state.teamMembers.length} (${pendingMembersCount} čeka)`
        : String(state.teamMembers.length);
    }
    btnTeamTop?.classList.remove('hidden');
    btnBranchesTop?.classList.remove('hidden');
    btnManageBranchesInline?.classList.remove('hidden');
    btnPendingEditBranches?.classList.remove('hidden');
  } else {
    state.teamMembers = [];
    btnTeamTop?.classList.add('hidden');
    btnBranchesTop?.classList.add('hidden');
    btnManageBranchesInline?.classList.add('hidden');
    btnPendingEditBranches?.classList.add('hidden');
  }

  const roleBadgeText = ownerMode ? 'Vlasnik' : 'Zaposleni';
  userLabelEl.textContent = `${state.company.company_name} • ${roleBadgeText} (${state.user.email || ''})`;
  onboardingEl?.classList.add('hidden');

  if (!state.company.is_approved) {
    approvalPillEl.textContent = 'Čeka odobrenje admina';
    approvalPillEl.className = 'pill pill-pending';
    pendingBannerEl?.classList.remove('hidden');
    workspaceEl?.classList.add('hidden');
    if (pendingTitleEl) pendingTitleEl.textContent = 'Nalog čeka odobrenje administratora';
    if (pendingDescEl) {
      pendingDescEl.textContent = `Firma "${state.company.company_name}" (${state.user.email || ''}) je registrovana i čeka odobrenje administratora. Čim admin potvrdi nalog u Web Dispečeru, portal se automatski otvara.`;
    }
    if (pendingBranchesPreviewEl) {
      pendingBranchesPreviewEl.innerHTML = state.branches.map((b) => `
        <div class="branch-row-card">
          <div class="branch-row-head">
            <strong>${escapeHtml(b.branch_name)}</strong>
            ${b.is_default ? '<span class="badge badge-ok">Podrazumevana</span>' : ''}
          </div>
          <div class="muted small">${escapeHtml(b.address)}</div>
        </div>
      `).join('');
    }
    return;
  }

  approvalPillEl.textContent = ownerMode ? 'Odobrena firma' : 'Odobren član firme';
  approvalPillEl.className = 'pill pill-approved';
  pendingBannerEl?.classList.add('hidden');
  workspaceEl?.classList.remove('hidden');
  renderBranchSelect();
  if (!teamModalEl?.classList.contains('hidden')) renderTeamModal();
  await loadOrdersOnly();
}

function setupRealtime() {
  const companyId = getCompanyId();
  if (!state.user || !companyId) return;
  if (state.realtimeChannel && state.realtimeCompanyId === companyId) return;
  if (state.realtimeChannel) {
    try { supabase.removeChannel(state.realtimeChannel); } catch (_e) {}
    state.realtimeChannel = null;
  }
  state.realtimeCompanyId = companyId;
  const channel = supabase
    .channel(`company-portal-${companyId}-${state.user.id}`)
    .on('postgres_changes', { event: '*', schema: 'public', table: 'company_accounts', filter: `user_id=eq.${companyId}` }, (payload) => {
      companyLog('RT/ACCOUNT', `${payload.eventType}: approved=${payload.new?.is_approved}`);
      loadPortalData();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'company_branches', filter: `company_user_id=eq.${companyId}` }, (payload) => {
      companyLog('RT/BRANCH', payload.eventType);
      loadPortalData();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'company_members', filter: `company_user_id=eq.${companyId}` }, (payload) => {
      companyLog('RT/MEMBER', payload.eventType);
      loadPortalData();
    })
    .on('postgres_changes', { event: '*', schema: 'public', table: 'dispatch_orders', filter: `company_user_id=eq.${companyId}` }, (payload) => {
      const n = payload.new || {};
      companyLog(
        'RT/ORDER',
        `${payload.eventType} #${n.order_code || '?'} st=${n.dispatch_status || '?'}/${n.trip_status || '?'} gps=${n.courier_lat ?? '-'},${n.courier_lng ?? '-'}`
      );
      scheduleOrdersReload(180);
    })
    .subscribe((status) => {
      companyLog('REALTIME', `Status kanala: ${status}`);
    });
  state.realtimeChannel = channel;

  if (!state.refreshTimer) {
    state.refreshTimer = setInterval(() => {
      if (document.visibilityState !== 'visible') return;
      const now = Date.now();
      const hasAcceptedActive = state.orders.some(
        (o) => (o.dispatch_status || '').toUpperCase() === 'ACCEPTED' && (o.trip_status || '').toUpperCase() !== 'COMPLETED'
      );
      const intervalMs = hasAcceptedActive ? 5000 : 15000;
      if (now - state.lastPollAt < intervalMs - 200) return;
      state.lastPollAt = now;
      if (state.company?.is_approved && state.member?.status !== 'pending' && state.member?.status !== 'revoked') loadOrdersOnly();
      else loadPortalData();
    }, 5000);
  }
}

// --- Company Diagnostics / Bug Report Modal ---
function buildDiagnosticsReportText() {
  const activeOrders = state.orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes((o.dispatch_status || '').toUpperCase()));
  const orderSummaryLines = activeOrders.slice(0, 12).map((o) => (
    `  #${o.order_code || o.id}: ${o.dispatch_status}/${o.trip_status} | courier=${o.assigned_courier_name || o.assigned_courier_id || 'none'} | gps=${o.courier_lat ?? 'null'},${o.courier_lng ?? 'null'} @ ${o.courier_location_updated_at || 'never'}`
  ));
  return [
    '=== FLASH DOSTAVA PORTAL ZA FIRME — DIJAGNOSTIČKI IZVEŠTAJ ===',
    `Datum i vreme: ${new Date().toISOString()}`,
    `Verzija: ${COMPANY_PORTAL_VERSION}`,
    `Korisnik: ${state.user?.email || 'nepoznato'} (${state.user?.id || '-'})`,
    `Firma: ${state.company?.company_name || 'neregistrovana'} (odobrena=${Boolean(state.company?.is_approved)}, filijala=${state.branches.length})`,
    `Browser: ${navigator.userAgent}`,
    `Porudžbina ukupno: ${state.orders.length}, aktivnih: ${activeOrders.length}`,
    ...(orderSummaryLines.length ? ['--- AKTIVNE PORUDŽBINE ---', ...orderSummaryLines] : []),
    '',
    `--- DIJAGNOSTIČKI LOGOVI (${debugLogs.length} zapisa) ---`,
    ...debugLogs,
    '==============================================================',
  ].join('\n');
}

function refreshDebugModalPreview() {
  if (debugLogCountEl) debugLogCountEl.textContent = String(debugLogs.length);
  if (debugLogPreviewEl) {
    debugLogPreviewEl.textContent = debugLogs.slice(-60).join('\n') || '(Nema zabeleženih događaja još uvek)';
  }
}

btnOpenDebug?.addEventListener('click', () => {
  if (debugSendStatusEl) debugSendStatusEl.textContent = '';
  refreshDebugModalPreview();
  debugModalEl?.classList.remove('hidden');
});
btnCloseDebug?.addEventListener('click', () => debugModalEl?.classList.add('hidden'));
debugModalEl?.addEventListener('click', (e) => {
  if (e.target === debugModalEl) debugModalEl.classList.add('hidden');
});

btnCopyDebugLog?.addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(buildDiagnosticsReportText());
    if (debugSendStatusEl) debugSendStatusEl.textContent = 'Log kopiran u clipboard.';
  } catch (err) {
    if (debugSendStatusEl) debugSendStatusEl.textContent = `Kopiranje nije uspelo: ${err?.message || err}`;
  }
});

btnSendDebugReport?.addEventListener('click', async () => {
  const commentText = debugCommentEl?.value.trim() || '';
  if (!commentText) {
    if (debugSendStatusEl) debugSendStatusEl.textContent = '⚠️ Unesite kratak opis problema ili komentar pre slanja.';
    debugCommentEl?.focus();
    return;
  }
  btnSendDebugReport.disabled = true;
  if (debugSendStatusEl) debugSendStatusEl.textContent = 'Šaljem izveštaj u Supabase...';
  try {
    const activeOrders = state.orders.filter((o) => !['COMPLETED', 'CANCELLED'].includes((o.dispatch_status || '').toUpperCase()));
    const activeInfo = [
      `Firma: ${state.company?.company_name || 'Neregistrovana'}`,
      `Filijala: ${state.branches.length}`,
      `Aktivnih porudžbina: ${activeOrders.length}/${state.orders.length}`,
    ].join(' | ');

    const { error } = await supabase.from('feedback_reports').insert({
      user_id: state.user?.id || null,
      user_email: state.user?.email || 'unknown',
      category: debugCategoryEl?.value || 'bug',
      comment: commentText,
      active_trip_info: activeInfo,
      diagnostics_log: debugIncludeLogsEl?.checked ? buildDiagnosticsReportText() : null,
      app_version: COMPANY_PORTAL_VERSION,
      device_model: navigator.userAgent.slice(0, 120),
      status: 'new',
    });
    if (error) throw error;
    companyLog('DEBUG', `Poslat izveštaj firme (${debugCategoryEl?.value || 'bug'})`);
    if (debugCommentEl) debugCommentEl.value = '';
    if (debugSendStatusEl) debugSendStatusEl.textContent = '✅ Izveštaj uspešno poslat! Hvala na povratnoj informaciji.';
    refreshDebugModalPreview();
  } catch (err) {
    companyLog('DEBUG/ERR', err?.message || String(err));
    if (debugSendStatusEl) debugSendStatusEl.textContent = `❌ Greška pri slanju: ${err?.message || err}`;
  } finally {
    btnSendDebugReport.disabled = false;
  }
});

function setOnboardingTab(mode) {
  const join = mode === 'join';
  tabOnbCreateBtn?.classList.toggle('active', !join);
  tabOnbJoinBtn?.classList.toggle('active', join);
  createPaneEl?.classList.toggle('hidden', join);
  joinPaneEl?.classList.toggle('hidden', !join);
}

tabOnbCreateBtn?.addEventListener('click', () => setOnboardingTab('create'));
tabOnbJoinBtn?.addEventListener('click', () => setOnboardingTab('join'));

joinForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  if (!state.user) return;
  showFeedback(joinStatusEl, '');
  const code = joinCompanyCodeEl?.value.trim().toUpperCase() || '';
  const fullName = joinFullNameEl?.value.trim() || state.user.user_metadata?.full_name || '';
  if (!code) {
    showFeedback(joinStatusEl, 'Unesite kod firme.', true);
    return;
  }
  btnJoinSubmit.disabled = true;
  btnJoinSubmit.textContent = 'Šaljem zahtev...';
  try {
    const { data, error } = await supabase.rpc('request_join_company_by_code', {
      p_join_code: code,
      p_full_name: fullName || null,
    });
    if (error) throw error;
    companyLog('JOIN', `Kod=${code} -> status=${data?.status} (${data?.company_name || ''})`);
    await loadPortalData();
    setupRealtime();
  } catch (err) {
    showFeedback(joinStatusEl, err?.message || String(err), true);
  } finally {
    btnJoinSubmit.disabled = false;
    btnJoinSubmit.textContent = 'Pošalji zahtev za pridruživanje';
  }
});

function setAuthStatus(msg, isOk = false) {
  if (!authStatusEl) return;
  if (!msg) {
    authStatusEl.className = 'auth-status hidden';
    authStatusEl.textContent = '';
    return;
  }
  authStatusEl.className = `auth-status${isOk ? ' ok' : ''}`;
  authStatusEl.textContent = msg;
}

function setAuthView(mode) {
  const showLogin = mode === 'login';
  const showRegister = mode === 'register';
  const showReset = mode === 'reset';
  const showNewPwd = mode === 'new_password';
  authTabsEl?.classList.toggle('hidden', showReset || showNewPwd);
  tabAuthLoginBtn?.classList.toggle('active', showLogin);
  tabAuthRegisterBtn?.classList.toggle('active', showRegister);
  emailLoginForm?.classList.toggle('hidden', !showLogin);
  emailRegisterForm?.classList.toggle('hidden', !showRegister);
  resetRequestForm?.classList.toggle('hidden', !showReset);
  newPasswordForm?.classList.toggle('hidden', !showNewPwd);
  authDividerEl?.classList.toggle('hidden', showNewPwd);
  btnGoogleLogin?.classList.toggle('hidden', showNewPwd);
}

function isRecoveryUrl() {
  return /type=recovery/i.test(window.location.hash || '')
    || new URLSearchParams(window.location.search).get('type') === 'recovery';
}

function translateAuthErr(err) {
  const msg = String(err?.message || err || '');
  const low = msg.toLowerCase();
  if (low.includes('invalid login credentials')) return 'Pogrešan email ili lozinka.';
  if (low.includes('email not confirmed')) return 'Email adresa još nije potvrđena. Proverite inbox i spam folder.';
  if (low.includes('already registered')) return 'Nalog sa ovim email-om već postoji. Prijavite se ili resetujte lozinku.';
  if (low.includes('password should be at least')) return 'Lozinka mora imati najmanje 6 karaktera.';
  if (low.includes('rate limit')) return 'Previše zahteva za slanje email-a. Sačekajte minut i pokušajte ponovo.';
  return msg;
}

tabAuthLoginBtn?.addEventListener('click', () => { setAuthStatus(''); setAuthView('login'); });
tabAuthRegisterBtn?.addEventListener('click', () => { setAuthStatus(''); setAuthView('register'); });
btnForgotOpen?.addEventListener('click', () => {
  if (resetEmailEl && loginEmailEl?.value) resetEmailEl.value = loginEmailEl.value.trim();
  setAuthStatus('');
  setAuthView('reset');
});
btnResetBack?.addEventListener('click', () => { setAuthStatus(''); setAuthView('login'); });

emailLoginForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  setAuthStatus('');
  const email = loginEmailEl?.value.trim() || '';
  const password = loginPasswordEl?.value || '';
  if (!email || !password) {
    setAuthStatus('Unesite email adresu i lozinku.');
    return;
  }
  btnEmailLogin.disabled = true;
  btnEmailLogin.textContent = 'Prijavljivanje...';
  try {
    const { data, error } = await supabase.auth.signInWithPassword({ email, password });
    if (error) throw error;
    if (data?.session) await handleSession(data.session);
  } catch (err) {
    setAuthStatus(translateAuthErr(err));
  } finally {
    btnEmailLogin.disabled = false;
    btnEmailLogin.textContent = 'Prijavi se email-om';
  }
});

emailRegisterForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  setAuthStatus('');
  const fullName = authRegFullNameEl?.value.trim() || '';
  const email = authRegEmailEl?.value.trim() || '';
  const password = authRegPasswordEl?.value || '';
  const confirm = authRegPasswordConfirmEl?.value || '';
  if (password.length < 6) {
    setAuthStatus('Lozinka mora imati najmanje 6 karaktera.');
    return;
  }
  if (password !== confirm) {
    setAuthStatus('Lozinka i potvrda lozinke se ne poklapaju.');
    return;
  }
  btnEmailRegister.disabled = true;
  btnEmailRegister.textContent = 'Registracija...';
  try {
    const redirectTo = window.location.origin + window.location.pathname;
    const { data, error } = await supabase.auth.signUp({
      email,
      password,
      options: {
        emailRedirectTo: redirectTo,
        data: { full_name: fullName },
      },
    });
    if (error) throw error;
    if (data?.session) {
      await handleSession(data.session);
      return;
    }
    if (Array.isArray(data?.user?.identities) && data.user.identities.length === 0) {
      setAuthStatus('Nalog sa ovim email-om već postoji. Pokušajte prijavu ili reset lozinke.');
      return;
    }
    state.lastSignupEmail = email;
    btnResendConfirm?.classList.remove('hidden');
    setAuthStatus(`Poslali smo link za potvrdu na ${email}. Kliknite link u email-u, pa se prijavite.`, true);
  } catch (err) {
    setAuthStatus(translateAuthErr(err));
  } finally {
    btnEmailRegister.disabled = false;
    btnEmailRegister.textContent = 'Registruj se i potvrdi email';
  }
});

btnResendConfirm?.addEventListener('click', async () => {
  const email = authRegEmailEl?.value.trim() || state.lastSignupEmail;
  if (!email) return;
  btnResendConfirm.disabled = true;
  try {
    const { error } = await supabase.auth.resend({
      type: 'signup',
      email,
      options: { emailRedirectTo: window.location.origin + window.location.pathname },
    });
    if (error) throw error;
    setAuthStatus(`Ponovo smo poslali link za potvrdu na ${email}.`, true);
  } catch (err) {
    setAuthStatus(translateAuthErr(err));
  } finally {
    btnResendConfirm.disabled = false;
  }
});

resetRequestForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  setAuthStatus('');
  const email = resetEmailEl?.value.trim() || '';
  if (!email) {
    setAuthStatus('Unesite email adresu.');
    return;
  }
  btnResetSend.disabled = true;
  btnResetSend.textContent = 'Šaljem...';
  try {
    const { error } = await supabase.auth.resetPasswordForEmail(email, {
      redirectTo: window.location.origin + window.location.pathname,
    });
    if (error) throw error;
    setAuthStatus(`Poslali smo link za reset lozinke na ${email}. Otvorite email i pratite link.`, true);
  } catch (err) {
    setAuthStatus(translateAuthErr(err));
  } finally {
    btnResetSend.disabled = false;
    btnResetSend.textContent = 'Pošalji link za reset lozinke';
  }
});

newPasswordForm?.addEventListener('submit', async (e) => {
  e.preventDefault();
  setAuthStatus('');
  const pwd = newPasswordEl?.value || '';
  const confirm = newPasswordConfirmEl?.value || '';
  if (pwd.length < 6) {
    setAuthStatus('Nova lozinka mora imati najmanje 6 karaktera.');
    return;
  }
  if (pwd !== confirm) {
    setAuthStatus('Lozinke se ne poklapaju.');
    return;
  }
  btnNewPasswordSave.disabled = true;
  btnNewPasswordSave.textContent = 'Čuvam...';
  try {
    const { error } = await supabase.auth.updateUser({ password: pwd });
    if (error) throw error;
    state.passwordRecoveryMode = false;
    if (window.history?.replaceState) {
      window.history.replaceState(null, '', window.location.pathname);
    }
    const { data } = await supabase.auth.getSession();
    if (data?.session) {
      await handleSession(data.session);
    } else {
      setAuthView('login');
      setAuthStatus('Lozinka je promenjena. Sada se možete prijaviti novom lozinkom.', true);
    }
  } catch (err) {
    setAuthStatus(translateAuthErr(err));
  } finally {
    btnNewPasswordSave.disabled = false;
    btnNewPasswordSave.textContent = 'Sačuvaj novu lozinku';
  }
});

async function handleSession(session) {
  if (state.passwordRecoveryMode) {
    authOverlayEl?.classList.remove('hidden');
    shellEl?.classList.add('hidden');
    setAuthView('new_password');
    return;
  }
  if (!session?.user) {
    authOverlayEl?.classList.remove('hidden');
    shellEl?.classList.add('hidden');
    return;
  }
  state.user = session.user;
  companyLog('AUTH', `Prijavljen korisnik: ${session.user.email || session.user.id}`);
  if (userLabelEl) userLabelEl.textContent = session.user.email || '';
  if (!regContactNameEl.value && session.user.user_metadata?.full_name) {
    regContactNameEl.value = session.user.user_metadata.full_name;
  }
  if (joinFullNameEl && !joinFullNameEl.value && session.user.user_metadata?.full_name) {
    joinFullNameEl.value = session.user.user_metadata.full_name;
  }
  authOverlayEl?.classList.add('hidden');
  shellEl?.classList.remove('hidden');
  await loadPortalData();
  setupRealtime();
}

btnGoogleLogin?.addEventListener('click', () => {
  supabase.auth.signInWithOAuth({
    provider: 'google',
    options: { redirectTo: window.location.origin + window.location.pathname },
  });
});

btnLogout?.addEventListener('click', async () => {
  await supabase.auth.signOut();
  window.location.reload();
});

btnRefresh?.addEventListener('click', loadPortalData);
btnPendingCheck?.addEventListener('click', loadPortalData);

window.__COMPANY_PORTAL_VERSION__ = COMPANY_PORTAL_VERSION;

if (isRecoveryUrl()) {
  state.passwordRecoveryMode = true;
  setAuthView('new_password');
}
supabase.auth.getSession().then(({ data }) => handleSession(data.session));
supabase.auth.onAuthStateChange((event, session) => {
  if (event === 'PASSWORD_RECOVERY') {
    state.passwordRecoveryMode = true;
    authOverlayEl?.classList.remove('hidden');
    shellEl?.classList.add('hidden');
    setAuthView('new_password');
    setAuthStatus('Unesite novu lozinku za vaš nalog.', true);
    return;
  }
  if (event === 'SIGNED_OUT') {
    state.user = null;
    state.company = null;
    state.member = null;
    state.invitesClaimedForUid = null;
    handleSession(null);
    return;
  }
  if (session?.user && (!state.user || state.user.id !== session.user.id)) handleSession(session);
});
