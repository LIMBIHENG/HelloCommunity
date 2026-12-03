import * as THREE from './vendor/three.module.js';

/** Natural Earth geography on an interactive WebGL sphere with country/city zoom and pinpoint icons. */
export async function createGlobe(canvas) {
  let renderer;
  try {
    renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: 'high-performance' });
  } catch {
    return null;
  }

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1, 0.1, 100);
  let targetZ = 3.6;
  camera.position.z = targetZ;

  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.setClearColor(0, 0);

  const world = new THREE.Group();
  scene.add(world);

  const point = (lon, lat, r = 1.01) => {
    const a = (lat * Math.PI) / 180;
    const b = (lon * Math.PI) / 180;
    return new THREE.Vector3(r * Math.cos(a) * Math.sin(b), r * Math.sin(a), r * Math.cos(a) * Math.cos(b));
  };

  let land;
  try {
    land = await fetch('/assets/land.json').then(r => {
      if (!r.ok) throw new Error('Geography unavailable');
      return r.json();
    });
  } catch {
    renderer.dispose();
    return null;
  }

  // Draw natural earth texture from vector land geometry
  const textureCanvas = document.createElement('canvas');
  textureCanvas.width = 2048;
  textureCanvas.height = 1024;
  const ctx = textureCanvas.getContext('2d');
  ctx.fillStyle = '#051626';
  ctx.fillRect(0, 0, 2048, 1024);
  ctx.fillStyle = '#16627c';
  ctx.strokeStyle = '#3ed1e0';
  ctx.lineWidth = 1.0;

  for (const f of land.features) {
    const polygons = f.geometry.type === 'Polygon' ? [f.geometry.coordinates] : f.geometry.coordinates;
    for (const polygon of polygons) {
      ctx.beginPath();
      for (const ring of polygon) {
        ring.forEach(([lon, lat], i) => {
          const x = ((lon + 180) / 360) * 2048;
          const y = ((90 - lat) / 180) * 1024;
          i ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
        });
        ctx.closePath();
      }
      ctx.fill('evenodd');
      ctx.stroke();
    }
  }

  const texture = new THREE.CanvasTexture(textureCanvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  texture.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());

  const sphere = new THREE.Mesh(
    new THREE.SphereGeometry(1, 64, 64),
    new THREE.MeshPhongMaterial({
      map: texture,
      color: 0xa4eff8,
      specular: 0x224963,
      shininess: 32,
      emissive: 0x052332,
      emissiveIntensity: 0.6
    })
  );
  sphere.rotation.y = -Math.PI / 2;
  world.add(sphere);

  // Lighting
  scene.add(new THREE.AmbientLight(0x8faee0, 2.0));
  const cyanLight = new THREE.DirectionalLight(0x3cffff, 2.4);
  cyanLight.position.set(-3, 3, 3);
  scene.add(cyanLight);
  const purpleLight = new THREE.DirectionalLight(0x9d44ff, 3.6);
  purpleLight.position.set(3, -1, 1);
  scene.add(purpleLight);

  // Subtle graticule lines (lat/lon grid)
  const gridMat = new THREE.LineBasicMaterial({ color: 0x4dc5df, transparent: true, opacity: 0.16 });
  for (let lat = -60; lat <= 60; lat += 30) {
    const pts = [];
    for (let lon = -180; lon <= 180; lon += 3) pts.push(point(lon, lat, 1.003));
    world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
  }
  for (let lon = -180; lon < 180; lon += 30) {
    const pts = [];
    for (let lat = -90; lat <= 90; lat += 3) pts.push(point(lon, lat, 1.003));
    world.add(new THREE.Line(new THREE.BufferGeometry().setFromPoints(pts), gridMat));
  }

  // Atmospheric glow shader
  const glow = new THREE.ShaderMaterial({
    uniforms: { strength: { value: 0.8 } },
    vertexShader: `
      varying vec3 n; varying vec3 p;
      void main() {
        n = normalize(normalMatrix * normal);
        vec4 v = modelViewMatrix * vec4(position, 1.0);
        p = v.xyz;
        gl_Position = projectionMatrix * v;
      }
    `,
    fragmentShader: `
      uniform float strength;
      varying vec3 n; varying vec3 p;
      void main() {
        float rim = pow(1.0 - abs(dot(normalize(n), normalize(-p))), 3.0);
        vec3 color = mix(vec3(0.1, 0.9, 1.0), vec3(0.65, 0.2, 1.0), smoothstep(-0.5, 0.8, p.x));
        gl_FragColor = vec4(color, rim * strength);
      }
    `,
    transparent: true,
    side: THREE.FrontSide,
    depthWrite: false,
    blending: THREE.AdditiveBlending
  });
  scene.add(new THREE.Mesh(new THREE.SphereGeometry(1.035, 48, 32), glow));

  // Focus beacon dot
  const focusDot = new THREE.Mesh(new THREE.SphereGeometry(0.024, 12, 12), new THREE.MeshBasicMaterial({ color: 0x88ffff }));
  world.add(focusDot);
  focusDot.visible = false;

  // ---- 3D Event Pinpoint Layer ----
  const pins = new Map(); // id -> THREE.Group
  const pinGroup = new THREE.Group();
  world.add(pinGroup);

  const clickableObjects = [];

  function placePinpoint(id, lat, lon, color, title, category) {
    if (pins.has(id)) return;
    const pin = new THREE.Group();
    pin.name = id;

    // 1. Surface glowing ring
    const ringGeo = new THREE.RingGeometry(0.016, 0.028, 18);
    const ringMat = new THREE.MeshBasicMaterial({ color: 0xff2d55, transparent: true, opacity: 0.88, side: THREE.DoubleSide });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(point(lon, lat, 1.013));
    ring.lookAt(point(lon, lat, 2.0));
    pin.add(ring);

    // 2. Slender stem
    const stemBase = point(lon, lat, 1.013);
    const stemTop = point(lon, lat, 1.06);
    const stemGeo = new THREE.CylinderGeometry(0.0035, 0.0035, 0.048, 8);
    const stemMat = new THREE.MeshBasicMaterial({ color: 0xffdbe2 });
    const stem = new THREE.Mesh(stemGeo, stemMat);
    stem.position.copy(point(lon, lat, 1.036));
    stem.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), stemTop.clone().sub(stemBase).normalize());
    pin.add(stem);

    // 3. Pinpoint sphere head - 3D glossy red (matching user's red pin design)
    const headGeo = new THREE.SphereGeometry(0.028, 16, 16);
    const headMat = new THREE.MeshPhongMaterial({
      color: 0xe60026,
      emissive: 0x4a000e,
      specular: 0xffffff,
      shininess: 90
    });
    const head = new THREE.Mesh(headGeo, headMat);
    head.position.copy(stemTop);
    head.name = id;
    pin.add(head);

    // 4. Outer pulsing beacon sphere
    const pulseGeo = new THREE.SphereGeometry(0.042, 12, 12);
    const pulseMat = new THREE.MeshBasicMaterial({ color: 0xff3355, transparent: true, opacity: 0.42, wireframe: true });
    const pulse = new THREE.Mesh(pulseGeo, pulseMat);
    pulse.position.copy(stemTop);
    pulse.name = id;
    pin.add(pulse);

    pin.userData = { id, lat, lon, color: '#ff2d55', title, category, head, pulse, ring };
    pinGroup.add(pin);
    pins.set(id, pin);
    clickableObjects.push(head, pulse);
  }

  function clearPins() {
    pins.forEach(pin => pinGroup.remove(pin));
    pins.clear();
    clickableObjects.length = 0;
  }

  function setPins(eventList) {
    clearPins();
    for (const e of eventList || []) {
      const lat = e.lat ?? e.latitude;
      const lon = e.lon ?? e.longitude;
      if (e.locationVerified !== false && lat != null && lon != null) {
        placePinpoint(e.id, lat, lon, '#ff2d55', e.title, e.category);
      }
    }
    schedule();
  }

  // Animation & Interaction state
  let active = true, visible = true, disposed = false;
  let dragging = false, hover = false;
  let lastX = 0, lastY = 0, moved = 0;
  let tx = 0.05, ty = -1.77; // default focus facing Malaysia / Asia
  let lastTime = 0, frame = 0, holdUntil = 0;

  world.rotation.set(tx, ty, 0);
  const motion = matchMedia('(prefers-reduced-motion: reduce)');

  const resize = () => {
    const r = canvas.getBoundingClientRect();
    if (!r.width || !r.height) return;
    renderer.setSize(r.width, r.height, false);
    camera.aspect = r.width / r.height;
    camera.updateProjectionMatrix();
    schedule();
  };

  function schedule() {
    if (!frame && !disposed && active && visible && !document.hidden) {
      frame = requestAnimationFrame(render);
    }
  }

  function render(time) {
    frame = 0;
    if (disposed || !active || !visible || document.hidden) return;

    const dt = Math.min((time - lastTime) / 1000, 0.04);
    lastTime = time;

    // Slow ambient rotation when not dragging or hovering
    if (!dragging && !hover && !motion.matches && time > holdUntil) {
      ty += dt * 0.015;
    }

    // Smooth rotation easing
    const ease = motion.matches ? 1 : 0.12;
    world.rotation.x += (tx - world.rotation.x) * ease;
    world.rotation.y += (ty - world.rotation.y) * ease;

    // Smooth camera zoom easing
    camera.position.z += (targetZ - camera.position.z) * 0.12;

    // Pulse animation for pinpoints
    const pulseFactor = 1.0 + Math.sin(time * 0.0035) * 0.22;
    pins.forEach(pin => {
      if (pin.userData?.pulse) pin.userData.pulse.scale.setScalar(pulseFactor);
      if (pin.userData?.ring) pin.userData.ring.scale.setScalar(1.0 + Math.sin(time * 0.0035) * 0.14);
    });

    glow.uniforms.strength.value = hover ? 0.95 : 0.78;
    renderer.render(scene, camera);

    const rotating = Math.abs(tx - world.rotation.x) > 0.0008 || Math.abs(ty - world.rotation.y) > 0.0008;
    const zooming = Math.abs(targetZ - camera.position.z) > 0.002;
    if (!motion.matches || rotating || zooming || dragging || hover) {
      schedule();
    }
  }

  const resizeObserver = new ResizeObserver(resize);
  resizeObserver.observe(canvas);

  const intersection = new IntersectionObserver(entries => {
    visible = entries[0].isIntersecting;
    schedule();
  });
  intersection.observe(canvas);

  // ---- Pointer drag, zoom, and click handling ----
  const down = e => {
    dragging = true;
    moved = 0;
    lastX = e.clientX;
    lastY = e.clientY;
    canvas.setPointerCapture(e.pointerId);
  };

  const move = e => {
    if (dragging) {
      const dx = e.clientX - lastX;
      const dy = e.clientY - lastY;
      moved += Math.abs(dx) + Math.abs(dy);
      ty += dx * (0.0055 * (camera.position.z / 3.6));
      tx = Math.max(-1.45, Math.min(1.45, tx + dy * (0.0045 * (camera.position.z / 3.6))));
      lastX = e.clientX;
      lastY = e.clientY;
      holdUntil = performance.now() + 8000;
      schedule();
    } else {
      // Hover detection
      checkPinHover(e.clientX, e.clientY);
    }
  };

  const up = e => {
    if (!dragging) return;
    dragging = false;
    if (moved < 6 && e.type === 'pointerup') {
      const hit = raycastPin(e.clientX, e.clientY);
      if (hit) {
        canvas.dispatchEvent(new CustomEvent('globe-pin-click', { detail: { id: hit } }));
      } else {
        canvas.dispatchEvent(new CustomEvent('globe-stage-click'));
      }
    }
    schedule();
  };

  // Smooth mouse wheel zoom
  const wheel = e => {
    e.preventDefault();
    const delta = Math.sign(e.deltaY) * 0.28;
    targetZ = Math.max(1.45, Math.min(5.2, targetZ + delta));
    holdUntil = performance.now() + 8000;
    schedule();
  };

  // Keyboard controls
  const key = e => {
    const commands = {
      ArrowLeft: () => (ty -= 0.2),
      ArrowRight: () => (ty += 0.2),
      ArrowUp: () => (tx = Math.min(1.45, tx + 0.15)),
      ArrowDown: () => (tx = Math.max(-1.45, tx - 0.15)),
      '+': () => (targetZ = Math.max(1.45, targetZ - 0.3)),
      '=': () => (targetZ = Math.max(1.45, targetZ - 0.3)),
      '-': () => (targetZ = Math.min(5.2, targetZ + 0.3)),
      '0': () => { targetZ = 3.6; tx = 0.05; ty = -1.77; }
    };
    if (commands[e.key]) {
      e.preventDefault();
      commands[e.key]();
      holdUntil = performance.now() + 8000;
      schedule();
    }
  };

  const enter = () => { hover = true; schedule(); };
  const leave = () => {
    hover = false;
    canvas.dispatchEvent(new CustomEvent('globe-pin-leave'));
    schedule();
  };

  canvas.addEventListener('pointerdown', down);
  canvas.addEventListener('pointermove', move);
  canvas.addEventListener('pointerup', up);
  canvas.addEventListener('pointercancel', up);
  canvas.addEventListener('wheel', wheel, { passive: false });
  canvas.addEventListener('keydown', key);
  canvas.addEventListener('pointerenter', enter);
  canvas.addEventListener('pointerleave', leave);
  document.addEventListener('visibilitychange', schedule);
  motion.addEventListener('change', schedule);
  resize();

  // ---- Raycasting & Tooltip Calculation ----
  const raycaster = new THREE.Raycaster();
  const mouse = new THREE.Vector2();

  function raycastPin(clientX, clientY) {
    const r = canvas.getBoundingClientRect();
    mouse.set(((clientX - r.left) / r.width) * 2 - 1, -((clientY - r.top) / r.height) * 2 + 1);
    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(clickableObjects, true);
    if (hits.length > 0) return hits[0].object.name;
    return null;
  }

  let hoveredPinId = null;
  function checkPinHover(clientX, clientY) {
    const hitId = raycastPin(clientX, clientY);
    if (hitId) {
      canvas.style.cursor = 'pointer';
      if (hoveredPinId !== hitId) {
        hoveredPinId = hitId;
        const pinGroupObj = pins.get(hitId);
        if (pinGroupObj) {
          const worldPos = new THREE.Vector3();
          pinGroupObj.userData.head.getWorldPosition(worldPos);
          const screenPos = worldPos.clone().project(camera);
          const r = canvas.getBoundingClientRect();
          const x = (screenPos.x * 0.5 + 0.5) * r.width;
          const y = (-(screenPos.y * 0.5) + 0.5) * r.height;
          // Check if front-facing (facing camera)
          const isFront = screenPos.z < 1.0;
          canvas.dispatchEvent(
            new CustomEvent('globe-pin-hover', {
              detail: {
                id: hitId,
                title: pinGroupObj.userData.title,
                category: pinGroupObj.userData.category,
                color: pinGroupObj.userData.color,
                x,
                y,
                visible: isFront
              }
            })
          );
        }
      }
    } else {
      canvas.style.cursor = 'grab';
      if (hoveredPinId !== null) {
        hoveredPinId = null;
        canvas.dispatchEvent(new CustomEvent('globe-pin-leave'));
      }
    }
  }

  // Public API
  const globeApi = {
    setActive(value) {
      active = value;
      schedule();
    },
    // Smoothly rotates and zooms directly to any country or city coordinates
    zoomTo(lat, lon, zoomLevel = 1.7) {
      tx = (lat * Math.PI) / 180;
      const desired = (-lon * Math.PI) / 180;
      ty += Math.atan2(Math.sin(desired - ty), Math.cos(desired - ty));
      targetZ = Math.max(1.45, Math.min(5.2, zoomLevel));
      focusDot.position.copy(point(lon, lat, 1.025));
      focusDot.visible = true;
      holdUntil = performance.now() + 15000;
      schedule();
    },
    focus(lat, lon) {
      this.zoomTo(lat, lon, 2.4);
    },
    zoomIn(step = 0.45) {
      targetZ = Math.max(1.45, targetZ - step);
      holdUntil = performance.now() + 8000;
      schedule();
    },
    zoomOut(step = 0.45) {
      targetZ = Math.min(5.2, targetZ + step);
      holdUntil = performance.now() + 8000;
      schedule();
    },
    reset() {
      this.zoomTo(3.139, 101.6869, 3.6);
    },
    setPins,
    clearPins,
    dispose() {
      disposed = true;
      cancelAnimationFrame(frame);
      resizeObserver.disconnect();
      intersection.disconnect();
      for (const [name, fn] of [
        ['pointerdown', down],
        ['pointermove', move],
        ['pointerup', up],
        ['pointercancel', up],
        ['wheel', wheel],
        ['keydown', key],
        ['pointerenter', enter],
        ['pointerleave', leave]
      ]) {
        canvas.removeEventListener(name, fn);
      }
      document.removeEventListener('visibilitychange', schedule);
      motion.removeEventListener('change', schedule);
      scene.traverse(o => {
        o.geometry?.dispose();
        o.material?.dispose();
      });
      texture.dispose();
      renderer.dispose();
    }
  };

  return globeApi;
}
