import { icon } from './icons.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const title = e => escape(e.title.replace(/^\[DEMO\]\s*/, ''));
const action = (name, id) => `data-action="${name}" data-id="${escape(id)}"`;

export function artwork(e, large = false) {
  const badge = e.price === 0 ? 'Free' : e.price != null ? `${e.currency} ${e.price.toFixed(0)}` : (e.source === 'DEMO_FIXTURE' ? 'Demo fixture' : e.source);
  return `<div class="category-art ${e.category === 'technology' ? 'violet' : 'cyan'} ${large ? 'large-art' : ''}" aria-label="Category artwork">${icon(e.category)}${large ? `<span>${escape(e.category)}</span><small>${escape(badge)}</small>` : ''}</div>`;
}

function venueAction(e) {
  if (e.locationVerified && e.latitude != null && e.longitude != null) {
    return `<button class="button secondary" data-action="zoom-event" data-id="${escape(e.id)}">${icon('locate')} Focus Venue</button>`;
  }
  const label = (e.venue || '').toLowerCase().includes('online') ? 'Online event' : 'No map pin';
  return `<span class="tag">${label}</span>`;
}

export function selectedCard(s, date) {
  const e = s.events.find(x => x.id === s.selected);
  if (!e) return '';
  const saved = s.saved.some(x => x.id === e.id);
  const days = Math.ceil((new Date(e.start) - new Date(s.dashboard?.now || Date.now())) / 86400000);
  return `<article class="selected-card liquid-glass" id="selected-card">
    <button class="close-selected" data-action="close-selected" aria-label="Close selected event">${icon('close')}</button>
    ${artwork(e, true)}
    <div class="selected-copy">
      <div class="selected-badges">
        <span class="category-badge">${e.source === 'DEMO_FIXTURE' ? 'Demo fixture' : escape(e.category)}</span>
        <span class="countdown">${icon('clock')}${days > 0 ? `In ${days} day${days === 1 ? '' : 's'}` : 'Today'}</span>
      </div>
      <h2>${title(e)}</h2>
      <p>${escape(e.description || 'View the original event record for details.')}</p>
      <div class="selected-meta">
        <span>${icon('calendar')}${escape(date(e.start, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }))}</span>
        <span>${icon('pin')}${escape(e.venue || 'Venue unknown')}</span>
        <span>${icon('locate')}${e.distanceKm != null ? e.distanceKm.toFixed(1) + ' km from ' + (s.location?.mode === 'live' ? 'you' : (s.location?.label || 'selected location')) : (e.locationVerified ? 'Verified coordinates · 3D pinpoint' : 'Location unverified')}</span>
      </div>
      <div class="selected-actions">
        <button class="button primary" ${action('details', e.id)}>Details ${icon('arrow')}</button>
        ${venueAction(e)}
        <button class="glass-pill bookmark-control" ${action('save', e.id)} aria-label="${saved ? 'Unsave' : 'Save'} selected event" aria-pressed="${saved}">${icon('bookmark')}</button>
      </div>
    </div>
  </article>`;
}

function row(e, date) {
  return `<button class="widget-event" ${action('select-event', e.id)}>
    ${artwork(e)}
    <span>
      <strong>${title(e)}</strong>
      <small>${escape(date(e.start, { weekday: 'short', month: 'short', day: 'numeric' }))} · ${escape(e.venue || 'Venue unknown')}</small>
    </span>
    <span class="category-badge">${e.source === 'DEMO_FIXTURE' ? 'Demo' : escape(e.category)}</span>
  </button>`;
}

export function activeChipsMarkup(s) {
  const chips = [];
  const q = document.querySelector('#filters [name=q]')?.value?.trim() || '';
  const cat = document.querySelector('#filters [name=category]')?.value || '';
  if (s.selectedDate) chips.push(`<button type="button" class="filter-chip glass-pill" data-action="clear-date" title="Clear date filter">${icon('calendar')}<span>Date: ${escape(s.selectedDate)}</span><span aria-hidden="true">×</span></button>`);
  if (s.location) chips.push(`<button type="button" class="filter-chip glass-pill" data-action="clear-location" title="Switch back to Worldwide">${icon('pin')}<span>${escape(s.location.label || 'Region')} · ${s.location.radius} km</span><span aria-hidden="true">×</span></button>`);
  if (cat) chips.push(`<button type="button" class="filter-chip glass-pill" data-action="clear-category" title="Clear category filter">${icon('grid')}<span>${escape(cat)}</span><span aria-hidden="true">×</span></button>`);
  if (q) chips.push(`<button type="button" class="filter-chip glass-pill" data-action="clear-filters" title="Clear search filter">${icon('search')}<span>“${escape(q)}”</span><span aria-hidden="true">×</span></button>`);
  return chips.join('');
}

export function dashboardDrawersMarkup(s, date) {
  return `
    <!-- Floating Selected Event Drawer -->
    <div class="globe-selected-drawer" id="globe-selected-drawer" hidden>
      ${selectedCard(s, date)}
    </div>`;
}

/** Unified 3D Earth Dashboard: Continuous zoom from global 3D Earth in space down to street and venue level. */
export function dashboard3DMarkup(s, date) {
  const verified = s.events.filter(e => e.locationVerified && e.latitude !== null && e.longitude !== null);
  const category = document.querySelector('#filters [name=category]')?.value || '';
  const currentCity = s.selectedCity || 'globe';
  const currentRadius = s.location ? String(s.location.radius || s.radius || 10) : '';
  const currentStyle = s.mapStyle || 'dark';
  const chips = activeChipsMarkup(s);

  return `<div class="dashboard-3d-container">
    <!-- Top Header: All 4 Map Widgets as Dropdown Selection Item Lists -->
    <div class="dashboard-stage-header">
      <div class="map-control-bar glass-pill" id="map-control-bar">
        <!-- Widget 1: City / 3D Earth Selection List -->
        <label class="control-select-label" title="Focus City or 3D Earth">
          <span class="select-label-icon">${icon('globe')}</span>
          <select id="select-city" class="glass-select" data-action="select-city" aria-label="Focus City or 3D Earth">
            <option value="globe" data-label="Worldwide" ${currentCity === 'globe' ? 'selected' : ''}>3D Earth (Worldwide)</option>
            <option value="3.1209,101.6538,14.5" data-label="Kuala Lumpur (UM)" ${currentCity === '3.1209,101.6538,14.5' ? 'selected' : ''}>🇲🇾 Kuala Lumpur (UM)</option>
            <option value="5.4164,100.3327,13.5" data-label="Penang" ${currentCity === '5.4164,100.3327,13.5' ? 'selected' : ''}>🇲🇾 Penang</option>
            <option value="1.3521,103.8198,13.5" data-label="Singapore" ${currentCity === '1.3521,103.8198,13.5' ? 'selected' : ''}>🇸🇬 Singapore</option>
            <option value="35.6762,139.6503,13" data-label="Tokyo" ${currentCity === '35.6762,139.6503,13' ? 'selected' : ''}>🇯🇵 Tokyo</option>
            <option value="-33.8688,151.2093,13" data-label="Sydney" ${currentCity === '-33.8688,151.2093,13' ? 'selected' : ''}>🇦🇺 Sydney</option>
            <option value="51.5074,-0.1278,13" data-label="London" ${currentCity === '51.5074,-0.1278,13' ? 'selected' : ''}>🇬🇧 London</option>
            <option value="37.7749,-122.4194,13" data-label="San Francisco" ${currentCity === '37.7749,-122.4194,13' ? 'selected' : ''}>🇺🇸 San Francisco</option>
            <option value="40.7128,-74.0060,13" data-label="New York" ${currentCity === '40.7128,-74.0060,13' ? 'selected' : ''}>🇺🇸 New York</option>
          </select>
        </label>

        <span class="control-divider"></span>

        <!-- Widget 2: Radius Selection List -->
        <label class="control-select-label" title="Search Radius">
          <span class="select-label-icon">${icon('locate')}</span>
          <select id="select-radius" class="glass-select" data-action="select-radius" aria-label="Search Radius">
            <option value="" ${currentRadius === '' ? 'selected' : ''}>Worldwide</option>
            <option value="5" ${currentRadius === '5' ? 'selected' : ''}>5 km</option>
            <option value="10" ${currentRadius === '10' ? 'selected' : ''}>10 km</option>
            <option value="25" ${currentRadius === '25' ? 'selected' : ''}>25 km</option>
            <option value="50" ${currentRadius === '50' ? 'selected' : ''}>50 km</option>
          </select>
        </label>

        <span class="control-divider"></span>

        <!-- Widget 3: Category Selection List -->
        <label class="control-select-label" title="Event Category">
          <span class="select-label-icon">${icon('grid')}</span>
          <select id="select-category" class="glass-select" data-action="select-category" aria-label="Event Category">
            <option value="" ${category === '' ? 'selected' : ''}>All Categories</option>
            <option value="technology" ${category === 'technology' ? 'selected' : ''}>Tech</option>
            <option value="education" ${category === 'education' ? 'selected' : ''}>Education</option>
            <option value="community" ${category === 'community' ? 'selected' : ''}>Community</option>
            <option value="arts" ${category === 'arts' ? 'selected' : ''}>Arts</option>
            <option value="sports" ${category === 'sports' ? 'selected' : ''}>Sports</option>
          </select>
        </label>

        <span class="control-divider"></span>

        <!-- Widget 4: Map Visual Style Selection List -->
        <label class="control-select-label" title="Map Theme & Style">
          <span class="select-label-icon">${icon('map')}</span>
          <select id="select-style" class="glass-select" data-action="select-style" aria-label="Map Visual Style">
            <option value="dark" ${currentStyle === 'dark' ? 'selected' : ''}>Dark Streets</option>
            <option value="streets" ${currentStyle === 'streets' ? 'selected' : ''}>Color Streets</option>
          </select>
        </label>
      </div>
      <div class="dashboard-active-filters" id="dashboard-active-filters" ${chips ? '' : 'hidden'}>${chips}</div>
    </div>

    <!-- Unified 3D Earth & Street Map Stage -->
    <div class="dashboard-map-stage" id="dashboard-stage">
      <div id="map"></div>

      <div class="map-disclosure" id="map-disclosure">
        <span>${s.events.filter(e => e.source === 'DEMO_FIXTURE').length} demo · ${verified.length} map pins · ${s.events.length} total</span>
        <button data-action="filters">More filters</button>
      </div>

      <!-- Zoom & Orientation Controls -->
      <div class="globe-zoom-controls">
        <button class="zoom-btn" data-action="globe-zoom-in" aria-label="Zoom in" title="Zoom in closer">+</button>
        <button class="zoom-btn" data-action="globe-zoom-out" aria-label="Zoom out" title="Zoom out">−</button>
        <button class="zoom-btn" data-action="globe-reset" aria-label="Reset globe view" title="Reset to Global 3D Earth">⟲</button>
      </div>

      <div class="globe-stage-hint">
        <span>Drag to rotate Earth · Scroll to zoom · Click pins to inspect</span>
      </div>
    </div>

    <div id="dashboard-drawers">${dashboardDrawersMarkup(s, date)}</div>
  </div>`;
}

export const dashboardExploreMarkup = dashboard3DMarkup;
export const dashboardMarkup = dashboard3DMarkup;
