import { MapView } from './map.js';
import { icon, hydrateIcons } from './icons.js';
import { dashboard3DMarkup, dashboardDrawersMarkup, activeChipsMarkup, selectedCard } from './dashboard.js';
import { cacheEvents, cacheSaved, cachePrefs, getPrefs, cacheProvider, getProvider } from './idb.js';

const $ = (s, root = document) => root.querySelector(s);
const h = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const state = { view: 'dashboard', selected: null, radius: 10, selectedDate: null, ranked: [], aiMarkup: '', user: null, config: {}, events: [], saved: [], dashboard: null, health: {}, location: null, radarDate: null, load: 0, selectedCity: 'globe', mapStyle: 'dark' };
const titles = { dashboard: ['Dashboard', ''], events: ['Events', 'Real records, clear provenance.'], explore: ['Find your next nearby.', 'Make room for something worth showing up for.'], radar: ['A little ahead of the crowd.', 'Your opportunity radar, one day at a time.'], saved: ['Keep the good ones close.', 'Your saved opportunities, ready when you are.'], ai: ['A second opinion, grounded.', 'Compare real records. Keep the final decision yours.'], preferences: ['Make it feel like you.', 'A few interests. A time zone. Better suggestions.'], admin: ['Care for the collection.', 'Validate local records and keep event information useful.'] };
let globe, map, toastTimer, inlineDetails = false, detailRequest = 0, activeSuggestion = -1;

async function api(path, options = {}) {
  const response = await fetch('/api' + path, { credentials: 'same-origin', ...options, headers: { ...(options.body ? { 'Content-Type': 'application/json' } : {}), ...options.headers } });
  const data = await response.json();
  if (!response.ok) { const error = new Error(data.error || `Request failed (${response.status})`); error.status = response.status; throw error; }
  return data;
}
const post = (path, body = {}) => api(path, { method: 'POST', body: JSON.stringify(body) });
function toast(message, error = false) { clearTimeout(toastTimer); const el = $('#toast'); el.textContent = message; el.className = error ? 'error' : ''; el.hidden = false; toastTimer = setTimeout(() => el.hidden = true, 6000); }
function date(value, options = {}) { return new Intl.DateTimeFormat('en-MY', { timeZone: state.user?.zone || 'Asia/Kuala_Lumpur', ...options }).format(new Date(value)); }
function cost(event) { return event.price === null ? 'Price unknown' : event.price === 0 ? 'Free' : `${event.currency} ${event.price.toFixed(2)}`; }
function url(value) { try { const u = new URL(value); return ['https:', 'http:'].includes(u.protocol) ? h(u.href) : ''; } catch { return ''; } }
function syncLocationLabel() {
  const labelEl = $('#location-label');
  const statusEl = $('#location-status');
  if (labelEl) labelEl.textContent = state.location ? (state.location.label || 'Selected region') : 'Worldwide';
  if (statusEl) statusEl.textContent = state.location ? (state.location.mode === 'live' ? 'Location enabled' : 'Manual location') : 'Worldwide';
}
function query() {
  const data = new FormData($('#filters')), params = new URLSearchParams();
  for (const key of ['q', 'category', 'days']) if (data.get(key)) params.set(key, data.get(key));
  if (data.has('freeOnly')) params.set('freeOnly', 'true');
  if (state.location) { params.set('lat', state.location.lat); params.set('lon', state.location.lon); params.set('radiusKm', state.location.radius); }
  if (state.selectedDate) params.set('date', state.selectedDate);
  return '?' + params;
}
function openModal(title, markup) {
  if (inlineDetails && $('#selected-host')) { const host = $('#selected-host'); host.innerHTML = '<section tabindex="-1" class="expanded-event liquid-glass" aria-label="Expanded event details"><header><h2>' + h(title) + '</h2><button class="icon-button" data-action="collapse-details" aria-label="Collapse event details">' + icon('close') + '</button></header><div class="expanded-event-body">' + markup + '</div></section>'; host.querySelector('.expanded-event').focus({ preventScroll: true }); return; }
  $('#modal-title').textContent = title; $('#modal-body').innerHTML = markup; if (!$('#modal').open) $('#modal').showModal();
}
function closeModal() { detailRequest++; inlineDetails = false; $('#modal').close(); }
function empty(title, message, button = '') { return `<div class="empty"><h2>${h(title)}</h2><p>${h(message)}</p>${button}</div>`; }
function setProfile() {
  $('#profile-name').textContent = state.user?.role === 'ADMIN' ? 'Administrator' : state.user ? 'Student demo' : 'Guest';
  $('#profile-role').textContent = state.user?.zone?.replaceAll('_', ' ') || 'Local workspace';
  $('#avatar').textContent = state.user?.role === 'ADMIN' ? 'A' : 'S';
  $('#admin-nav').hidden = state.user?.role !== 'ADMIN';
  moveNavigationIndicator();
}
async function boot() {
  try {
    const cachedPrefs = await getPrefs().catch(() => null);
    if (cachedPrefs) { state.user = { id: 'student', interests: cachedPrefs.interests || '', zone: cachedPrefs.zone || 'Asia/Kuala_Lumpur', canManageEvents: () => false, role: () => 'STUDENT', withPreferences: (i, z) => { state.user.interests = i; state.user.zone = z; return state.user; } }; }
    [state.config, state.health] = await Promise.all([api('/config'), api('/health')]);
    state.user = await api('/session/status'); setProfile(); syncLocationLabel();
    $('#server-status').textContent = 'Java connected';
    await enter(location.hash && location.hash !== '#home' ? location.hash.slice(1) : 'dashboard');
  } catch (error) { $('#server-status').textContent = 'Server unavailable'; toast('Cannot reach Java. Start the web server and reload.', true); }
}
async function enter(view = 'dashboard') {
  if (!state.user) { try { state.user = await post('/session/demo'); setProfile(); } catch (error) { toast(error.message, true); return; } }
  $('#app').hidden = false; globe?.setActive?.(true); await navigate(view);
}
function home() { navigate('dashboard'); }
async function navigate(view) {
  if (!state.user) { showAccess(); return; } inlineDetails = false; closeModal();
  state.view = titles[view] ? view : 'explore'; if (state.view === 'admin' && state.user?.role !== 'ADMIN') state.view = 'explore';
  const [title, description] = titles[state.view]; $('#page-title').textContent = title; $('#page-description').textContent = description;
  for (const button of document.querySelectorAll('[data-view]')) { if (button.dataset.view === state.view) button.setAttribute('aria-current', 'page'); else button.removeAttribute('aria-current'); }
  $('#discovery-controls').hidden = !['events', 'radar', 'ai'].includes(state.view); state.radarDate = null;
  $('.page-heading').hidden = ['dashboard', 'explore'].includes(state.view);
  moveNavigationIndicator(); history.replaceState(null, '', '#' + state.view); await loadView();
}
function moveNavigationIndicator() { const nav = $('#navigation'), active = nav.querySelector('[aria-current=page]'); nav.style.setProperty('--selection-opacity', active ? '1' : '0'); if (active) { nav.style.setProperty('--selection-top', active.offsetTop + 'px'); nav.style.setProperty('--selection-height', active.offsetHeight + 'px'); nav.style.setProperty('--selection-left', active.offsetLeft + 'px'); nav.style.setProperty('--selection-width', active.offsetWidth + 'px'); } }
window.addEventListener('resize', moveNavigationIndicator);
document.fonts?.ready?.then(moveNavigationIndicator);
window.addEventListener('hashchange', () => { const v = location.hash.slice(1); if (v && v !== state.view) navigate(v); });
const DAILY_CACHE_KEY = 'hellocommunity_daily_cache_v1';
const LUMA_DAILY_KEY = 'hellocommunity_luma_daily_v1';
const todayKey = () => new Date().toLocaleDateString('en-CA', { timeZone: state.user?.zone || 'Asia/Kuala_Lumpur' });
function readDailyCache(key) {
  try {
    const raw = localStorage.getItem(DAILY_CACHE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    return parsed?.date === todayKey() ? (parsed.entries?.[key] || null) : null;
  } catch { return null; }
}
function writeDailyCache(key, payload) {
  try {
    const date = todayKey();
    const prev = JSON.parse(localStorage.getItem(DAILY_CACHE_KEY) || 'null');
    const entries = prev?.date === date && prev.entries ? prev.entries : {};
    const keys = Object.keys(entries);
    if (keys.length >= 6 && !entries[key]) delete entries[keys[0]];
    entries[key] = payload;
    localStorage.setItem(DAILY_CACHE_KEY, JSON.stringify({ date, entries }));
  } catch { }
}
function clearDailyCache() {
  try { localStorage.removeItem(DAILY_CACHE_KEY); } catch { }
}
async function fetchLumaDaily(lat, lon, radiusKm) {
  const date = todayKey();
  try {
    const cached = JSON.parse(localStorage.getItem(LUMA_DAILY_KEY) || 'null');
    if (cached?.date === date && Array.isArray(cached.events)) return cached.events;
  } catch { }
  const params = new URLSearchParams();
  if (lat != null && lon != null) { params.set('lat', lat); params.set('lon', lon); }
  if (radiusKm != null) params.set('radiusKm', radiusKm);
  const events = await api('/luma/events' + (params.toString() ? '?' + params : ''));
  try { localStorage.setItem(LUMA_DAILY_KEY, JSON.stringify({ date, events })); } catch { }
  return events;
}
async function loadView() {
  detailRequest++; inlineDetails = false;
  const aiKey = query() + '|' + (state.user?.interests || '') + '|' + (state.user?.zone || ''); if (state.aiKey !== aiKey) { state.aiMarkup = ''; state.aiKey = aiKey; }
  const id = ++state.load;
  const isDash = ['dashboard', 'explore'].includes(state.view);
  const canUpdateMapInPlace = isDash && map && $('#map');
  const params = query();
  const daily = readDailyCache(params);
  if (!canUpdateMapInPlace && !daily) {
    map?.destroy(); map = null;
    globe?.dispose(); globe = null;
    $('#view-content').innerHTML = isDash ? '<div class="dashboard-skeleton" aria-label="Loading opportunities"><div class="skeleton-map"></div><span class="sr-only">Finding your opportunities…</span></div>' : '<div class="loading">Finding your opportunities…</div>';
  }
  try {
    let events, dashboard, saved, health, ranked;
    if (daily && state.user) {
      [saved, health] = await Promise.all([api('/saved'), api('/health')]);
      if (health?.dataVersion && daily.dataVersion !== health.dataVersion) {
        // Event data changed since this was cached (e.g. a new deploy): drop the stale cache and refetch.
        clearDailyCache();
        [events, dashboard, ranked] = await Promise.all([api('/events' + params), api('/dashboard' + params), api('/rankings' + params)]);
        writeDailyCache(params, { events, dashboard, ranked, dataVersion: health.dataVersion });
      } else {
        ({ events, dashboard, ranked } = daily);
      }
    } else {
      [events, dashboard, saved, health, ranked] = await Promise.all([api('/events' + params), api('/dashboard' + params), state.user ? api('/saved') : Promise.resolve([]), api('/health'), api('/rankings' + params)]);
      if (state.user) writeDailyCache(params, { events, dashboard, ranked, dataVersion: health?.dataVersion });
    }
    if (id !== state.load) return;
    Object.assign(state, { events, dashboard, saved, health, ranked }); $('#server-status').textContent = 'Java connected';
    await cacheEvents(state.events); if (state.user) await cacheSaved(state.user.id, state.saved);
    $('#filter-summary').textContent = `${state.location ? `Within ${state.location.radius} km` : 'Worldwide'} · ${dashboard.zone.replaceAll('_', ' ')} · ${events.length} matching`;
    if (isDash) await renderIntegratedDashboard();
    if (state.view === 'events') $('#view-content').innerHTML = `<div class="event-list">${events.length ? events.map(card).join('') : empty('No matching events.', 'Try different filters or switch back to Worldwide.')}</div>`;
    if (state.view === 'radar') renderRadar();
    if (state.view === 'saved') $('#view-content').innerHTML = `<div class="section-title"><h2>Your Saved Shortlist</h2><span class="badge-count">${saved.length} saved</span></div>` + (saved.length ? `<div class="event-list">${saved.map(card).join('')}</div>` : empty('A little room for possibility.', 'Save an event with the bookmark icon and it will be waiting here.', '<button class="button primary" data-action="go-explore">Explore events</button>'));
    if (state.view === 'ai') renderAI();
    if (state.view === 'preferences') renderPreferences();
    if (state.view === 'admin') await renderAdmin(id);
  } catch (error) {
    if (id !== state.load) return;
    map?.destroy(); map = null;
    $('#view-content').innerHTML = empty('Something interrupted the search.', error.message, '<button class="button secondary" data-action="refresh">Try again</button>');
    if (error.status === 401) { state.user = null; setProfile(); }
  }
}
function card(event) {
  const saved = state.saved.some(e => e.id === event.id);
  const catColor = event.category === 'technology' ? 'violet' : event.category === 'education' ? 'cyan' : '';
  return `<article class="event-card">
    <div class="date-tile">
      <span>${h(date(event.start, { month: 'short' }))}</span>
      <strong>${h(date(event.start, { day: '2-digit' }))}</strong>
    </div>
    <div class="event-body">
      <span class="event-category-badge ${catColor}">${h(event.category)}</span>
      <button class="event-title" data-action="details" data-id="${h(event.id)}">${h(event.title.replace(/^\[DEMO\]\s*/, ''))}</button>
      <div class="event-meta">
        <span>${icon('clock')}${h(date(event.start, { weekday: 'short', hour: 'numeric', minute: '2-digit' }))}</span>
        <span>${icon('pin')}${h(event.venue || 'Venue unknown')}</span>
      </div>
      <div class="event-tags">
        <span class="tag ${event.source === 'DEMO_FIXTURE' ? 'demo' : ''}">${event.source === 'DEMO_FIXTURE' ? 'Demo fixture' : h(event.source)}</span>
        <span class="tag ${event.price === 0 ? 'free' : ''}">${h(cost(event))}</span>
        ${!event.locationVerified ? '<span class="tag">Location unverified</span>' : ''}
        ${event.end === null ? '<span class="tag">Duration unknown</span>' : ''}
      </div>
    </div>
    <button class="save-button glass-pill" data-action="save" data-id="${h(event.id)}" aria-pressed="${saved}" aria-label="${saved ? 'Unsave' : 'Save'} ${h(event.title)}">
      ${icon('bookmark')}
    </button>
  </article>`;
}
function updateDisclosureVisibility() {
  const disc = $('#map-disclosure');
  if (!disc) return;
  disc.hidden = !$('#globe-selected-drawer')?.hidden;
}
function syncDashboardControls() {
  const catInput = $('#filters [name=category]');
  const selectCat = $('#select-category');
  if (selectCat && catInput) selectCat.value = catInput.value;
  const selectRad = $('#select-radius');
  if (selectRad) selectRad.value = state.location ? String(state.location.radius || state.radius || 10) : '';
  const selectCity = $('#select-city');
  if (selectCity) selectCity.value = state.selectedCity || 'globe';
  const chipsEl = $('#dashboard-active-filters');
  if (chipsEl) {
    const html = activeChipsMarkup(state);
    chipsEl.innerHTML = html;
    chipsEl.hidden = !html;
  }
  const disc = $('#map-disclosure span');
  if (disc) {
    const verifiedCount = state.events.filter(e => e.locationVerified && e.latitude !== null && e.longitude !== null).length;
    const demoCount = state.events.filter(e => e.source === 'DEMO_FIXTURE').length;
    disc.textContent = `${demoCount} demo · ${verifiedCount} map pins · ${state.events.length} total`;
  }
}
async function renderIntegratedDashboard() {
  if (!state.events.some(e => e.id === state.selected)) {
    state.selected = state.events.find(e => e.locationVerified)?.id || state.events[0]?.id || null;
  }
  if (map && $('#map') && $('#dashboard-drawers')) {
    map.updateEvents(state.events, state.location);
    map.select(state.selected);
    const selectedOpen = !$('#globe-selected-drawer')?.hidden;
    $('#dashboard-drawers').innerHTML = dashboardDrawersMarkup(state, date);
    if (selectedOpen && state.selected) {
      const selDrawer = $('#globe-selected-drawer');
      if (selDrawer) selDrawer.hidden = false;
    }
    syncDashboardControls();
    updateDisclosureVisibility();
    return;
  }

  globe?.dispose(); globe = null; map?.destroy(); map = null;
  $('#view-content').innerHTML = dashboard3DMarkup(state, date);

  const mapEl = $('#map');
  if (mapEl) {
    try {
      const initialZoom = state.view === 'explore' || state.location ? 12.2 : 2.2;
      map = new MapView(mapEl, state.config.mapboxToken, state.events, state.location, selectEvent, initialZoom, state.mapStyle);
      window.map = map;
      map.select(state.selected);
      map.start();
    } catch (err) {
      console.warn('3D Map initialization error:', err);
    }
  }
}

function selectEvent(id) {
  detailRequest++;
  inlineDetails = false;
  state.selected = id;
  const ev = state.events.find(x => x.id === id);
  const host = $('#selected-host');
  if (host) {
    host.innerHTML = selectedCard(state, date);
    map?.select?.(id);
    return;
  }
  const drawer = $('#globe-selected-drawer');
  if (drawer && ['dashboard', 'explore'].includes(state.view)) {
    drawer.innerHTML = selectedCard(state, date);
    drawer.hidden = false;
    updateDisclosureVisibility();
    map?.select?.(id);
    if (ev?.latitude != null && ev?.longitude != null) {
      map?.flyTo(ev.latitude, ev.longitude, 15.2, 40);
    }
    return;
  }
  showDetails(id);
}
function renderRadar() {
  const selected = state.dashboard.days.find(d => d.date === state.radarDate);
  const events = selected ? state.events.filter(e => selected.ids.includes(e.id)) : state.events;
  $('#view-content').innerHTML = `
    <div class="radar-view-layout">
      <div class="section-title">
        <div>
          <h2>14-Day Opportunity Radar</h2>
          <p>${selected ? `Showing ${selected.label} — click again to show all days` : 'Select any day to filter matching events'}</p>
        </div>
        <span class="badge-count">${events.length} opportunities</span>
      </div>
      <div class="radar-grid">
        ${state.dashboard.days.map(d => `
          <button class="radar-day ${d.count ? 'has-events' : ''} ${d.date === state.radarDate ? 'selected' : ''}" data-action="radar-day" data-date="${d.date}" aria-pressed="${d.date === state.radarDate}">
            <span class="radar-day-label">${h(d.label)}</span>
            <strong class="radar-day-count">${d.count}</strong>
            <span class="radar-day-sub">${d.count === 1 ? 'event' : 'events'}</span>
          </button>
        `).join('')}
      </div>
      <div class="event-list">
        ${events.length ? events.map(card).join('') : empty('A quiet day.', 'Select another date, or explore spontaneous opportunities on the 3D dashboard.')}
      </div>
    </div>
  `;
}
function renderAI() {
  $('#view-content').innerHTML = `
    <div class="ai-view-layout">
      <section class="content-panel liquid-glass ai-panel">
        <div class="ai-intro">
          <div class="ai-symbol" aria-hidden="true">${icon('sparkle')}</div>
          <div>
            <h2>HelloCommunity AI Advisor</h2>
            <p>Compare real events grounded strictly in your current search, distance, and student interests.</p>
          </div>
        </div>
        <form id="ai-form" class="ai-composer">
          <label class="field">
            <span>What would help you decide?</span>
            <textarea name="question" maxlength="2000" placeholder="e.g. Which event is best for computer science students interested in AI and hackathons?" required></textarea>
          </label>
          <div class="quick-prompts">
            <small>Quick prompts:</small>
            <button type="button" class="prompt-chip" data-action="fill-prompt" data-text="Which event is best for computer science students?">💻 CS & Tech</button>
            <button type="button" class="prompt-chip" data-action="fill-prompt" data-text="Which free events are coming up soonest?">🎟️ Free Events</button>
            <button type="button" class="prompt-chip" data-action="fill-prompt" data-text="Which upcoming events match my interests best?">✨ Best Matches</button>
          </div>
          <div class="form-actions">
            <button class="button primary" type="submit">Ask AI Advisor ${icon('arrow')}</button>
            <span class="tag demo">${state.events.length} candidate records</span>
          </div>
        </form>
        <div class="notice ${state.health.ai === 'NOT_CONFIGURED' ? 'warning' : ''}">
          ${state.health.ai === 'NOT_CONFIGURED' ? 'AI is not configured. You can still get deterministic ranked options, with an honest fallback message.' : 'AI service is configured and active. Explanations use only the selected records.'}
        </div>
        <div id="ai-result" aria-live="polite">${state.aiMarkup || ''}</div>
      </section>
      <section class="ai-candidates-panel liquid-glass">
        <div class="panel-header">
          <h3>${icon('calendar')} Available Candidates (${state.events.length})</h3>
        </div>
        <div class="ai-candidate-list">
          ${state.events.slice(0, 8).map(e => `
            <button type="button" class="ai-candidate-item" data-action="details" data-id="${h(e.id)}">
              <span class="category-badge ${e.category === 'technology' ? 'violet' : ''}">${h(e.category)}</span>
              <strong>${h(e.title.replace(/^\[DEMO\]\s*/, ''))}</strong>
              <small>${icon('clock')}${h(date(e.start, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${icon('pin')}${h(e.venue || 'Venue unknown')}</small>
            </button>
          `).join('')}
        </div>
      </section>
    </div>
  `;
}
function renderPreferences() {
  $('#view-content').innerHTML = `
    <div class="preferences-view-layout">
      <section class="content-panel liquid-glass preferences-panel">
        <div class="preferences-intro">
          <div class="pref-symbol">${icon('settings')}</div>
          <div>
            <h2>Your Learning & Event Preferences</h2>
            <p>Preferences are saved locally in text files. Influences deterministic ranking and recommendations.</p>
          </div>
        </div>
        <form id="preferences-form" class="form-grid">
          <label class="field full">
            <span>Interests, separated by commas</span>
            <input name="interests" maxlength="500" value="${h(state.user?.interests || '')}" placeholder="e.g. technology, artificial intelligence, hackathons, robotics">
            <small>Use event categories and topics to influence deterministic rankings.</small>
          </label>
          <label class="field full">
            <span>Preferred Time Zone</span>
            <input name="zone" value="${h(state.user?.zone || 'Asia/Kuala_Lumpur')}" required list="zones">
            <datalist id="zones">
              <option value="Asia/Kuala_Lumpur">
              <option value="Asia/Singapore">
              <option value="Europe/London">
              <option value="America/New_York">
              <option value="UTC">
            </datalist>
            <small>Dates, times, and calendar radar windows are calculated by Java in this zone.</small>
          </label>
          <div class="form-actions full">
            <button class="button primary" type="submit">Save Preferences ${icon('arrow')}</button>
          </div>
        </form>
      </section>
    </div>
  `;
}
async function renderAdmin(id) {
  const events = await api('/admin/events'); if (id !== state.load) return;
  $('#view-content').innerHTML = `<div class="admin-toolbar"><button class="button primary" data-action="add-event">+ Add local event</button><button class="button secondary" data-action="report">Download text report</button><button class="button ghost" data-action="refresh-sources">Refresh sources</button></div><div class="notice">Local administrator access. Creating or editing a record labels its source LOCAL_ADMIN. Only mark coordinates verified after checking them independently.</div><div class="admin-list">${events.map(e => `<article class="admin-row"><div><strong>${h(e.title)}</strong><small>${h(e.id)} · ${h(e.source)}${e.cancelled ? ' · Cancelled' : ''} · ${h(date(e.start, { dateStyle: 'medium' }))}</small></div><div><button class="button ghost" data-action="edit-event" data-id="${h(e.id)}">Edit</button><button class="button ghost danger" data-action="delete-event" data-id="${h(e.id)}">Delete</button></div></article>`).join('') || empty('No records.', 'Add a local event to begin.')}</div>`;
}
function renderInsights(target, data) {
  if (!target) return;
  const links = (data.sources || []).map(s => {
    const safeUrl = url(s.url);
    return `<div class="insight-item">${safeUrl ? `<a href="${safeUrl}" target="_blank" rel="noopener noreferrer">${h(s.title || safeUrl)} ↗</a>` : `<strong>${h(s.title || 'Source')}</strong>`}${s.snippet ? `<p>${h(s.snippet)}</p>` : ''}</div>`;
  }).join('');
  target.innerHTML = `<div class="insights-head">${icon('search')}<strong>Live Web Insights (Tavily)</strong></div>${data.summary ? `<p class="insights-summary">${h(data.summary)}</p>` : ''}${links || '<p class="insights-empty">No extra web pages found for this event.</p>'}`;
  target.hidden = false;
}
async function showDetails(id) {
  $('#search-suggestions').hidden = true;
  $('#global-search')?.setAttribute('aria-expanded', 'false');
  const request = ++detailRequest;
  inlineDetails = !!$('#selected-host') && !$('#modal').open; state.selected = id;
  openModal('Event details', '<div class="loading">Loading the source record…</div>');
  try {
    const [e, sources] = await Promise.all([api('/events/' + encodeURIComponent(id)), api('/events/' + encodeURIComponent(id) + '/provenance')]);
    if (request !== detailRequest || state.selected !== id || (!$('#modal').open && !inlineDetails)) return;
    const registration = url(e.registrationUrl), source = url(e.sourceUrl);
    openModal(e.title, `<div class="event-tags"><span class="tag ${e.source === 'DEMO_FIXTURE' ? 'demo' : ''}">${h(e.source)}</span><span class="tag">${h(e.category)}</span>${e.cancelled ? '<span class="tag demo">Cancelled</span>' : ''}</div><dl class="detail-facts"><div><dt>Starts</dt><dd>${h(date(e.start, { dateStyle: 'full', timeStyle: 'short' }))}</dd></div><div><dt>Ends</dt><dd>${e.end ? h(date(e.end, { dateStyle: 'medium', timeStyle: 'short' })) : 'Duration unknown'}</dd></div><div><dt>Venue</dt><dd>${h(e.venue || 'Unknown')}<br>${h(e.address)}</dd></div><div><dt>Cost</dt><dd>${h(cost(e))}</dd></div><div><dt>Organizer</dt><dd>${h(e.organizer || 'Unknown')}</dd></div><div><dt>Source time zone</dt><dd>${h(e.zone)}</dd></div></dl><p class="detail-description">${h(e.description || 'No description supplied.')}</p><div class="notice ${!e.locationVerified ? 'warning' : ''}">${e.locationVerified ? `Verified coordinates: ${h(e.latitude)}, ${h(e.longitude)}` : 'Location unverified. This event is not shown as a map marker.'} Registration availability is not confirmed.</div><div class="form-actions"><button class="button primary" data-action="save" data-id="${h(e.id)}">${state.saved.some(s => s.id === e.id) ? 'Remove from saved' : 'Save event'}</button>${registration ? `<a class="button secondary" href="${registration}" target="_blank" rel="noopener noreferrer">Registration source ↗</a>` : '<span class="tag">No registration link</span>'}<button type="button" class="button secondary tavily-btn" data-action="tavily-insights" data-id="${h(e.id)}" title="Fetch extra web insights via Tavily">${icon('search')}<span>Web insights</span></button></div><div id="tavily-insights" class="tavily-insights" hidden></div><div class="sources"><h3>Source & verification</h3><p>Retrieved ${h(date(e.retrievedAt, { dateStyle: 'medium', timeStyle: 'short' }))}. ${e.source === 'DEMO_FIXTURE' ? 'Fictional fixture, not a real opportunity.' : 'Check the original organizer source before making plans.'}</p>${source ? `<a class="source-link" href="${source}" target="_blank" rel="noopener noreferrer">${h(e.sourceUrl)} ↗</a>` : ''}<p>${sources.length} preserved source record${sources.length === 1 ? '' : 's'}.</p><ul>${sources.map(s => `<li>${h(s.source)} · ${h(s.id)}</li>`).join('')}</ul></div>`);
    const cached = await getProvider('tavily-insights:' + id).catch(() => null);
    if (cached && request === detailRequest && state.selected === id) renderInsights($('#tavily-insights'), cached);
  } catch (error) { if (request === detailRequest && state.selected === id && ($('#modal').open || inlineDetails)) openModal('Could not load this event.', empty('Unavailable', error.message)); }
}
function showLocation() {
  inlineDetails = false;
  openModal('Choose your starting point.', `<p>Coordinates are used for this search only. No location is requested until you choose the button below.</p><button class="button secondary" data-action="geolocate">Use my current location</button><label class="field city-picker">Search supported cities<input id="city-search" type="search" placeholder="Kuala Lumpur, Singapore, Tokyo, London…"><small>Region presets; enter coordinates below for another place.</small></label><label class="field city-picker">Choose a city or campus<select id="city-picker"><option value="">Select a known region…</option><option value="3.139,101.6869,Kuala Lumpur">Kuala Lumpur</option><option value="3.1209,101.6538,University of Malaya">University of Malaya</option><option value="1.3521,103.8198,Singapore">Singapore</option><option value="35.6762,139.6503,Tokyo">Tokyo</option><option value="51.5074,-0.1278,London">London</option><option value="37.7749,-122.4194,San Francisco">San Francisco</option><option value="40.7128,-74.0060,New York">New York</option></select></label><p>Or enter a location manually:</p><form id="location-form" class="form-grid"><label class="field full">Location label<input name="label" value="${h(state.location?.label || '')}" placeholder="e.g. My campus" maxlength="80"></label><label class="field">Latitude<input type="number" step="any" min="-90" max="90" name="lat" required value="${h(state.location?.lat ?? '')}" placeholder="-90 to 90"></label><label class="field">Longitude<input type="number" step="any" min="-180" max="180" name="lon" required value="${h(state.location?.lon ?? '')}" placeholder="-180 to 180"></label><label class="field full">Search radius<select name="radius">${[5, 10, 25, 50].map(n => `<option value="${n}" ${n === (state.location?.radius || 10) ? 'selected' : ''}>${n} km</option>`).join('')}</select></label><div class="form-actions full"><button class="button primary" type="submit">Use this location</button><button class="button ghost" type="button" data-action="clear-location">Worldwide (All locations)</button></div></form><p>Only records with verified coordinates can match a radius. Demo fixtures intentionally have none.</p>`);
}
function showFreeTime() {
  inlineDetails = false;
  const today = state.dashboard?.today || '';
  openModal('A little time. A good opportunity.', `<p>Find events that overlap your free time. Current category, cost and radius filters still apply.</p><form id="free-time-form" class="form-grid"><label class="field">From<input name="localFrom" type="datetime-local" required value="${today}T10:00"></label><label class="field">Until<input name="localTo" type="datetime-local" required value="${today}T13:00"></label><label class="field full">Time zone<input name="zone" required value="${h(state.user?.zone || 'Asia/Kuala_Lumpur')}"></label><div class="form-actions full"><button type="submit" class="button primary">Find a fit</button></div></form><div id="free-time-results" aria-live="polite"></div>`);
}
function showAccess() {
  inlineDetails = false;
  openModal('Your local workspace.', `<p>Student demo is ready to explore without a password. Administrator access requires the private token printed by the Java server on this computer.</p><div class="form-actions"><button class="button secondary" data-action="student-login">Use student demo</button>${state.user ? '<button class="button ghost" data-action="logout">Sign out</button>' : ''}</div><hr><form id="admin-login-form"><label class="field">Administrator token<input type="password" name="token" autocomplete="off" required maxlength="128" placeholder="Paste the token from your local Java terminal"></label><div class="form-actions"><button class="button primary" type="submit">Open administrator workspace</button></div></form><p>Access stays on this computer. Tokens expire when the Java server restarts.</p>`);
}
function showProviders() {
  inlineDetails = false;
  openModal('Connected services.', `<p>These states describe this running application, not installed assistant plugins. Offline features remain available.</p><div class="provider-list">${[['Java backend', 'CONNECTED'], ['AI explanations', state.health.ai], ['Luma', state.health.luma], ['Tavily', state.health.tavily], ['Mapbox', state.config.mapboxToken ? 'CONFIGURED · LIVE UNVERIFIED' : 'NOT_CONFIGURED']].map(([name, status]) => `<div class="provider-row"><strong>${h(name)}</strong><span>${h((status || 'UNKNOWN').replaceAll('_', ' '))}</span></div>`).join('')}</div><p>Configure provider credentials in config.txt, then restart Java. Only a restricted public Mapbox token is sent to the browser. Private keys are never exposed here.</p>`);
}
function eventForm(e = {}) {
  const input = (name, label, value = '', type = 'text', extra = '') => `<label class="field">${label}<input name="${name}" type="${type}" value="${h(value ?? '')}" ${extra}></label>`;
  openModal(e.id ? 'Edit local event.' : 'Add a local opportunity.', `<form id="event-form" data-edit="${e.id ? 'true' : 'false'}" class="form-grid">${input('id', 'Stable ID', e.id, 'text', `required pattern="[A-Za-z0-9_-]{1,80}" ${e.id ? 'readonly' : ''}`)}${input('title', 'Title', e.title, 'text', 'required maxlength="200"')}${input('start', 'Start (ISO instant)', e.start || '', 'text', 'required placeholder="2026-12-01T02:00:00Z"')}${input('end', 'End (optional ISO instant)', e.end)}${input('zone', 'Source time zone', e.zone || 'Asia/Kuala_Lumpur', 'text', 'required')}${input('category', 'Category', e.category || 'education', 'text', 'required')}${input('organizer', 'Organizer', e.organizer)}${input('venue', 'Venue', e.venue)}<label class="field full">Address<input name="address" value="${h(e.address)}" maxlength="500"></label><label class="field full">Description<textarea name="description" maxlength="10000">${h(e.description)}</textarea></label>${input('latitude', 'Latitude (optional)', e.latitude, 'number', 'step="any" min="-90" max="90"')}${input('longitude', 'Longitude (optional)', e.longitude, 'number', 'step="any" min="-180" max="180"')}<label class="checkbox full"><input type="checkbox" name="locationVerified" ${e.locationVerified ? 'checked' : ''}>I independently verified these coordinates</label>${input('price', 'Price (blank means unknown)', e.price, 'number', 'step="0.01" min="0"')}${input('currency', 'Currency (e.g. MYR)', e.currency)}${input('sourceUrl', 'Original source URL', e.sourceUrl, 'url')}${input('registrationUrl', 'Registration URL', e.registrationUrl, 'url')}<label class="checkbox full"><input type="checkbox" name="cancelled" ${e.cancelled ? 'checked' : ''}>Event cancelled</label><div class="form-actions full"><button class="button primary" type="submit">Save local record</button><button class="button ghost" type="button" data-action="close-modal">Cancel</button></div></form>`);
}

document.addEventListener('click', async event => {
  const nav = event.target.closest('[data-view]'); if (nav) { await navigate(nav.dataset.view); return; }
  const control = event.target.closest('[data-globe]'); if (control) { globe?.control(control.dataset.globe); return; }
  const button = event.target.closest('[data-action]'); if (!button) return;
  const action = button.dataset.action, id = button.dataset.id;
  if (await dashboardAction(action, button, id)) return;
  try {
    if (action === 'explore' || action === 'go-explore') await enter();
    if (action === 'home') home();
    if (action === 'close-modal') closeModal();
    if (action === 'refresh') await loadView();
    if (action === 'location') showLocation();
    if (action === 'providers') showProviders();
    if (action === 'free-time') showFreeTime();
    if (action === 'access') showAccess();
    if (action === 'details') await showDetails(id);
    if (action === 'tavily-insights') {
      const target = $('#tavily-insights');
      if (!target) return;
      button.disabled = true;
      target.hidden = false;
      const cacheKey = 'tavily-insights:' + id;
      let data = await getProvider(cacheKey).catch(() => null);
      if (!data) {
        target.innerHTML = '<div class="loading">Searching live web sources via Tavily…</div>';
        try {
          data = await api('/events/' + encodeURIComponent(id) + '/insights');
          await cacheProvider(cacheKey, data).catch(() => { });
        } catch (err) {
          target.innerHTML = `<p class="insights-empty">${h(err.message)}</p>`;
          throw err;
        }
      }
      if (state.selected === id) renderInsights(target, data);
    }
    if (action === 'save') {
      if (!state.user) { showAccess(); return; }
      const saved = state.saved.some(e => e.id === id); button.disabled = true;
      if (saved) await api('/saved/' + encodeURIComponent(id), { method: 'DELETE' }); else await post('/saved', { id });
      state.saved = await api('/saved'); for (const control of document.querySelectorAll('[data-action="save"]')) { if (control.dataset.id !== id) continue; control.setAttribute('aria-pressed', String(!saved)); if (control.classList.contains('save-button')) { control.innerHTML = icon('bookmark'); control.setAttribute('aria-label', (saved ? 'Save ' : 'Unsave ') + id); } } toast(saved ? 'Removed from saved.' : 'Saved for later.');
      if ($('#modal').open && $('#modal-title').textContent !== 'A little time. A good opportunity.') await showDetails(id);
      if (['dashboard', 'explore'].includes(state.view)) { if (inlineDetails) await showDetails(state.selected); else selectEvent(state.selected); } else if (state.view !== 'ai') await loadView();
    }
    if (action === 'clear-filters') { $('#filters').reset(); $('#global-search').value = ''; state.selectedDate = null; state.location = null; state.selectedCity = 'globe'; syncLocationLabel(); await loadView(); }
    if (action === 'clear-location') { state.location = null; syncLocationLabel(); closeModal(); await loadView(); }
    if (action === 'clear-category') { const c = $('#filters [name=category]'); if (c) c.value = ''; await loadView(); }
    if (action === 'geolocate') {
      if (!navigator.geolocation) throw new Error('Geolocation is unavailable. Enter coordinates manually.');
      button.disabled = true;
      navigator.geolocation.getCurrentPosition(position => { $('#location-form').dataset.detected = 'true'; $('#location-form [name=lat]').value = position.coords.latitude; $('#location-form [name=lon]').value = position.coords.longitude; $('#location-form [name=label]').value = 'My current location'; button.disabled = false; toast('Location ready. Choose a radius and apply it.'); }, () => { button.disabled = false; $('#location-status').textContent = 'Location not enabled'; toast('Location was not available. You can enter it manually.', true); }, { enableHighAccuracy: false, timeout: 10000, maximumAge: 60000 });
    }
    if (action === 'radar-day') { state.radarDate = state.radarDate === button.dataset.date ? null : button.dataset.date; renderRadar(); }
    if (action === 'student-login') { state.user = await post('/session/demo'); setProfile(); closeModal(); await navigate('explore'); }
    if (action === 'logout') { await post('/session/logout'); state.user = null; state.saved = []; setProfile(); closeModal(); map?.destroy(); map = null; $('#view-content').innerHTML = empty('You are signed out.', 'Open the student demo or sign in as an administrator.', '<button class="button primary" data-action="student-login">Open student demo</button>'); toast('Signed out of the local workspace.'); }
    if (action === 'add-event') eventForm();
    if (action === 'edit-event') eventForm(await api('/events/' + encodeURIComponent(id)));
    if (action === 'delete-event') openModal('Delete this event?', `<p>The local event record will be removed. Saved references are retained but hidden while the record is absent.</p><div class="form-actions"><button class="button secondary danger" data-action="confirm-delete" data-id="${h(id)}">Delete event</button><button class="button ghost" data-action="close-modal">Keep event</button></div>`);
    if (action === 'confirm-delete') { await api('/admin/events', { method: 'DELETE', body: JSON.stringify({ id }) }); clearDailyCache(); closeModal(); await loadView(); toast('Event deleted.'); }
    if (action === 'refresh-sources') { button.disabled = true; await post('/events/refresh'); clearDailyCache(); await loadView(); toast('Sources refreshed.'); }
    if (action === 'report') {
      const response = await fetch('/api/admin/report'); if (!response.ok) throw new Error((await response.json()).error);
      const objectURL = URL.createObjectURL(await response.blob()); const link = document.createElement('a'); link.href = objectURL; link.download = 'hellocommunity-events-report.txt'; link.click(); setTimeout(() => URL.revokeObjectURL(objectURL), 1000); toast('Report generated and downloaded.');
    }
  } catch (error) { toast(error.message, true); } finally { if (action !== 'geolocate') button.disabled = false; }
});
document.addEventListener('submit', async event => {
  event.preventDefault(); const form = event.target, data = new FormData(form), button = form.querySelector('[type=submit]'); const generation = state.load, aiTarget = $('#ai-result'), freeTarget = $('#free-time-results'); if (button) button.disabled = true;
  try {
    if (form.id === 'filters') { state.aiMarkup = ''; $('#global-search').value = $('#filters [name=q]').value; await loadView(); }
    if (form.id === 'header-search') { state.aiMarkup = ''; clearTimeout(searchTimer); $('#search-suggestions').hidden = true; $('#global-search').setAttribute('aria-expanded', 'false'); $('#header-search').classList.remove('mobile-open'); $('#filters [name=q]').value = $('#global-search').value; await loadView(); }
    if (form.id === 'compact-ai') { const generation = state.load; const target = $('#compact-ai-result'); target.innerHTML = '<div class="loading">Comparing real records…</div>'; try { const result = await post('/recommendations' + query(), Object.fromEntries(data)); if (generation !== state.load || target !== $('#compact-ai-result')) return; state.aiMarkup = '<p class="ai-mode">' + (result.aiGenerated ? 'AI explanation · logged' : 'AI unavailable · Java fallback') + '</p><p class="compact-response">' + h(result.message) + '</p><div class="compact-ai-links">' + result.events.map(e => '<button type="button" class="text-button" data-action="select-event" data-id="' + h(e.id) + '">' + h(e.title.replace(/^\[DEMO\]\s*/, '')) + '</button>').join('') + '</div>'; target.innerHTML = state.aiMarkup; } catch (error) { if (generation === state.load && target === $('#compact-ai-result')) target.textContent = error.message; } }
    if (form.id === 'location-form') { state.aiMarkup = ''; state.location = { lat: Number(data.get('lat')), lon: Number(data.get('lon')), radius: Number(data.get('radius')), label: data.get('label') || 'Selected location', mode: form.dataset.detected === 'true' ? 'live' : 'manual' }; syncLocationLabel(); state.radius = state.location.radius; closeModal(); await loadView(); map?.flyTo(state.location.lat, state.location.lon, 12.2, 32); }
    if (form.id === 'preferences-form') { await api('/preferences', { method: 'PUT', body: JSON.stringify(Object.fromEntries(data)) }); state.user = await api('/session'); setProfile(); clearDailyCache(); await cachePrefs({ interests: data.get('interests'), zone: data.get('zone') }); toast('Preferences saved.'); }
    if (form.id === 'ai-form') {
      const generation = state.load;
      $('#ai-result').innerHTML = '<div class="loading">Preparing your shortlist…</div>';
      const result = await post('/recommendations' + query(), Object.fromEntries(data));
      if (generation !== state.load || !$('#ai-result')) return;
      $('#ai-result').innerHTML = `<div class="notice ${result.aiGenerated ? '' : 'warning'}">${result.aiGenerated ? 'AI-generated explanation · logged locally' : 'Deterministic recommendations · AI explanation unavailable'}</div><div class="ai-response">${h(result.message)}</div><div class="event-list">${result.events.map(card).join('')}</div>`;
    }
    if (form.id === 'free-time-form') {
      $('#free-time-results').innerHTML = '<div class="loading">Matching your time…</div>';
      const result = await post('/free-time' + query(), Object.fromEntries(data));
      if (generation !== state.load || freeTarget !== $('#free-time-results') || !$('#modal').open) return;
      freeTarget.innerHTML = `<div class="notice">${h(result.note)}</div><div class="event-list">${result.events.length ? result.events.map(card).join('') : empty('No confirmed matches.', 'Try a different time or loosen the category/cost/location filters. Unknown durations are excluded.')}</div>`;
    }
    if (form.id === 'admin-login-form') { state.user = await post('/session/admin', Object.fromEntries(data)); form.reset(); setProfile(); closeModal(); await navigate('admin'); toast('Administrator workspace opened.'); }
    if (form.id === 'event-form') {
      const record = Object.fromEntries(data); for (const key of ['latitude', 'longitude', 'price']) record[key] = record[key] === '' ? null : Number(record[key]);
      for (const key of ['locationVerified', 'cancelled']) record[key] = data.has(key); record.end ||= null;
      await api('/admin/events', { method: form.dataset.edit === 'true' ? 'PUT' : 'POST', body: JSON.stringify(record) }); clearDailyCache(); closeModal(); await loadView(); toast('Local event saved.');
    }
  } catch (error) { if (generation !== state.load) return; if (form.id === 'ai-form' && aiTarget !== $('#ai-result')) return; if (form.id === 'free-time-form' && (freeTarget !== $('#free-time-results') || !$('#modal').open)) return; toast(error.message, true); if (form.id === 'ai-form' && aiTarget) aiTarget.innerHTML = empty('Explanation unavailable.', error.message); if (form.id === 'free-time-form' && freeTarget) freeTarget.innerHTML = empty('Could not match this time.', error.message); }
  finally { if (button) button.disabled = false; }
});
document.addEventListener('input', event => { if (event.target.closest('#location-form') && ['lat', 'lon'].includes(event.target.name)) $('#location-form').dataset.detected = 'false'; if (event.target.id === 'city-search') { const q = event.target.value.toLowerCase(); for (const option of $('#city-picker').options) option.hidden = !!option.value && !option.textContent.toLowerCase().includes(q); } });
document.addEventListener('change', async event => {
  if (event.target.id === 'city-picker' && event.target.value) {
    const [lat, lon, label] = event.target.value.split(',');
    $('#location-form [name=lat]').value = lat;
    $('#location-form [name=lon]').value = lon;
    $('#location-form [name=label]').value = label;
    $('#location-form').dataset.detected = 'false';
  }
  if (event.target.id === 'map-style' || event.target.dataset.action === 'select-style') {
    state.mapStyle = event.target.value;
    map?.setStyle(event.target.value);
  }
  if (event.target.id === 'select-city' || event.target.dataset.action === 'select-city') {
    state.selectedCity = event.target.value;
    if (event.target.value === 'globe') {
      map?.reset();
      if (state.location) { state.location = null; syncLocationLabel(); await loadView(); }
    } else {
      const parts = event.target.value.split(',').map(Number);
      const label = event.target.selectedOptions?.[0]?.dataset.label || 'Selected city';
      if (parts.length >= 2) {
        map?.flyTo(parts[0], parts[1], parts[2] || 14.5, 36);
        if (state.location) {
          state.location = { lat: parts[0], lon: parts[1], radius: state.location.radius, label, mode: 'manual' };
          syncLocationLabel();
          await loadView();
        }
      }
    }
  }
  if (event.target.id === 'select-radius' || event.target.dataset.action === 'select-radius') {
    state.aiMarkup = '';
    if (!event.target.value) {
      state.location = null;
      syncLocationLabel();
      await loadView();
    } else {
      state.radius = Number(event.target.value);
      let base = state.location;
      if (!base) {
        const citySel = $('#select-city');
        if (citySel && citySel.value !== 'globe') {
          const p = citySel.value.split(',').map(Number);
          base = { lat: p[0], lon: p[1], label: citySel.selectedOptions?.[0]?.dataset.label || 'Selected city', mode: 'manual' };
        } else {
          base = { lat: 3.1209, lon: 101.6538, label: 'Kuala Lumpur', mode: 'manual' };
        }
      }
      state.location = { ...base, radius: state.radius };
      syncLocationLabel();
      await loadView();
    }
  }
  if (event.target.id === 'select-category' || event.target.dataset.action === 'select-category') {
    state.aiMarkup = '';
    const catInput = $('#filters [name=category]');
    if (catInput) catInput.value = event.target.value;
    await loadView();
  }
});
document.querySelectorAll('a[href="#home"]').forEach(link => link.addEventListener('click', event => { event.preventDefault(); home(); }));
window.addEventListener('pagehide', () => { globe?.dispose(); map?.destroy(); });
let searchTimer, searchSequence = 0;
hydrateIcons();
async function dashboardAction(action, button, id) {
  try {
    if (action === 'toggle-mobile-search') {
      const form = $('#header-search');
      const open = form.classList.toggle('mobile-open');
      button.setAttribute('aria-expanded', String(open));
      if (open) $('#global-search').focus();
      return true;
    }
    if (action === 'map-style') {
      const style = button.dataset.style;
      state.mapStyle = style;
      map?.setStyle(style);
      const styleSelect = $('#select-style'); if (styleSelect) styleSelect.value = style;
      return true;
    }
    if (action === 'zoom-city') {
      const lat = parseFloat(button.dataset.lat), lon = parseFloat(button.dataset.lon), zoom = parseFloat(button.dataset.zoom) || 14.5;
      map?.flyTo(lat, lon, zoom, 36);
      return true;
    }
    if (action === 'globe-zoom-in') { map?.zoomIn(); return true; }
    if (action === 'globe-zoom-out') { map?.zoomOut(); return true; }
    if (action === 'globe-reset') {
      state.selectedCity = 'globe';
      const citySelect = $('#select-city'); if (citySelect) citySelect.value = 'globe';
      map?.reset();
      return true;
    }
    if (action === 'zoom-event') {
      const ev = state.events.find(x => x.id === id);
      if (ev && ev.locationVerified && ev.latitude != null && ev.longitude != null) {
        map?.flyTo(ev.latitude, ev.longitude, 15.5, 42);
        map?.select?.(ev.id);
        const selDrawer = $('#globe-selected-drawer');
        if (selDrawer) { state.selected = ev.id; selDrawer.innerHTML = selectedCard(state, date); selDrawer.hidden = false; updateDisclosureVisibility(); }
      } else {
        toast('This event has no verified map coordinates.');
      }
      return true;
    }
    if (action === 'fill-prompt') {
      const textarea = $('#ai-form textarea[name=question]');
      if (textarea) {
        textarea.value = button.dataset.text;
        textarea.focus();
      }
      return true;
    }
    if (action === 'nearby') { if (!state.location) showLocation(); else await navigate('events'); return true; }
    if (action === 'collapse-details') { inlineDetails = false; selectEvent(state.selected); $('#selected-card [data-action=details]')?.focus({ preventScroll: true }); return true; }
    if (action === 'select-event') {
      selectEvent(id);
      $('#search-suggestions').hidden = true;
      $('#global-search')?.setAttribute('aria-expanded', 'false');
      return true;
    }
    if (action === 'close-selected') {
      inlineDetails = false; state.selected = null;
      const selHost = $('#selected-host'); if (selHost) selHost.innerHTML = '';
      const selDrawer = $('#globe-selected-drawer'); if (selDrawer) selDrawer.hidden = true;
      map?.select?.(null);
      updateDisclosureVisibility();
      return true;
    }
    if (action === 'radius') { state.aiMarkup = ''; state.radius = Number(button.dataset.radius); state.location = { ...(state.location || { lat: 3.1209, lon: 101.6538, label: 'Kuala Lumpur', mode: 'manual' }), radius: state.radius }; syncLocationLabel(); await loadView(); return true; }
    if (action === 'category') { state.aiMarkup = ''; $('#filters [name=category]').value = button.dataset.category; await loadView(); return true; }
    if (action === 'calendar-day') { state.aiMarkup = ''; state.selectedDate = state.selectedDate === button.dataset.date ? null : button.dataset.date; await loadView(); return true; }
    if (action === 'clear-date') { state.selectedDate = null; await loadView(); return true; }
    if (action === 'filters') { $('#discovery-controls').hidden = !$('#discovery-controls').hidden; return true; }
    if (action === 'notifications') { inlineDetails = false; openModal('Notifications', '<p>No background alerts are active on the client. Sync runs on your configured schedule.</p><button class="button secondary" data-action="providers">Check service status</button>'); return true; }
    if (action === 'profile') { inlineDetails = false; openModal('Your workspace', '<p>Student and administrator accounts are local demonstration roles.</p><div class="form-actions"><button class="button primary" data-action="preferences">Preferences</button><button class="button secondary" data-action="access">Account & admin access</button></div>'); return true; }
    if (action === 'preferences') { closeModal(); await navigate('preferences'); return true; }
  } catch (error) { toast(error.message, true); return true; }
  return false;
}
$('#global-search').addEventListener('input', () => { clearTimeout(searchTimer); activeSuggestion = -1; const seq = ++searchSequence; const panel = $('#search-suggestions'); panel.hidden = false; $('#global-search').setAttribute('aria-expanded', 'true'); panel.innerHTML = '<p>Searching…</p>'; searchTimer = setTimeout(async () => { try { const q = new URLSearchParams(query().slice(1)); q.set('q', $('#global-search').value); const events = await api('/events?' + q); if (seq !== searchSequence) return; panel.innerHTML = events.length ? events.slice(0, 5).map(e => '<button type="button" role="option" data-action="details" data-id="' + h(e.id) + '">' + icon('calendar') + '<span>' + h(e.title.replace(/^\[DEMO\]\s*/, '')) + '</span></button>').join('') : '<p>No matching events.</p>'; } catch { if (seq === searchSequence) panel.innerHTML = '<p>Search unavailable. Try again.</p>'; } }, 250); });
$('#global-search').addEventListener('keydown', e => {
  const panel = $('#search-suggestions');
  if (panel.hidden) return;
  const items = [...panel.querySelectorAll('button[role=option]')];
  if (!items.length) return;
  if (e.key === 'ArrowDown') { e.preventDefault(); activeSuggestion = (activeSuggestion + 1) % items.length; items.forEach((b, i) => b.classList.toggle('active', i === activeSuggestion)); }
  else if (e.key === 'ArrowUp') { e.preventDefault(); activeSuggestion = (activeSuggestion - 1 + items.length) % items.length; items.forEach((b, i) => b.classList.toggle('active', i === activeSuggestion)); }
  else if (e.key === 'Enter' && activeSuggestion >= 0 && items[activeSuggestion]) { e.preventDefault(); items[activeSuggestion].click(); }
});
document.addEventListener('keydown', e => {
  if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') { e.preventDefault(); const f = $('#header-search'); f.classList.add('mobile-open'); $('#global-search').focus(); }
  if (e.key === 'Escape') { $('#search-suggestions').hidden = true; $('#global-search')?.setAttribute('aria-expanded', 'false'); $('#header-search')?.classList.remove('mobile-open'); }
});
document.addEventListener('click', e => {
  if (!e.target.closest('#header-search') && !e.target.closest('.mobile-search-toggle')) {
    $('#search-suggestions').hidden = true;
    $('#global-search')?.setAttribute('aria-expanded', 'false');
  }
});
document.querySelector('.brand').addEventListener('click', e => { e.preventDefault(); navigate('dashboard'); });
window.app = { state, selectEvent, navigate, fetchLumaDaily };
boot();
