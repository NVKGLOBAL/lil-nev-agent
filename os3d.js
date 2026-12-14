/* NVK OS View — real 3D layer (2026-12-13).
   NvK: "OS View supposed to be 3D." So the spatial desktop is now a
   three.js scene: NVK orb (letters NVK only), Flower of Life + Buga
   sphere geometry in 3D (circles/ellipses only — no star polygons, no
   triangle-infinity mark, ever), and a thread-map node web built from
   Lil Nev's REAL sections + capability registry (bright = live/works,
   dim = gated/not connected, read from the DOM registry, not invented).
   The permanent Order/Chaos slider drives it dramatically: Order =
   crystalline lattice, aligned rings, green; Chaos = turbulent,
   dispersed, red, faster. Drag to rotate (touch + mouse), tap a node
   or its label to open that real section window.
   three.js is vendored locally (vendor/three.module.min.js, MIT,
   tree-shaken subset of npm three@0.187.0 — no CDN hotlink) and lazy
   loaded only when OS View is shown. WebGL/import failure falls back
   to the 2D OS desktop untouched. Phone perf: pixelRatio capped,
   fewer particles, render paused when hidden/offscreen/classic. */

/* ================= pure helpers (node-testable) ================= */
/* Deterministic point on a unit sphere (Fibonacci lattice) — the
   crystalline Order positions. No randomness: Order must look exact. */
export function fibSphere(i, n) {
  const ga = Math.PI * (3 - Math.sqrt(5));
  const y = n <= 1 ? 0 : 1 - (i / (n - 1)) * 2;
  const r = Math.sqrt(Math.max(0, 1 - y * y));
  const t = ga * i;
  return [Math.cos(t) * r, y, Math.sin(t) * r];
}
/* Capability registry name -> parent section window id. */
export function capParent(name) {
  const p = String(name || "").split(/[.\s/]/)[0].toLowerCase();
  const map = {
    chat: "chat", voice: "chat", image: "chat", persona: "memory",
    dream: "dream", weaver: "weaver", brain: "brain", panels: "panels",
    checkout: "checkout", publish: "agent", computer: "agent",
    video: "tools", web: "tools", calc: "tools", memory: "memory",
    accounts: "accounts", slider: "settings", os: "settings",
    credits: "crypto", crypto: "crypto", wallet: "crypto",
    treasury: "crypto", token: "crypto",
  };
  return map[p] || "tools";
}
/* Order green -> balance cyan -> Chaos red, as [r,g,b] 0..1. */
export function chaosRGB(k) {
  const stops = [[0, 1, 0.53], [0.22, 0.83, 1], [1, 0.28, 0.25]];
  const t = Math.max(0, Math.min(1, k)) * 2;
  const i = Math.min(1, Math.floor(t)), f = t - i;
  return stops[i].map((v, j) => v + (stops[i + 1][j] - v) * f);
}
/* Turbulent offset for a node: zero at Order, wild at Chaos. */
export function turbulence(seed, time, k) {
  const a = k * 1.15;
  return [
    Math.sin(time * 1.7 + seed * 12.9) * a,
    Math.sin(time * 2.3 + seed * 78.2) * a * 0.8,
    Math.cos(time * 1.3 + seed * 37.7) * a,
  ];
}

/* ================= browser layer ================= */
export async function initOs3d(stage, api) {
  const THREE = await import("./vendor/three.module.min.js?v=1");
  const {
    WebGLRenderer, Scene, PerspectiveCamera, Group, Mesh, SphereGeometry,
    IcosahedronGeometry, TorusGeometry, MeshStandardMaterial, MeshBasicMaterial,
    LineLoop, LineSegments, LineBasicMaterial, BufferGeometry, BufferAttribute,
    Points, PointsMaterial, Sprite, SpriteMaterial, CanvasTexture, Color,
    FogExp2, AmbientLight, PointLight, AdditiveBlending, Vector3, Vector2,
    Raycaster,
  } = THREE;

  const reduced = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const phone = innerWidth < 700;
  let renderer;
  try {
    renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "low-power" });
  } catch (e) { throw new Error("WebGL unavailable: " + e.message); }
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, phone ? 1.5 : 2));
  renderer.domElement.className = "os3d-canvas";
  renderer.domElement.setAttribute("aria-label",
    "3D NVK orb with orbiting section nodes. Drag to rotate, tap a node to open it. The dock below opens the same sections.");
  stage.prepend(renderer.domElement);

  const scene = new Scene();
  scene.fog = new FogExp2(0x05070d, 0.028);
  const camera = new PerspectiveCamera(50, 1, 0.1, 60);
  camera.position.set(0, 0.4, 9.2);
  const world = new Group();
  scene.add(world);
  scene.add(new AmbientLight(0x88aaff, 0.7));
  const key = new PointLight(0x00ff88, 60, 30); key.position.set(4, 5, 6); scene.add(key);
  const rim = new PointLight(0x37b6ff, 30, 30); rim.position.set(-6, -3, 4); scene.add(rim);

  const accent = new Color(0, 1, 0.53);

  /* ---- NVK orb: sphere + inner core + glow sprite + NVK letters ---- */
  const orb = new Mesh(
    new SphereGeometry(1.12, 48, 32),
    new MeshStandardMaterial({
      color: 0x022c22, emissive: 0x00c853, emissiveIntensity: 0.38,
      roughness: 0.18, metalness: 0.15, transparent: true, opacity: 0.92,
    }));
  orb.userData.open = "chat";
  world.add(orb);
  const core = new Mesh(
    new SphereGeometry(0.62, 32, 24),
    new MeshBasicMaterial({ color: 0x00ff88, transparent: true, opacity: 0.5 }));
  world.add(core);

  function radialTexture(inner, outer) {
    const c = document.createElement("canvas"); c.width = c.height = 256;
    const x = c.getContext("2d");
    const g = x.createRadialGradient(128, 128, 0, 128, 128, 128);
    g.addColorStop(0, inner); g.addColorStop(1, outer);
    x.fillStyle = g; x.fillRect(0, 0, 256, 256);
    return new CanvasTexture(c);
  }
  const glow = new Sprite(new SpriteMaterial({
    map: radialTexture("rgba(0,255,136,.55)", "rgba(0,255,136,0)"),
    blending: AdditiveBlending, depthWrite: false, transparent: true,
  }));
  glow.scale.setScalar(5.2);
  world.add(glow);

  /* Letters NVK only — canvas texture sprite, always faces camera. */
  const lc = document.createElement("canvas"); lc.width = 512; lc.height = 256;
  const lx = lc.getContext("2d");
  lx.font = "800 118px system-ui, sans-serif";
  lx.textAlign = "center"; lx.textBaseline = "middle";
  lx.shadowColor = "rgba(0,40,24,.9)"; lx.shadowBlur = 18;
  lx.fillStyle = "#eafff3";
  lx.fillText("N V K", 256, 132);
  const letters = new Sprite(new SpriteMaterial({
    map: new CanvasTexture(lc), transparent: true, depthWrite: false,
  }));
  letters.scale.set(2.1, 1.05, 1);
  letters.position.z = 1.18;
  scene.add(letters); // NOT in world: letters stay front-facing while world rotates

  /* ---- Flower of Life in 3D: 19 overlapping circles (LineLoops),
         jittered by Chaos; plus a second plane rotated 90 degrees so
         the geometry has real depth. Circles only. ---- */
  const flowerGroup = new Group();
  const flowerMats = [];
  const flowerLines = [];
  function circleLine(radius, cx, cy, cz, mat, plane) {
    const N = 72, pos = new Float32Array(N * 3), base = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) {
      const a = (i / N) * Math.PI * 2;
      const px = cx + Math.cos(a) * radius, py = cy + Math.sin(a) * radius;
      const v = plane === "xz" ? [px, cz, py] : [px, py, cz];
      base.set(v, i * 3); pos.set(v, i * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    const line = new LineLoop(geo, mat);
    line.userData.base = base;
    flowerLines.push(line);
    return line;
  }
  for (const plane of ["xy", "xz"]) {
    const mat = new LineBasicMaterial({
      color: plane === "xy" ? 0x37b6ff : 0x19c2a6,
      transparent: true, opacity: plane === "xy" ? 0.34 : 0.22,
    });
    flowerMats.push(mat);
    const R = 0.62, centers = [[0, 0]];
    for (let i = 0; i < 6; i++) {
      const a = (Math.PI / 3) * i;
      centers.push([Math.cos(a) * R, Math.sin(a) * R]);
      const a2 = a + Math.PI / 6;
      centers.push([Math.cos(a2) * R * 1.732, Math.sin(a2) * R * 1.732]);
      centers.push([Math.cos(a) * R * 2, Math.sin(a) * R * 2]);
    }
    for (const [cx, cy] of centers)
      flowerGroup.add(circleLine(R, cx, cy, plane === "xy" ? -0.55 : 0, mat, plane));
  }
  world.add(flowerGroup);

  /* ---- Buga sphere: concentric torus rings + meridian ellipses ---- */
  const buga = new Group();
  const bugaMat = new MeshBasicMaterial({ color: 0x19c2a6, transparent: true, opacity: 0.4 });
  for (const [r, rx, ry] of [[1.55, 0.4, 0], [1.85, 1.2, 0.5], [2.15, 0, 1.05], [2.45, 0.9, 1.4]]) {
    const ring = new Mesh(new TorusGeometry(r, 0.008, 8, 128), bugaMat);
    ring.rotation.set(rx, ry, 0);
    ring.userData.spin = [rx, ry];
    buga.add(ring);
  }
  const meridianMat = new LineBasicMaterial({ color: 0x37b6ff, transparent: true, opacity: 0.3 });
  for (let i = 0; i < 3; i++) {
    const N = 96, pos = new Float32Array(N * 3);
    for (let j = 0; j < N; j++) {
      const a = (j / N) * Math.PI * 2;
      pos.set([Math.cos(a) * 1.35, Math.sin(a) * 2.3, 0], j * 3);
    }
    const geo = new BufferGeometry();
    geo.setAttribute("position", new BufferAttribute(pos, 3));
    const m = new LineLoop(geo, meridianMat);
    m.rotation.y = (Math.PI / 3) * i;
    buga.add(m);
  }
  world.add(buga);

  /* Crystalline shell that Chaos shatters visually (scale + opacity). */
  const shell = new Mesh(
    new IcosahedronGeometry(3.35, 1),
    new MeshBasicMaterial({ color: 0x37b6ff, wireframe: true, transparent: true, opacity: 0.13 }));
  world.add(shell);

  /* ---- thread-map node web: real sections + real capabilities ---- */
  const sections = api.sections; // [{id, short, title}]
  const caps = api.capabilities(); // [{name, status}] from the live registry DOM
  const nodes = []; // {mesh, base:[x,y,z], seed, kind, id, labelEl}
  const nodeGeo = new SphereGeometry(0.14, 20, 14);
  const capGeo = new SphereGeometry(0.07, 14, 10);
  const labelLayer = stage.querySelector(".os3d-labels");

  sections.forEach((s, i) => {
    const dir = fibSphere(i, sections.length);
    const base = dir.map(v => v * 3.15);
    const mat = new MeshStandardMaterial({
      color: 0x0b2a1e, emissive: 0x00ff88, emissiveIntensity: 0.9, roughness: 0.3,
    });
    const mesh = new Mesh(nodeGeo, mat);
    mesh.userData.open = s.id;
    world.add(mesh);
    const halo = new Sprite(new SpriteMaterial({
      map: glow.material.map, blending: AdditiveBlending, depthWrite: false,
      transparent: true, opacity: 0.5,
    }));
    halo.scale.setScalar(0.85);
    mesh.add(halo);
    let labelEl = null;
    if (labelLayer) {
      labelEl = document.createElement("button");
      labelEl.type = "button";
      labelEl.className = "os3d-label";
      labelEl.textContent = s.short;
      labelEl.title = "Open " + s.title;
      labelEl.onclick = () => api.open(s.id);
      labelLayer.appendChild(labelEl);
    }
    nodes.push({ mesh, mat, halo, base, seed: i + 1, kind: "section", id: s.id, labelEl });
  });
  const sectionNode = id => nodes.find(n => n.kind === "section" && n.id === id);
  caps.forEach((c, i) => {
    const parent = sectionNode(capParent(c.name)) || sectionNode("tools");
    if (!parent) return;
    const dir = fibSphere(i * 7 + 3, Math.max(caps.length * 3, 24));
    const base = parent.base.map((v, j) => v * 1.18 + dir[j] * 0.85);
    const live = c.status === "works";
    const mat = new MeshBasicMaterial({
      color: live ? 0x37b6ff : 0x5a6b7d, transparent: true, opacity: live ? 0.95 : 0.45,
    });
    const mesh = new Mesh(capGeo, mat);
    mesh.userData.open = parent.id;
    world.add(mesh);
    nodes.push({ mesh, mat, base, seed: 100 + i, kind: "cap", id: parent.id, live, parent });
  });

  /* Edges: orb->sections, section ring, section->its capabilities. */
  const edges = [];
  nodes.filter(n => n.kind === "section").forEach((n, i, arr) => {
    edges.push([null, n]); // null = orb center
    edges.push([n, arr[(i + 1) % arr.length]]);
  });
  nodes.filter(n => n.kind === "cap").forEach(n => edges.push([n.parent, n]));
  const edgePos = new Float32Array(edges.length * 6);
  const edgeGeo = new BufferGeometry();
  edgeGeo.setAttribute("position", new BufferAttribute(edgePos, 3));
  const edgeMat = new LineBasicMaterial({
    color: 0x37b6ff, transparent: true, opacity: 0.32, blending: AdditiveBlending,
  });
  world.add(new LineSegments(edgeGeo, edgeMat));

  /* ---- particles: ordered Fibonacci shell dispersing with Chaos ---- */
  const P = phone ? 420 : 900;
  const pBase = new Float32Array(P * 3), pPos = new Float32Array(P * 3);
  for (let i = 0; i < P; i++) {
    const d = fibSphere(i, P), r = 4.6 + (i % 7) * 0.35;
    pBase.set([d[0] * r, d[1] * r, d[2] * r], i * 3);
  }
  const pGeo = new BufferGeometry();
  pGeo.setAttribute("position", new BufferAttribute(pPos, 3));
  const pMat = new PointsMaterial({
    color: 0x37b6ff, size: 0.045, transparent: true, opacity: 0.75,
    blending: AdditiveBlending, depthWrite: false,
  });
  world.add(new Points(pGeo, pMat));

  /* ---- interaction: drag rotate + parallax + tap-to-open ---- */
  let rotX = 0.12, rotY = 0, velY = 0, dragging = false;
  let lastX = 0, lastY = 0, downX = 0, downY = 0, downT = 0, parX = 0, parY = 0;
  const el = renderer.domElement;
  el.addEventListener("pointerdown", e => {
    dragging = true; velY = 0;
    lastX = downX = e.clientX; lastY = downY = e.clientY; downT = performance.now();
    el.setPointerCapture(e.pointerId);
  });
  el.addEventListener("pointermove", e => {
    const r = stage.getBoundingClientRect();
    parX = ((e.clientX - r.left) / r.width - 0.5) * 2;
    parY = ((e.clientY - r.top) / r.height - 0.5) * 2;
    if (!dragging) return;
    const dx = e.clientX - lastX, dy = e.clientY - lastY;
    lastX = e.clientX; lastY = e.clientY;
    rotY += dx * 0.008;
    rotX = Math.max(-1.1, Math.min(1.1, rotX + dy * 0.006));
    velY = dx * 0.008;
  });
  const ray = new Raycaster(), ptr = new Vector2();
  el.addEventListener("pointerup", e => {
    dragging = false;
    const moved = Math.hypot(e.clientX - downX, e.clientY - downY);
    if (moved > 7 || performance.now() - downT > 450) return; // it was a drag
    const r = el.getBoundingClientRect();
    ptr.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(ptr, camera);
    const hits = ray.intersectObjects([orb, ...nodes.map(n => n.mesh)], false);
    if (hits.length && hits[0].object.userData.open) api.open(hits[0].object.userData.open);
  });
  el.addEventListener("pointercancel", () => { dragging = false; });

  /* ---- sizing / pause gates ---- */
  let W = 300, H = 300, visible = true, active = true;
  function resize() {
    W = stage.clientWidth || 300; H = stage.clientHeight || 300;
    renderer.setSize(W, H);
    camera.aspect = W / H;
    camera.position.z = camera.aspect < 0.9 ? 12.4 : camera.aspect < 1.3 ? 10.4 : 9.2;
    camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage);
  resize();
  new IntersectionObserver(en => { visible = en[0].isIntersecting; }).observe(stage);

  const sliderVal = () => {
    const s = document.querySelector(".oc-bar input");
    return s ? parseInt(s.value, 10) / 100 : 0.32;
  };
  let chaos = sliderVal(), t0 = performance.now(), raf = 0, frames = 0;
  const v3 = new Vector3();

  function frame(now) {
    raf = requestAnimationFrame(frame);
    if (!visible || !active || document.hidden) return;
    if (document.body.dataset.layout !== "os") return;
    const dt = Math.min(0.05, (now - t0) / 1000); t0 = now;
    const time = reduced ? 0 : now / 1000;
    chaos += (sliderVal() - chaos) * Math.min(1, dt * 5); // smooth but dramatic
    const k = chaos;
    const [cr, cg, cb] = chaosRGB(k);
    accent.setRGB(cr, cg, cb);

    if (!dragging && !reduced) {
      rotY += velY; velY *= 0.94;
      rotY += dt * (0.05 + k * 0.55); // Chaos spins the world faster
    }
    world.rotation.y = rotY + parX * 0.08;
    world.rotation.x = rotX + parY * 0.05 + Math.sin(time * 0.4) * k * 0.06;

    /* orb */
    const pulse = 1 + Math.sin(time * (2 + k * 6)) * (0.02 + k * 0.05);
    orb.scale.setScalar(pulse);
    orb.material.emissive.copy(accent);
    orb.material.emissiveIntensity = 0.45 + k * 0.7;
    core.material.color.copy(accent);
    core.scale.setScalar(1 + Math.sin(time * 3.1) * 0.08 * (0.4 + k));
    glow.material.color.copy(accent);
    glow.scale.setScalar(5.2 + Math.sin(time * 2) * 0.5 + k * 1.6);
    key.color.copy(accent);
    letters.position.z = 1.18 * pulse;
    scene.fog.density = 0.02 + k * 0.035;
    shell.material.color.copy(accent);
    shell.material.opacity = 0.1 * (1 - k) + 0.015;
    shell.scale.setScalar(1 + k * 0.35);
    shell.rotation.y = time * 0.03 * (1 + k * 4);

    /* Flower of Life warp + Buga rings */
    flowerGroup.rotation.z = time * 0.02 * (1 + k * 5);
    flowerGroup.rotation.x = Math.sin(time * 0.3) * (0.06 + k * 0.5);
    for (const m of flowerMats) m.color.copy(accent);
    if (k > 0.02 || frames < 2) {
      for (const line of flowerLines) {
        const pos = line.geometry.attributes.position, base = line.userData.base;
        for (let i = 0; i < pos.count; i++) {
          const j = i * 3;
          pos.array[j] = base[j] + Math.sin(time * 2.2 + base[j + 1] * 3) * k * 0.16;
          pos.array[j + 1] = base[j + 1] + Math.cos(time * 1.9 + base[j] * 3) * k * 0.16;
          pos.array[j + 2] = base[j + 2] + Math.sin(time * 2.6 + base[j] * 2) * k * 0.22;
        }
        pos.needsUpdate = true;
      }
    }
    bugaMat.color.copy(accent);
    meridianMat.color.copy(accent);
    buga.children.forEach((ring, i) => {
      if (ring.userData.spin) {
        ring.rotation.x = ring.userData.spin[0] + time * (0.1 + k * 0.9) * (i % 2 ? -1 : 1);
        ring.rotation.y = ring.userData.spin[1] + time * (0.07 + k * 0.7);
      }
    });

    /* nodes: crystalline lattice at Order, turbulent web at Chaos */
    for (const n of nodes) {
      const turb = reduced ? [0, 0, 0] : turbulence(n.seed, time, k);
      const spread = 1 + k * 0.28;
      n.mesh.position.set(
        n.base[0] * spread + turb[0],
        n.base[1] * spread + turb[1],
        n.base[2] * spread + turb[2]);
      if (n.kind === "section") {
        const open = api.isOpen(n.id);
        n.mat.emissive.copy(accent);
        n.mat.emissiveIntensity = open ? 1.8 : 0.85 + Math.sin(time * 2 + n.seed) * 0.2;
        n.mesh.scale.setScalar(open ? 1.45 : 1);
        if (n.halo) { n.halo.material.color.copy(accent); n.halo.material.opacity = open ? 0.9 : 0.45; }
      } else if (n.live) {
        n.mat.color.copy(accent);
      }
    }
    edges.forEach(([a, b], i) => {
      const pa = a ? a.mesh.position : v3.set(0, 0, 0);
      edgePos.set([pa.x, pa.y, pa.z, b.mesh.position.x, b.mesh.position.y, b.mesh.position.z], i * 6);
    });
    edgeGeo.attributes.position.needsUpdate = true;
    edgeMat.color.copy(accent);
    edgeMat.opacity = 0.3 - k * 0.12;

    /* particles disperse + heat up */
    for (let i = 0; i < P; i++) {
      const j = i * 3, s = 1 + k * (0.5 + (i % 5) * 0.14);
      pPos[j] = pBase[j] * s + Math.sin(time * (1 + k * 3) + i) * k * 0.5;
      pPos[j + 1] = pBase[j + 1] * s + Math.cos(time * (1.2 + k * 3) + i * 1.7) * k * 0.5;
      pPos[j + 2] = pBase[j + 2] * s + Math.sin(time * (0.8 + k * 2) + i * 0.6) * k * 0.5;
    }
    pGeo.attributes.position.needsUpdate = true;
    pMat.color.copy(accent);
    pMat.size = 0.04 + k * 0.035;

    renderer.render(scene, camera);
    frames++;
    if (frames === 3) document.body.dataset.os3d = "live"; // real rendered frames

    /* project section labels (real buttons over the 3D nodes) */
    for (const n of nodes) {
      if (!n.labelEl) continue;
      n.mesh.getWorldPosition(v3).project(camera);
      const behind = v3.z > 1;
      const x = Math.max(38, Math.min(W - 38, (v3.x * 0.5 + 0.5) * W));
      const y = Math.max(16, Math.min(H - 16, (-v3.y * 0.5 + 0.5) * H));
      const depth = Math.max(0, Math.min(1, (1 - v3.z) * 1.6));
      n.labelEl.style.transform =
        "translate(-50%,-160%) translate(" + x.toFixed(1) + "px," + y.toFixed(1) + "px) scale(" +
        (0.78 + depth * 0.3).toFixed(2) + ")";
      n.labelEl.style.opacity = behind ? "0" : String(0.45 + depth * 0.55);
      n.labelEl.style.pointerEvents = behind ? "none" : "auto";
      n.labelEl.classList.toggle("open", api.isOpen(n.id));
    }
  }
  raf = requestAnimationFrame(frame);

  return {
    setActive(v) { active = !!v; t0 = performance.now(); },
    destroy() { cancelAnimationFrame(raf); renderer.dispose(); el.remove(); },
  };
}
