let mapboxReady;

export const CARTO_DARK = {
  version: 8,
  glyphs: 'https://fonts.openmaptiles.org/{fontstack}/{range}.pbf',
  sources: {
    'carto-dark': {
      type: 'raster',
      tiles: [
        'https://a.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://b.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png',
        'https://c.basemaps.cartocdn.com/dark_all/{z}/{x}/{y}@2x.png'
      ],
      tileSize: 256,
      attribution: '© CARTO © OpenStreetMap'
    }
  },
  layers: [
    { id: 'background', type: 'background', paint: { 'background-color': '#07111f' } },
    { id: 'carto-dark-layer', type: 'raster', source: 'carto-dark', minzoom: 0, maxzoom: 20 }
  ]
};

const PIN_PALETTE = {
  technology: ['#c79dff', '#8e4dff', '#421799', '#d6b4ff'],
  education: ['#69ffff', '#13d5dd', '#085b63', '#a6fbff'],
  community: ['#ffd782', '#f2a93b', '#7a4906', '#ffe9b8'],
  arts: ['#ff7498', '#e6003e', '#6f001d', '#ffb3c7'],
  sports: ['#6effb3', '#14c974', '#085c35', '#b5ffd9'],
  other: ['#ff4d6d', '#eb0029', '#7a0010', '#ff8099']
};

/** Render a glossy 3D teardrop pinpoint marker parameterized by category palette. */
function create3DPinCanvas([top, mid, dark, glow], selected = false) {
  const c = document.createElement('canvas');
  c.width = 72;
  c.height = 96;
  const ctx = c.getContext('2d');

  ctx.save();
  ctx.fillStyle = 'rgba(0,0,0,0.45)';
  ctx.filter = 'blur(2.5px)';
  ctx.beginPath();
  ctx.ellipse(36, 88, 14, 5, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  if (selected) {
    ctx.save();
    ctx.shadowColor = mid;
    ctx.shadowBlur = 18;
    ctx.strokeStyle = glow;
    ctx.lineWidth = 3.5;
    ctx.beginPath();
    ctx.arc(36, 34, 26, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  const grad = ctx.createLinearGradient(20, 10, 52, 85);
  grad.addColorStop(0, top);
  grad.addColorStop(0.28, mid);
  grad.addColorStop(0.75, dark);
  grad.addColorStop(1, '#12050d');
  ctx.fillStyle = grad;

  ctx.beginPath();
  ctx.moveTo(36, 86);
  ctx.bezierCurveTo(28, 68, 12, 54, 12, 34);
  ctx.arc(36, 34, 24, Math.PI, 0);
  ctx.bezierCurveTo(60, 54, 44, 68, 36, 86);
  ctx.closePath();
  ctx.fill();

  ctx.lineWidth = 1.6;
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.52)';
  ctx.stroke();

  ctx.save();
  ctx.globalCompositeOperation = 'destination-out';
  ctx.beginPath();
  ctx.arc(36, 34, 11, 0, Math.PI * 2);
  ctx.fill();
  ctx.restore();

  ctx.beginPath();
  ctx.arc(36, 34, 11, 0, Math.PI * 2);
  ctx.strokeStyle = 'rgba(10, 18, 28, 0.72)';
  ctx.lineWidth = 2.2;
  ctx.stroke();

  ctx.save();
  ctx.beginPath();
  ctx.arc(36, 34, 20.5, Math.PI * 0.88, Math.PI * 1.52);
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.88)';
  ctx.lineWidth = 2.8;
  ctx.lineCap = 'round';
  ctx.stroke();
  ctx.restore();

  return c;
}

function loadMapbox() {
  if (window.mapboxgl) return Promise.resolve(window.mapboxgl);
  if (!mapboxReady) mapboxReady = new Promise((resolve, reject) => {
    const css = document.createElement('link'); css.rel = 'stylesheet'; css.href = 'https://api.mapbox.com/mapbox-gl-js/v3.35.0/mapbox-gl.css'; document.head.append(css);
    const script = document.createElement('script'); script.src = 'https://api.mapbox.com/mapbox-gl-js/v3.35.0/mapbox-gl.js'; script.onload = () => resolve(window.mapboxgl); script.onerror = () => reject(new Error('Map library unavailable')); document.head.append(script);
  });
  return mapboxReady;
}

function radiusPolygon(lat, lon, km) {
  const coordinates = [], angular = km / 6371.0088, latitude = lat * Math.PI / 180, longitude = lon * Math.PI / 180;
  for (let i = 0; i <= 80; i++) {
    const bearing = i / 80 * Math.PI * 2;
    const phi = Math.asin(Math.sin(latitude) * Math.cos(angular) + Math.cos(latitude) * Math.sin(angular) * Math.cos(bearing));
    const lambda = longitude + Math.atan2(Math.sin(bearing) * Math.sin(angular) * Math.cos(latitude), Math.cos(angular) - Math.sin(latitude) * Math.sin(phi));
    coordinates.push([lambda * 180 / Math.PI, phi * 180 / Math.PI]);
  }
  return { type: 'Feature', properties: {}, geometry: { type: 'Polygon', coordinates: [coordinates] } };
}

export class MapView {
  constructor(container, token, events, location, onDetails, initialZoom = null, initialStyle = 'dark') {
    Object.assign(this, { container, token, events, location, onDetails, initialZoom });
    this.currentStyle = initialStyle || 'dark';
    this.closed = false; this.map = null; this.markers = []; this.usingFallbackStyle = false; this.handlersAdded = false;
  }
  resolveStyle(style) {
    if (style === 'streets') return (this.token && !this.usingFallbackStyle) ? 'mapbox://styles/mapbox/streets-v12' : CARTO_DARK;
    return (this.token && !this.usingFallbackStyle) ? 'mapbox://styles/mapbox/dark-v11' : CARTO_DARK;
  }
  fallback(title, message) {
    if (this.closed) return;
    this.container.replaceChildren();
    const box = document.createElement('div'); box.className = 'map-empty';
    const iconEl = document.createElement('span'); iconEl.textContent = '⌖'; iconEl.ariaHidden = 'true';
    const heading = document.createElement('strong'); heading.textContent = title;
    const text = document.createElement('p'); text.textContent = message;
    box.append(iconEl, heading, text); this.container.append(box);
  }
  geoJson() {
    const features = (this.events || [])
      .filter(e => e.locationVerified && e.latitude !== null && e.longitude !== null)
      .map(e => {
        const cat = (e.category || 'other').toLowerCase();
        return {
          type: 'Feature',
          properties: { id: e.id, title: e.title, category: e.category || 'other', catKey: PIN_PALETTE[cat] ? cat : 'other' },
          geometry: { type: 'Point', coordinates: [e.longitude, e.latitude] }
        };
      });
    return { type: 'FeatureCollection', features };
  }
  async start() {
    try {
      const gl = await loadMapbox(); if (this.closed) return;
      if (!gl.supported()) {
        this.fallback('WebGL unavailable', 'Your browser does not support WebGL mapping.');
        return;
      }
      this.container.replaceChildren();
      if (this.token) gl.accessToken = this.token;
      const center = this.location ? [this.location.lon, this.location.lat] : [101.6538, 3.1209];
      const defaultZoom = this.initialZoom != null ? this.initialZoom : (this.location ? 12.2 : 2.2);
      const defaultPitch = defaultZoom > 10 ? 35 : 0;
      const initialStyle = this.resolveStyle(this.currentStyle);

      this.map = new gl.Map({
        container: this.container,
        style: initialStyle,
        projection: 'globe',
        center,
        zoom: defaultZoom,
        pitch: defaultPitch,
        bearing: 0,
        attributionControl: true
      });

      this.map.on('load', () => { this.loaded = true; this.layers(true); });
      this.map.on('style.load', () => {
        try {
          if (this.currentStyle === 'dark') {
            this.map.setFog({
              color: 'rgb(7, 17, 31)',
              'high-color': 'rgb(18, 38, 55)',
              'horizon-blend': 0.15,
              'space-color': 'rgb(7, 17, 31)',
              'star-intensity': 0.65
            });
          } else {
            this.map.setFog({
              color: 'rgb(212, 228, 244)',
              'high-color': 'rgb(110, 158, 210)',
              'horizon-blend': 0.08,
              'space-color': 'rgb(14, 30, 50)',
              'star-intensity': 0.25
            });
          }
        } catch (e) { }
        this.layers(true);
      });

      this.map.on('error', event => {
        const status = event.error?.status;
        if ((status === 429 || status === 401 || status === 403) && !this.usingFallbackStyle) {
          this.usingFallbackStyle = true;
          this.handlersAdded = false;
          this.map?.setStyle(this.resolveStyle(this.currentStyle), { diff: false });
        }
      });
    } catch (err) {
      this.fallback('Map unavailable on this device.', 'Connection or WebGL support is unavailable. All event details remain in the list.');
    }
  }
  syncRadiusLayer() {
    const map = this.map;
    if (!map || this.closed || !map.isStyleLoaded()) return;
    this.markers.forEach(marker => marker.remove());
    this.markers = [];
    if (this.location) {
      const poly = radiusPolygon(this.location.lat, this.location.lon, this.location.radius);
      if (map.getSource('radius')) {
        map.getSource('radius').setData(poly);
      } else {
        map.addSource('radius', { type: 'geojson', data: poly });
        map.addLayer({ id: 'radius-fill', type: 'fill', source: 'radius', paint: { 'fill-color': '#45f0f0', 'fill-opacity': 0.08 } });
        map.addLayer({ id: 'radius-line', type: 'line', source: 'radius', paint: { 'line-color': '#45f0f0', 'line-width': 1.5, 'line-opacity': 0.72 } });
      }
      const uEl = document.createElement('div');
      uEl.className = 'user-location-dot';
      uEl.innerHTML = '<span class="user-dot-pulse"></span><span class="user-dot-core"></span>';
      uEl.title = this.location.label || 'Search center';
      this.markers = [new window.mapboxgl.Marker({ element: uEl }).setLngLat([this.location.lon, this.location.lat]).addTo(map)];
    } else {
      if (map.getLayer('radius-fill')) map.removeLayer('radius-fill');
      if (map.getLayer('radius-line')) map.removeLayer('radius-line');
      if (map.getSource('radius')) map.removeSource('radius');
    }
  }
  updateEvents(events, location) {
    this.events = events;
    this.location = location;
    const map = this.map;
    if (!map || this.closed || !map.isStyleLoaded()) return;
    const src = map.getSource('events');
    if (src) src.setData(this.geoJson());
    else this.layers();
    this.syncRadiusLayer();
    this.select(this.selected);
  }
  layers(fromStyleLoad = false) {
    const map = this.map; if (!map || this.closed || (!fromStyleLoad && !map.isStyleLoaded()) || map.getSource('events')) return;
    map.addSource('events', { type: 'geojson', data: this.geoJson(), cluster: true, clusterMaxZoom: 10, clusterRadius: 42 });

    for (const [cat, palette] of Object.entries(PIN_PALETTE)) {
      for (const [suffix, selected] of [['', false], ['-selected', true]]) {
        const name = `pin-${cat}${suffix}`;
        if (!map.hasImage(name)) {
          const c = create3DPinCanvas(palette, selected);
          map.addImage(name, c.getContext('2d').getImageData(0, 0, c.width, c.height), { pixelRatio: 2 });
        }
      }
    }

    map.addLayer({
      id: 'event-clusters',
      type: 'circle',
      source: 'events',
      filter: ['has', 'point_count'],
      paint: {
        'circle-color': ['step', ['get', 'point_count'], '#23e5eb', 10, '#b786ff', 25, '#ff4d6d'],
        'circle-radius': ['step', ['get', 'point_count'], 18, 10, 23, 25, 28],
        'circle-opacity': 0.88,
        'circle-stroke-width': 2,
        'circle-stroke-color': '#f6faff'
      }
    });
    map.addLayer({
      id: 'event-cluster-count',
      type: 'symbol',
      source: 'events',
      filter: ['has', 'point_count'],
      layout: { 'text-field': ['get', 'point_count_abbreviated'], 'text-size': 12 },
      paint: { 'text-color': '#041720' }
    });
    map.addLayer({
      id: 'event-points',
      type: 'symbol',
      source: 'events',
      filter: ['!', ['has', 'point_count']],
      layout: {
        'icon-image': ['concat', 'pin-', ['get', 'catKey']],
        'icon-anchor': 'bottom',
        'icon-allow-overlap': true,
        'icon-size': ['interpolate', ['linear'], ['zoom'], 1, 0.72, 5, 0.84, 12, 1.0, 16, 1.25]
      }
    });
    map.addLayer({
      id: 'event-selected-label',
      type: 'symbol',
      source: 'events',
      filter: ['==', ['get', 'id'], ''],
      layout: { 'text-field': ['get', 'title'], 'text-anchor': 'bottom', 'text-offset': [0, -3.8], 'text-size': 13, 'text-max-width': 18, 'text-allow-overlap': true },
      paint: { 'text-color': '#ffffff', 'text-halo-color': '#0b192b', 'text-halo-width': 3.5 }
    });
    this.select(this.selected);
    this.syncRadiusLayer();

    if (!this.handlersAdded) {
      this.handlersAdded = true;
      map.on('click', 'event-clusters', event => {
        const feature = map.queryRenderedFeatures(event.point, { layers: ['event-clusters'] })[0];
        if (!feature) return;
        const clusterId = feature.properties.cluster_id;
        map.getSource('events').getClusterExpansionZoom(clusterId, (err, zoom) => {
          if (!err) map.easeTo({ center: feature.geometry.coordinates, zoom: Math.max(zoom, map.getZoom() + 1.5), duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 500 });
        });
      });
      map.on('click', 'event-points', event => {
        const feature = event.features[0];
        this.select(feature.properties.id);
        this.onDetails(feature.properties.id);
        map.easeTo({ center: feature.geometry.coordinates, zoom: Math.max(map.getZoom(), 14.5), pitch: 38, duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 600 });
      });
      map.on('mouseenter', 'event-points', event => { const f = event.features?.[0]; if (!f) return; this.hoverPopup?.remove(); this.hoverPopup = new window.mapboxgl.Popup({ closeButton: false, closeOnClick: false, offset: 35 }).setLngLat(f.geometry.coordinates).setText(f.properties.title).addTo(map); });
      map.on('mouseleave', 'event-points', () => { this.hoverPopup?.remove(); this.hoverPopup = null; });
      for (const layer of ['event-points', 'event-clusters']) {
        map.on('mouseenter', layer, () => map.getCanvas().style.cursor = 'pointer');
        map.on('mouseleave', layer, () => map.getCanvas().style.cursor = '');
      }
    }
  }
  select(id) {
    this.selected = id; const map = this.map; if (!map?.getLayer('event-points')) return;
    map.setLayoutProperty('event-points', 'icon-image', ['case', ['==', ['get', 'id'], id || ''], ['concat', 'pin-', ['get', 'catKey'], '-selected'], ['concat', 'pin-', ['get', 'catKey']]]);
    map.setFilter('event-selected-label', ['all', ['!', ['has', 'point_count']], ['==', ['get', 'id'], id || '']]);
  }
  setStyle(style) {
    this.currentStyle = style || 'dark';
    this.handlersAdded = false;
    this.map?.setStyle(this.resolveStyle(this.currentStyle), { diff: false });
  }
  zoomIn() { this.map?.zoomIn(); }
  zoomOut() { this.map?.zoomOut(); }
  reset() {
    this.map?.flyTo({
      center: [101.6538, 3.1209],
      zoom: 2.2,
      pitch: 0,
      bearing: 0,
      essential: true,
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1400
    });
  }
  flyTo(lat, lon, zoom = 14.5, pitch = 38) {
    this.map?.flyTo({
      center: [lon, lat],
      zoom,
      pitch,
      essential: true,
      duration: matchMedia('(prefers-reduced-motion: reduce)').matches ? 0 : 1600
    });
  }
  resize() { this.map?.resize(); }
  destroy() { this.closed = true; this.hoverPopup?.remove(); this.markers.forEach(marker => marker.remove()); this.map?.remove(); this.map = null; }
}
