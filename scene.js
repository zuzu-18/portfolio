// 216 cubes, one for each container. They take a new shape for every section and move out of the cursor's way.
window.startScene = (canvas, still) => {
  const N = 216, gl = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  gl.outputEncoding = THREE.sRGBEncoding; gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = 1.15;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 1, .1, 80), group = new THREE.Group(); cam.position.z = 18; scene.add(group);
  // soft studio light for the reflections
  { const s = new THREE.Scene(), p = (c, i, x, y, z, w, h) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({color: new THREE.Color(c).multiplyScalar(i), side: 2})); m.position.set(x, y, z); m.lookAt(0, 0, 0); s.add(m); };
    s.background = new THREE.Color('#0a1530'); p('#ffffff', 9, 0, 9, 3, 9, 3); p('#4d8dff', 7, -9, 1, 2, 3, 9); p('#7ff0e4', 6, 9, -1, 3, 3, 8); p('#ffffff', 3, 2, 1, 10, 3, 3);
    const g = new THREE.PMREMGenerator(gl); scene.environment = g.fromScene(s, .035).texture; g.dispose(); }
  const sun = new THREE.DirectionalLight('#dff1ff', 1.3); sun.position.set(4, 8, 9); scene.add(sun);
  const r = .2, sh = new THREE.Shape([[-r, -r], [r, -r], [r, r], [-r, r]].map(a => new THREE.Vector2(...a)));
  const geo = new THREE.ExtrudeGeometry(sh, {depth: r * 2, bevelThickness: .055, bevelSize: .055, bevelSegments: 3, curveSegments: 1}); geo.center();
  const mesh = new THREE.InstancedMesh(geo, new THREE.MeshStandardMaterial({metalness: .55, roughness: .24}), N); mesh.frustumCulled = false; group.add(mesh);

  const each = f => Array.from({length: N}, (_, i) => f(i)), C = c => new THREE.Color(c).convertSRGBToLinear(), A = C('#2f6dff'), B = C('#8ff3ea'), W = C('#f3f8ff'), NAVY = C('#2446a8'), HOT = C('#ffb44d'), RED = C('#ff4b3a'), SEA = C('#1c5f8f');
  const cube = each(i => [(i % 6 - 2.5) * .62, ((i / 6 | 0) % 6 - 2.5) * .62, ((i / 36 | 0) - 2.5) * .62]);
  const sphere = each(i => { const y = 1 - (i + .5) / N * 2, a = i * 2.39996, q = Math.sqrt(1 - y * y); return [Math.cos(a) * q * 3, y * 3, Math.sin(a) * q * 3]; });
  const helix = each(i => { const s = i % 2, k = (i >> 1) / 107, a = k * 15 + s * Math.PI; return [Math.cos(a) * 1.75, (k - .5) * 13, Math.sin(a) * 1.75]; });
  const wave = each(i => [(i % 24 - 11.5) * .98, 0, ((i / 24 | 0) - 4) * 1.15]);
  const ring = each(i => { const a = i / N * Math.PI * 2 * 3, k = i % 3; return [Math.cos(a) * (4.5 + k * .75), Math.sin(a) * (4.5 + k * .75), (k - 1) * .7]; });
  const vox = []; { const add = (x0, x1, y0, y1, role) => { for (let y = y0; y <= y1; y++) for (let x = x0; x <= x1; x++) for (let z = -1; z <= 1; z++) vox.push([x, y, z, role]); };
    add(-6, 5, 0, 0, 'red'); add(-7, 6, 1, 1, 'hull'); add(7, 7, 1, 1, 'hull'); add(-5, 3, 2, 4, 'box'); add(5, 6, 2, 3, 'deck'); add(5, 5, 4, 5, 'deck'); add(-7, -7, 2, 3, 'deck');
    const left = N - vox.length; for (let k = 0; k < left; k++) { const side = k % 2 ? 1 : -1, row = k / 2 | 0, per = 14; vox.push([(row % per - 6.5) * 1.22 + (row / per | 0) * .6, -.45, side * (2.5 + (row / per | 0) * 1.25), 'foam']); } }
  const ship = each(i => [vox[i][0] * .53, (vox[i][1] - 2) * .53, vox[i][2] * .53]);
  // x and y are parts of the visible width and height; phones get their own
  const shapes = {
    cube: {p: cube, at: [.25, .02], small: [0, .24], s: 1.12, ms: .62, spin: .16, tilt: .5, fade: 1},
    sphere: {p: sphere, at: [.29, 0], small: [.2, .27], s: .84, ms: .55, spin: .12, tilt: .2, fade: .85},
    helix: {p: helix, at: [.4, 0], small: [.5, 0], s: 1, ms: .6, spin: .22, tilt: .12, fade: .6},
    wave: {p: wave, at: [0, -.36], small: [0, -.4], s: 1, ms: .8, spin: 0, tilt: .34, fade: .75, wave: 1},
    ship: {p: ship, at: [.19, -.02], small: [0, .25], s: 1.02, ms: .56, spin: 0, tilt: .2, yaw: -.5, fade: 1, sail: 1},
    ring: {p: ring, at: [0, .06], small: [0, .04], s: .92, ms: .5, spin: 0, roll: .1, tilt: .18, fade: .8}};
  const pos = cube.map(p => p.map(v => v * 5 + (Math.random() - .5) * 9)), vel = pos.map(() => [0, 0, 0]), ease = each(() => .035 + Math.random() * .05), size = each(() => 0), col = each(() => new THREE.Color()), want = each(() => new THREE.Color());
  let cur = null, W0 = 1, H0 = 1, T = 0, raf = 0, last = 0, fade = 0, small = false, dark = false, mode = 'none', spin = .6, scrollV = 0, ly = scrollY;
  const at = {x: 0, y: 0, s: 1, tilt: .5, yaw: 0, roll: 0}, mouse = new THREE.Vector3(99, 99, 0), aim = {x: 99, y: 99}, look = {x: 0, y: 0};
  const paint = () => { for (let i = 0; i < N; i++) { const c = want[i];
    if (cur === shapes.ship) { const k = vox[i][3], x = vox[i][0]; c.copy(k === 'hull' ? NAVY : k === 'red' ? RED : k === 'box' ? A : k === 'foam' ? SEA : W); if (k === 'box') { const seen = mode === 'rolling' ? x <= roll : mode === 'canary' ? x === 3 : mode === 'bluegreen' ? flip : false; if (seen) c.copy(mode === 'canary' ? HOT : B); } }
    else { const p = cur.p[i]; c.copy(A).lerp(B, Math.min(1, Math.max(0, .5 + (p[0] * .5 + p[1]) / (cur.wave ? 14 : 7)))); if (i % 19 === 0) c.copy(W); } } };
  let roll = -9, flip = false, timers = [];
  const o = new THREE.Object3D(), ray = new THREE.Raycaster(), plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), 0), v = new THREE.Vector3(), inv = new THREE.Matrix4();
  let ratio = 1.5, slow = 0, seen = 0; // detail drops when the computer can't keep up
  const pace = ms => { if (ms > 200 || T < 2) return; slow += ms; if (++seen < 40) return; const avg = slow / seen; slow = seen = 0; if (avg > 21 && ratio > 1) { ratio = Math.max(1, Math.min(ratio, devicePixelRatio || 1) * .78); resize(); } };
  const resize = () => { const w = canvas.clientWidth, h = canvas.clientHeight; gl.setPixelRatio(Math.min(ratio, devicePixelRatio || 1)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); H0 = 2 * Math.tan(cam.fov * Math.PI / 360) * cam.position.z; W0 = H0 * cam.aspect; small = w < 800; if (still) frame(0, true); };
  const step = (dt, jump) => { T += dt; const S = cur, k = jump ? 1 : 1 - Math.pow(.02, dt), pl = small ? S.small : S.at, fit = small ? S.ms : S.s * Math.min(1, cam.aspect / 1.55);
    at.x += (pl[0] * W0 - at.x) * k; at.y += (pl[1] * H0 - at.y) * k; at.s += (fit - at.s) * k; at.tilt += (S.tilt - at.tilt) * k; fade += (S.fade * (small ? .8 : 1) - fade) * k;
    spin += dt * (S.spin + Math.min(2.5, Math.abs(scrollV) * .0016)) * (S.spin ? 1 : 0); scrollV *= .9; look.x += ((aim.x > 50 ? 0 : aim.x) - look.x) * k; look.y += ((aim.y > 50 ? 0 : aim.y) - look.y) * k;
    const yaw = S.spin ? spin : (S.yaw || 0) + Math.sin(T * .5) * .05; let d = yaw - at.yaw; d -= Math.round(d / (Math.PI * 2)) * Math.PI * 2; at.yaw += d * (S.spin ? (jump ? 1 : Math.min(1, k * 2)) : k); at.roll += ((S.roll ? T * S.roll : S.sail ? Math.sin(T * .9) * .035 : 0) - at.roll) * k;
    group.position.set(at.x, at.y + (S.sail ? Math.sin(T * 1.1) * .14 : 0), 0); group.scale.setScalar(at.s); group.rotation.set(at.tilt - look.y * .16, at.yaw + look.x * .22, at.roll); group.updateMatrixWorld();
    if (aim.x < 50) { ray.setFromCamera(aim, cam); plane.constant = 0; ray.ray.intersectPlane(plane, mouse); } else mouse.set(99, 99, 0);
    inv.copy(group.matrixWorld).invert(); const eye = v.copy(cam.position).applyMatrix4(inv).clone(), dir = mouse.clone().applyMatrix4(inv).sub(eye).normalize();
    for (let i = 0; i < N; i++) { const p = pos[i], u = vel[i], t = S.p[i]; let ty = t[1]; if (S.wave) ty += Math.sin(t[0] * .55 + T * .9) * .55 + Math.cos(t[2] * .8 + T * .7) * .45;
      if (jump) { p[0] = t[0]; p[1] = ty; p[2] = t[2]; } else {
        const f = dt * 60, e = ease[i]; u[0] += (t[0] - p[0]) * e * f * .35; u[1] += (ty - p[1]) * e * f * .35; u[2] += (t[2] - p[2]) * e * f * .35;
        if (aim.x < 50) { const ax = p[0] - eye.x, ay = p[1] - eye.y, az = p[2] - eye.z, m = ax * dir.x + ay * dir.y + az * dir.z, qx = ax - dir.x * m, qy = ay - dir.y * m, qz = az - dir.z * m, q = Math.hypot(qx, qy, qz) || .01, R = 1.45; if (q < R) { const z = (1 - q / R) * .075 * f / q; u[0] += qx * z; u[1] += qy * z; u[2] += qz * z; } }
        const damp = Math.pow(.82, f); for (let n = 0; n < 3; n++) { u[n] *= damp; p[n] += u[n] * f; } }
      size[i] += ((S === shapes.ship ? 1.12 : S.wave ? .8 : i % 7 === 0 && S !== shapes.cube ? .6 : 1) - size[i]) * k; col[i].lerp(want[i], jump ? 1 : k * 1.4);
      const m = Math.hypot(u[0], u[1], u[2]); o.position.set(p[0], p[1], p[2]); o.rotation.set(m * 5, m * 7, S === shapes.ring ? i : 0); o.scale.setScalar(size[i]); o.updateMatrix(); mesh.setMatrixAt(i, o.matrix); mesh.setColorAt(i, col[i]); }
    mesh.instanceMatrix.needsUpdate = mesh.instanceColor.needsUpdate = true; canvas.style.opacity = fade.toFixed(3); gl.render(scene, cam); };
  const frame = (t, jump) => { raf = 0; const dt = Math.min(.04, Math.max(.001, (t - last) / 1000)); if (!jump) pace(t - last); last = t; step(dt, jump); if (!still && !document.hidden) raf = requestAnimationFrame(frame); };
  const go = () => { if (!raf && !still && !document.hidden) { last = performance.now(); raf = requestAnimationFrame(frame); } };
  const api = {
    shape(n) { const s = shapes[n]; if (!s || s === cur) return; cur = s; paint(); if (still) frame(0, true); }, get name() { return Object.keys(shapes).find(n => shapes[n] === cur); },
    release(m) { timers.forEach(clearTimeout); timers = []; mode = m; roll = -9; flip = false; paint(); if (still) { roll = 9; flip = true; paint(); return frame(0, true); }
      if (m === 'rolling') for (let x = -5; x <= 3; x++) timers.push(setTimeout(() => { roll = x; paint(); for (let i = 0; i < N; i++) if (vox[i][3] === 'box' && vox[i][0] === x) vel[i][1] += .13; }, (x + 5) * 260 + 200));
      if (m === 'bluegreen') timers.push(setTimeout(() => { flip = true; paint(); for (let i = 0; i < N; i++) if (vox[i][3] === 'box') vel[i][1] += .16; }, 900));
      if (m === 'canary') { for (let i = 0; i < N; i++) if (vox[i][3] === 'box' && vox[i][0] === 3) vel[i][1] += .16; timers.push(setTimeout(() => { mode = 'rolling'; roll = 9; paint(); }, 2600)); } },
    burst(x, y) { aim.x = x; aim.y = y; for (let i = 0; i < N; i++) { const p = pos[i], l = Math.hypot(...p) || 1, f = .18 + Math.random() * .3; for (let n = 0; n < 3; n++) vel[i][n] += p[n] / l * f + (Math.random() - .5) * .12; } },
    hit(x, y) { ray.setFromCamera({x, y}, cam); return ray.intersectObject(mesh).length > 0; }, pos, step, get ratio() { return ratio; }};
  addEventListener('resize', resize); document.addEventListener('visibilitychange', go);
  addEventListener('scroll', () => { scrollV += scrollY - ly; ly = scrollY; }, {passive: true});
  if (!still && matchMedia('(hover:hover)').matches) { addEventListener('pointermove', e => { aim.x = e.clientX / innerWidth * 2 - 1; aim.y = 1 - e.clientY / innerHeight * 2; }, {passive: true}); document.documentElement.addEventListener('pointerleave', () => aim.x = aim.y = 99); }
  cur = shapes.cube; paint(); resize(); go(); return api;
};
