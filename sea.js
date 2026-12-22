// 3D container ship on a live ocean. Uses the global THREE from three.min.js.
window.startSea = ({canvas, say, count, still, onsky}) => {
  const TOTAL = 216, NX = 18, NZ = 4, NY = 3, SX = 1.22, SY = .64, SZ = .84, DECK = 1.45;
  const C = h => new THREE.Color(h).convertSRGBToLinear();
  const lin = ['#ff6a1a', '#2446e8', '#0fa873', '#ffc21a'].map(C);
  const SKY = [new THREE.Color('#cbe4fb'), new THREE.Color('#9db1c9')], sky = SKY[0].clone();   // fog is mixed after encoding, so these stay raw
  const gl = new THREE.WebGLRenderer({canvas, antialias: true, alpha: true, powerPreference: 'high-performance'});
  gl.outputEncoding = THREE.sRGBEncoding; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap;
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(27, 1, 1, 500); scene.fog = new THREE.Fog(sky, 60, 128);
  const hemi = new THREE.HemisphereLight('#ffffff', '#6fa6dd', .8), sun = new THREE.DirectionalLight('#fff1da', 1.25); scene.add(hemi, sun);
  sun.position.set(-16, 26, 18); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); sun.shadow.bias = -.0008; sun.shadow.normalBias = .03;
  Object.assign(sun.shadow.camera, {left: -28, right: 28, top: 22, bottom: -22, near: 1, far: 80});
  const std = (c, o = {}) => new THREE.MeshStandardMaterial({color: C(c), roughness: .65, ...o});

  let T = 0, off = {x: 0, z: 0}, amp = 1, storm = 0, stormTo = 0, helm = 0, helmTo = 0, narrow = false, paused = false, seen = true, raf = 0, last = 0, busy = false, active = 0, zoom = 1, shown = '', q = [], tw = [], hot = null;
  const rip = Array.from({length: 5}, () => new THREE.Vector3(0, 0, -99)); let rn = 0;
  const splash = (x, z) => rip[rn++ % 5].set(x + off.x, z + off.z, T);
  const wave = (wx, wz) => { const x = wx + off.x, z = wz + off.z;
    let h = amp * (Math.sin(x * .2 + T * .9) * .5 + Math.sin(z * .27 + x * .1 + T * 1.15) * .34 + Math.sin(x * .46 - z * .38 + T * 1.6) * .15);
    for (const r of rip) { const a = T - r.z; if (a < 4) { const d = Math.hypot(x - r.x, z - r.y); if (d < a * 6) h += Math.sin(d * 1.5 - a * 8) * Math.exp(-d * .2 - a * 1.1) * 1.1; } } return h; };

  // ocean: moved on the graphics card with the same formula as wave()
  const U = {uT: {value: 0}, uA: {value: 1}, uO: {value: new THREE.Vector2()}, uR: {value: rip}, uS: {value: [new THREE.Vector4(), new THREE.Vector4(900, 0, 1, 0)]}};
  const water = new THREE.MeshStandardMaterial({color: C('#2f86e0'), roughness: .38, metalness: .05, flatShading: true});
  water.onBeforeCompile = s => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', `#include <common>
uniform float uT,uA;uniform vec2 uO;uniform vec3 uR[5];varying float vH;varying vec2 vP;`).replace('#include <begin_vertex>', `vec3 transformed=position;vP=position.xz;vec2 p=position.xz+uO;
float h=uA*(sin(p.x*.2+uT*.9)*.5+sin(p.y*.27+p.x*.1+uT*1.15)*.34+sin(p.x*.46-p.y*.38+uT*1.6)*.15);
for(int i=0;i<5;i++){float a=uT-uR[i].z;float d=distance(p,uR[i].xy);if(a<4.&&d<a*6.)h+=sin(d*1.5-a*8.)*exp(-d*.2-a*1.1)*1.1;}
transformed.y+=h;vH=h;`);
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
uniform float uT,uA;uniform vec4 uS[2];varying float vH;varying vec2 vP;`).replace('#include <color_fragment>', `
diffuseColor.rgb*=.78+.3*smoothstep(-1.*uA,1.*uA,vH);float f=smoothstep(.62*uA,1.15*uA,vH)*.5;
for(int i=0;i<2;i++){vec2 d=vP-uS[i].xy;vec2 l=vec2(d.x*uS[i].z-d.y*uS[i].w,d.x*uS[i].w+d.y*uS[i].z);
float back=max(0.,-l.x-10.);float bow=clamp((15.2-l.x)/8.5,0.,1.);float w=2.3*sqrt(bow)+back*.24;float e=abs(abs(l.y)-w);
float k=step(-56.,l.x)*step(l.x,15.3)*exp(-back*.055);f+=k*(smoothstep(.5+back*.03,0.,e)*.9+step(l.x,-15.)*step(abs(l.y),1.7+back*.06)*smoothstep(1.9+back*.06,.2,abs(l.y))*(.5+.22*sin(l.x*1.1+uT*5.+l.y*1.7)*sin(l.y*2.3-l.x*.5)));}
diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.93,.97,1.),clamp(f,0.,.92));`); };
  const seaGeo = new THREE.PlaneGeometry(260, 200, 170, 130); seaGeo.rotateX(-Math.PI / 2);
  const sea = new THREE.Mesh(seaGeo, water); sea.position.z = -30; seaGeo.translate(0, 0, -30); sea.position.z = 0; sea.receiveShadow = true; sea.frustumCulled = false; scene.add(sea);

  // hull lofted from cross sections
  const loft = (y0, y1, k0, k1, mat) => { const N = 34, v = [], ix = [], hw = (t, k) => 2.35 * k * Math.min(1, .8 + t * 1.8) * Math.pow(Math.max(0, 1 - Math.pow(Math.max(0, (t - .72) / .28), 2.1)), .75);
    for (let i = 0; i <= N; i++) { const t = i / N; for (const [y, k] of [[y0, k0], [y1, k1]]) { const x = -15.4 - y * .25 + t * (30 + (y + 1) * 1.05), up = y > .5 ? Math.pow(Math.max(0, t - .7) / .3, 2) * (y > 1.3 ? 1.15 : .75) : 0; v.push(x, y + up, hw(t, k), x, y + up, -hw(t, k)); } }
    for (let i = 0; i < N; i++) { const a = i * 4, b = a + 4; ix.push(a, b, a + 2, b, b + 2, a + 2, a + 1, a + 3, b + 1, b + 1, a + 3, b + 3, a + 2, b + 2, a + 3, b + 2, b + 3, a + 3); } ix.push(0, 2, 1, 2, 3, 1);
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); g.setIndex(ix); const m = new THREE.Mesh(g.toNonIndexed(), mat); m.geometry.computeVertexNormals(); m.castShadow = m.receiveShadow = true; return m; };
  const skin = n => { const c = document.createElement('canvas'); c.width = 128; c.height = 64; const g = c.getContext('2d'); g.fillStyle = '#f3f3f3'; g.fillRect(0, 0, 128, 64);
    for (let i = 0; i < n; i++) { g.fillStyle = '#c2c2c2'; g.fillRect(i * 128 / n, 0, 128 / n * .35, 64); } g.strokeStyle = '#9c9c9c'; g.lineWidth = 7; g.strokeRect(0, 0, 128, 64); const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; t.anisotropy = 8; return new THREE.MeshStandardMaterial({map: t, roughness: .6}); };
  const S1 = skin(14), S2 = skin(6), navy = std('#12225c'), orange = std('#ff6a1a'), red = std('#d8391c'), blue = std('#2446e8'), white = std('#f7f9ff'), glass = std('#16306e', {roughness: .2}), deck = std('#8a99b8');
  const makeShip = n => { const g = new THREE.Group(), box = (w, h, d, x, y, z, m) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); b.castShadow = b.receiveShadow = true; g.add(b); return b; };
    g.add(loft(-1.4, .05, .7, .95, orange), loft(.05, .95, .95, 1, navy), loft(.95, 1.42, 1, 1.05, white));
    box(25.4, .1, 3.9, -2.2, 1.4, 0, deck); box(3, .1, 2.4, 11.8, 1.42, 0, deck);
    // bridge at the bow, twin funnels at the stern
    box(2.5, 1.3, 2.9, 11.5, 2.1, 0, white); box(3.1, 1.15, 3.7, 11.6, 3.3, 0, white); box(3.16, .5, 3.76, 11.6, 3.4, 0, glass); box(3.5, .12, 4.2, 11.6, 3.93, 0, navy);
    for (const z of [2, -2]) { box(3.4, .07, .07, 11.6, 4.75, z, white); box(3.4, .05, .05, 11.6, 4.4, z, white); for (const x of [9.95, 11.05, 12.15, 13.25]) box(.07, .8, .07, x, 4.36, z, white); } box(.07, .07, 4, 13.28, 4.75, 0, white); box(.05, .05, 4, 13.28, 4.4, 0, white);
    // the ship's wheel
    const wood = std('#9a5527', {roughness: .5}), brass = std('#ffc21a', {roughness: .35}); box(.34, .75, .5, 12.55, 4.36, 0, navy); box(.5, .1, .7, 12.55, 4.76, 0, wood); const wheel = new THREE.Group(); wheel.position.set(12.24, 5, 0); g.add(wheel); box(.4, .14, .14, 12.4, 5, 0, brass);
    { const rim = new THREE.Mesh(new THREE.TorusGeometry(.5, .06, 10, 30), wood); rim.rotation.y = Math.PI / 2; const hub = new THREE.Mesh(new THREE.SphereGeometry(.13, 12, 10), brass); wheel.add(rim, hub); for (let k = 0; k < 4; k++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(.032, .032, 1.5, 8), wood); b.rotation.x = k * Math.PI / 4; wheel.add(b); } wheel.traverse(m => m.castShadow = true); }
    box(1.5, 1.1, 3.4, -14, 2, 0, white); for (const z of [.85, -.85]) { box(.9, 1.9, .8, -14, 3.4, z, orange); box(.94, .32, .84, -14, 4.1, z, navy); }
    box(.12, 2.3, .12, 13, 5.1, -1.7, navy); const radar = box(.14, .2, 1.5, 13, 6.3, -1.7, white); box(.12, 1.5, .12, 15.2, 3.1, 0, navy);
    const mesh = new THREE.InstancedMesh(new THREE.BoxGeometry(1.17, .61, .8), [S2, S2, S1, S1, S1, S1], TOTAL); mesh.castShadow = mesh.receiveShadow = true; mesh.frustumCulled = false; g.add(mesh); scene.add(g);
    const items = []; for (let y = 0; y < NY; y++) for (let x = 0; x < NX; x++) for (let z = 0; z < NZ; z++) items.push({cx: x, cy: y, cz: z, x: (x - (NX - 1) / 2) * SX - 2.2, y: DECK + .31 + y * SY, z: (z - (NZ - 1) / 2) * SZ, c: 0, shade: .84 + ((x * 31 + y * 17 + z * 11) % 23) / 80, an: null, h: 0});
    return {g, mesh, items, radar, wheel, on: n == 0, x: 0, z: 0, y: 0, pitch: 0, roll: 0, n}; };
  const ships = [makeShip(0), makeShip(1)];

  // buoys, clouds, gulls and rain
  const buoys = [[27, 10], [48, -13], [70, 14], [96, -9]].map(([x, z]) => { const g = new THREE.Group(), a = new THREE.Mesh(new THREE.CylinderGeometry(.75, .9, .7, 10), orange), b = new THREE.Mesh(new THREE.CylinderGeometry(.12, .5, 1.7, 8), white), c = new THREE.Mesh(new THREE.SphereGeometry(.26, 10, 8), orange); a.position.y = .2; b.position.y = 1.3; c.position.y = 2.3; g.add(a, b, c); g.position.set(x, 0, z); scene.add(g); return g; });
  const puff = new THREE.IcosahedronGeometry(1, 1), cloudMat = new THREE.MeshStandardMaterial({color: '#ffffff', roughness: 1, flatShading: true, fog: false, emissive: '#a9c4e2', emissiveIntensity: .35});
  const clouds = [[-34, 9, -62, 1.5], [6, 11, -74, 1.9], [34, 8, -60, 1.3], [66, 11, -72, 2]].map(([x, y, z, s]) => { const g = new THREE.Group(); [[0, 0, 1.5], [1.7, -.25, 1.1], [-1.8, -.3, 1.2], [.7, .7, 1], [3, -.5, .7]].forEach(([a, b, r]) => { const m = new THREE.Mesh(puff, cloudMat); m.position.set(a, b, 0); m.scale.set(r, r * .75, r); g.add(m); }); g.position.set(x, y, z); g.scale.setScalar(s); scene.add(g); return g; });
  const wing = new THREE.BufferGeometry(); wing.setAttribute('position', new THREE.Float32BufferAttribute([0, 0, -.16, 0, 0, .18, 1.05, 0, .1], 3)); wing.computeVertexNormals();
  const gullMat = new THREE.MeshBasicMaterial({color: '#ffffff', side: THREE.DoubleSide}), gulls = Array.from({length: 6}, (_, i) => { const g = new THREE.Group(), l = new THREE.Mesh(wing, gullMat), r = new THREE.Mesh(wing, gullMat); r.scale.x = -1; g.add(l, r); g.userData = {l, r, p: i * 1.7}; scene.add(g); return g; });
  const RN = 420, rp = new Float32Array(RN * 6), rs = Array.from({length: RN}, () => [Math.random() * 70 - 35, Math.random() * 26, Math.random() * 50 - 26, 24 + Math.random() * 10]);
  const rain = new THREE.LineSegments(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({color: '#eef5ff', transparent: true, opacity: 0, fog: false})); rain.geometry.setAttribute('position', new THREE.BufferAttribute(rp, 3)); rain.frustumCulled = false; scene.add(rain);

  const RED = C('#d81420'), GREEN = C('#0fa873');
  const at = (s, f) => q.push({t: T + s, f}), ease = p => p < .5 ? 4 * p * p * p : 1 - Math.pow(-2 * p + 2, 3) / 2;
  const tween = (get, set, to, dur) => tw.push({a: get(), set, to, t: T, dur});
  const m = new THREE.Matrix4(), v = new THREE.Vector3(), sc = new THREE.Vector3(), Q = new THREE.Quaternion(), E = new THREE.Euler(), col = new THREE.Color(), base = () => narrow ? -.98 : -.36;
  const pose = (s, dt) => {
    const g = s.g; g.visible = s.on; U.uS.value[s.n].set(s.on ? s.x : 900, s.z, Math.cos(base() + helm), Math.sin(base() + helm)); if (!s.on) return 0;
    const a = base() + helm, cx = Math.cos(a), sx = Math.sin(a), P = (l, w) => wave(s.x + l * cx + w * sx, s.z - l * sx + w * cx);
    const b = P(12, 0), st = P(-12, 0), p = P(0, 2.2), r = P(0, -2.2), k = Math.min(1, dt * 3.2);
    s.y += ((b + st + p + r) / 4 - s.y) * k; s.pitch += (Math.atan2(b - st, 24) * .9 - s.pitch) * k; s.roll += ((r - p) * .12 - helmV * .5 - s.roll) * k;
    g.position.set(s.x, s.y + .1, s.z); g.rotation.set(0, 0, 0); g.rotation.order = 'YZX'; g.rotation.y = a; g.rotation.z = s.pitch; g.rotation.x = -s.roll; s.radar.rotation.y = T * 2.2; s.wheel.rotation.x = helm * 6 + Math.sin(T * .7) * .12;
    let up = 0; s.items.forEach((i, n) => { let k = 1, ok = true, hotC = -1; v.set(i.x, i.y, i.z); Q.identity(); const an = i.an;
      if (an) { const p = (T - an.t) / an.dur, e = T - an.t;
        if (an.k == 'swap' && p > 0) { if (p > .5 && !an.done) { i.c = an.c; an.done = 1; } k = Math.abs(1 - 2 * Math.min(1, p)); k = Math.max(.02, 1 - (1 - k) * (1 - k)); v.y += Math.sin(Math.min(1, p) * Math.PI) * .25; }
        if (an.k == 'drop') { if (p < 0) { k = 0; ok = false; } else if (p < 1) v.y += Math.pow(1 - p, 2) * 13; }
        if (an.k == 'sea') { ok = false; if (e < 1.05) { const t = e / 1.05; an.p.lerpVectors(an.a, an.f, t); an.p.y = an.a.y + (seaY(s, an.f.x, an.f.z) - an.a.y) * t + Math.sin(t * Math.PI) * 2.2; Q.setFromEuler(E.set(an.s * t * 5, t * 2, t * 4)); }
          else { if (!an.wet) { an.wet = 1; wet(s, an.f.x, an.f.z); } if (!an.held) { an.p.copy(an.f); an.p.y = seaY(s, an.f.x, an.f.z) + .05; Q.setFromEuler(E.set(Math.sin(T * 2) * .25, .4, Math.sin(T * 1.6 + 1) * .22)); } } v.copy(an.p); }
        if (an.k == 'fault') { const f = Math.min(1, e / 2.5); hotC = .45 + .45 * Math.sin(T * 14); k = 1 + f * .3 + Math.sin(T * 30) * .04; v.x += Math.sin(T * 71) * .05 * f; v.z += Math.sin(T * 83) * .05 * f; v.y += .34 * f + Math.abs(Math.sin(T * 41)) * .12 * f; v.z += .2 * f; Q.setFromEuler(E.set(Math.sin(T * 57) * .05 * f, 0, Math.sin(T * 63) * .05 * f)); if (T - lastPuff > .22) { lastPuff = T; const b = smoke[sn++ % smoke.length]; b.t = T; b.at.set(i.x, i.y + .4, i.z); } }
        if (p >= 1) i.an = null; }
      i.h += ((hot === i ? 1 : 0) - i.h) * .2; v.y += i.h * .3; if (ok && s.n == active) up++; if (k < .001) { k = .0001; v.y = -300; }
      sc.setScalar(k); m.compose(v, Q, sc); s.mesh.setMatrixAt(n, m); col.copy(lin[i.c]).multiplyScalar(i.shade + i.h * .3); if (hotC >= 0) col.lerp(RED, hotC); if (i.glow > 0) { col.lerp(GREEN, i.glow); i.glow -= dt * .6; } s.mesh.setColorAt(n, col); });
    s.mesh.instanceMatrix.needsUpdate = true; s.mesh.instanceColor.needsUpdate = true; return up; };
  let helmV = 0;
  // ---- crew: me and the git cat. Positions are in the ship's own space, forward is +x ----
  const TOP = DECK + NY * SY, HOME = [11.62, 3.99, 0], jobs = [], V = (x, y, z) => new THREE.Vector3(x, y, z);
  const part = (to, geo, mat, x, y, z) => { const b = new THREE.Mesh(geo, mat); b.position.set(x, y, z); b.castShadow = true; to.add(b); return b; }, B = (w, h, d) => new THREE.BoxGeometry(w, h, d), ball = r => new THREE.SphereGeometry(r, 14, 10);
  const pivot = (to, x, y, z) => { const g = new THREE.Group(); g.position.set(x, y, z); to.add(g); return g; };
  const bubble = (to, y) => { const c = document.createElement('canvas'); c.width = 1024; c.height = 150; const g = c.getContext('2d'), t = new THREE.CanvasTexture(c), s = new THREE.Sprite(new THREE.SpriteMaterial({map: t, transparent: true, depthTest: false, fog: false, toneMapped: false})); t.encoding = THREE.sRGBEncoding; s.renderOrder = 9; s.position.y = y; s.visible = false; to.add(s);
    return {s, until: 0, set(text, secs = 2.4) { g.clearRect(0, 0, 1024, 150); g.font = '600 58px Archivo,system-ui,sans-serif'; const w = Math.min(1000, g.measureText(text).width + 70), x = 512 - w / 2; g.fillStyle = '#ffffff'; g.beginPath(); g.roundRect(x, 6, w, 104, 26); g.fill(); g.beginPath(); g.moveTo(488, 108); g.lineTo(536, 108); g.lineTo(512, 142); g.fill(); g.fillStyle = '#0d1a45'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 512, 60, 940); t.needsUpdate = true; this.until = T + secs; }}; };
  const me = (() => { const g = new THREE.Group(), body = pivot(g, 0, 0, 0), shirt = std('#efe6d2'), skinM = std('#8a5434'), hair = std('#17120f'), pants = std('#23283a'), tie = std('#1f4a36'), belt = std('#120d0a');
    const leg = z => { const p = pivot(body, 0, .62, z); part(p, B(.19, .6, .19), pants, 0, -.3, 0); part(p, B(.3, .1, .2), belt, .05, -.59, 0); return p; }, arm = z => { const p = pivot(body, 0, 1.2, z); part(p, B(.17, .3, .17), shirt, 0, -.13, 0); part(p, B(.13, .3, .13), skinM, 0, -.42, 0); return p; };
    const L = leg(.13), R = leg(-.13), AL = arm(.35), AR = arm(-.35); part(body, B(.3, .62, .54), shirt, 0, .95, 0); part(body, B(.31, .08, .55), belt, 0, .66, 0); part(body, B(.03, .46, .1), tie, .16, 1, 0); part(body, B(.05, .08, .13), tie, .16, 1.22, 0);
    part(body, B(.16, .12, .16), skinM, 0, 1.3, 0); const h = part(body, ball(.22), skinM, 0, 1.52, 0); h.scale.set(1, 1.12, .92); const top = part(body, ball(.24), hair, -.04, 1.62, 0); top.scale.set(1.02, .86, 1.02); part(body, ball(.15), hair, -.16, 1.42, 0); part(body, ball(.12), hair, .1, 1.74, .06); part(body, B(.04, .035, .16), hair, .215, 1.455, 0); part(body, ball(.028), belt, .205, 1.56, .08); part(body, ball(.028), belt, .205, 1.56, -.08);
    g.scale.setScalar(1.12); return {g, body, L, R, AL, AR, pos: V(...HOME), face: 0, mode: 'idle', seq: [], job: null, say: bubble(g, 2.45), n: 0}; })();
  const cat = (() => { const g = new THREE.Group(), fur = std('#454b5e', {roughness: .85}), sock = std('#ffffff', {roughness: .85}), nose = std('#1a1d29'), eye = std('#8fe0a8', {roughness: .3}), body = pivot(g, 0, 0, 0);
    const trunk = part(body, new THREE.CapsuleGeometry(.155, .3, 6, 14), fur, 0, .35, 0); trunk.rotation.z = Math.PI / 2; part(body, ball(.115), sock, .2, .31, 0);
    const head = pivot(body, .36, .56, 0); part(head, ball(.2), fur, 0, 0, 0).scale.set(.92, .9, 1.08); part(head, ball(.09), sock, .13, -.06, 0).scale.set(.8, .75, 1.25); part(head, ball(.022), nose, .205, -.025, 0);
    for (const z of [.1, -.1]) { const e = part(head, new THREE.ConeGeometry(.075, .14, 12), fur, -.02, .2, z * 1.1); e.rotation.x = z * 1.6; part(head, ball(.046), eye, .15, .045, z * .85); part(head, ball(.026), nose, .182, .045, z * .85); }
    const collar = part(body, new THREE.TorusGeometry(.13, .028, 8, 18), orange, .265, .45, 0); collar.rotation.y = Math.PI / 2; collar.rotation.x = -.5; part(body, ball(.045), std('#ffc21a'), .36, .355, 0);
    const legs = [[.17, .085], [.17, -.085], [-.17, .085], [-.17, -.085]].map(([x, z]) => { const p = pivot(body, x, .27, z); part(p, new THREE.CylinderGeometry(.042, .042, .2, 10), fur, 0, -.1, 0); part(p, ball(.055), sock, .015, -.22, 0); return p; });
    const tail = pivot(body, -.28, .4, 0); part(tail, new THREE.TubeGeometry(new THREE.CatmullRomCurve3([V(0, 0, 0), V(-.13, .08, 0), V(-.19, .25, 0), V(-.13, .42, 0), V(-.17, .56, 0)]), 18, .038, 8), fur, 0, 0, 0); part(tail, ball(.052), sock, -.17, .56, 0);
    g.scale.setScalar(1.45); return {g, body, head, legs, tail, pos: V(1.6, TOP, .5), to: V(2.4, TOP, .7), face: 0, rest: 0, hop: 9, seq: [], say: bubble(g, 1.35)}; })();
  ships[0].g.add(me.g, cat.g);
  const smoke = Array.from({length: 12}, () => { const p = new THREE.Mesh(puff, new THREE.MeshStandardMaterial({color: '#56607a', transparent: true, opacity: 0, roughness: 1, flatShading: true})); p.visible = false; ships[0].g.add(p); return {p, t: -9, at: V(0, 0, 0)}; }); let sn = 0, lastPuff = 0;
  const seaY = (s, x, z) => { const w = s.g.localToWorld(V(x, 0, z)); return wave(w.x, w.z) - s.g.position.y; };
  const wet = (s, x, z) => { const w = s.g.localToWorld(V(x, 0, z)); splash(w.x, w.z); };
  const seg = (dur, f, end, begin) => me.seq.push({dur, f, end, begin, t: null});
  const rush = () => jobs.length > 1 ? 1.75 : 1.15;
  const run_ = (x, y, z, held) => { let a; seg(() => Math.max(.12, Math.hypot(x - me.pos.x, z - me.pos.z) / (5.2 * rush())), p => { me.mode = held ? 'carry' : 'run'; me.pos.lerpVectors(a, V(x, y, z), p); if (held) held.an.p.copy(me.pos).add(V(0, 2.15, 0)); }, null, () => { a = me.pos.clone(); if (Math.hypot(x - a.x, z - a.z) > .05) me.face = Math.atan2(-(z - a.z), x - a.x); }); };
  const arc = (to, dur, high, mode, held, end) => { let a, b; seg(() => dur / rush(), p => { me.mode = mode; me.n = p; me.pos.lerpVectors(a, b, p); me.pos.y += Math.sin(p * Math.PI) * high; if (held) held.an.p.copy(me.pos).add(V(0, 2.15, 0)); }, end, () => { a = me.pos.clone(); b = to(); me.face = Math.atan2(-(b.z - a.z), b.x - a.x); }); };
  const leave = () => { if (me.pos.y > TOP + .3) arc(() => V(8.5, TOP, .6), .6, 1.1, 'lift'); };
  const rescue = i => { const an = i.an, s = an.s, S = crew(); leave();
    seg(() => .01, () => {}, () => { me.say.set(jobs.length ? 'I see it' : 'On it', 1.2); });
    run_(an.f.x, TOP, s * 1.5); arc(() => V(an.p.x, seaY(S, an.p.x, s * 3.4) - .4, s * 3.4), .8, 1.7, 'dive', null, () => wet(S, an.p.x, s * 3.4));
    { let a; seg(() => .75 / rush(), p => { me.mode = 'swim'; me.pos.set(an.p.x, seaY(S, an.p.x, s * 3.6) - .35, a + (s * 4 - a) * p); }, () => { me.say.set('Got it', 1.1); an.held = true; wet(S, an.p.x, s * 4); }, () => { a = me.pos.z; }); }
    arc(() => V(an.f.x, TOP, s * 1.6), .95, 1.5, 'lift', i); const side = i.cx > 0 ? -1.2 : 1.2; run_(i.x + side, TOP, i.z, i);
    { let a; seg(() => .4 / rush(), p => { me.mode = 'place'; me.face = side < 0 ? 0 : Math.PI; an.p.lerpVectors(a, V(i.x, i.y, i.z), p); an.level = p; }, () => { i.an = null; }, () => { a = an.p.clone(); }); } };
  const CAUSES = ['Memory held by the allocator. Capped it.', 'A config key was missing. Added it back.', 'Old logs had filled the disk. Cleared them.', 'CPU limit was too low. Raised it.']; let cause = 0;
  const inspect = i => { const side = i.cx > 0 ? -1.2 : 1.2; leave(); seg(() => .01, () => {}, () => me.say.set('That one looks bad', 1.6)); run_(i.x + side, TOP, i.z);
    seg(() => 1.7, () => { me.mode = 'kneel'; me.face = side < 0 ? 0 : Math.PI; }, () => me.say.set('Found it', 1.6), () => { me.say.set('Reading the logs', 1.7); say('I stop what I am doing and look inside before restarting anything.'); });
    seg(() => 1.1, () => { me.mode = 'kneel'; }, () => { i.an = null; i.glow = 1; say(CAUSES[cause++ % CAUSES.length] + ' Healthy again.'); }); };
  const crew = () => ships[active];
  const working = () => !!me.job || jobs.length > 0;
  const arms = (l, r, lx = 0, rx = 0) => { me.AL.rotation.set(lx, 0, l); me.AR.rotation.set(rx, 0, r); };
  const actCrew = dt => {
    if (!me.seq.length) { if (me.job) { me.job = null; if (!jobs.length && !busy && !still.matches) nextFault = T + 13; } const j = jobs.shift(); if (j) { me.job = j; j.k == 'rescue' ? rescue(j.i) : inspect(j.i); } else if (me.pos.distanceTo(V(...HOME)) > .3) { if (me.pos.y < TOP + .3) run_(8.5, TOP, .5); arc(() => V(...HOME), .6, 1.2, 'lift'); } }
    let left = dt; while (me.seq.length) { const s = me.seq[0]; if (s.t === null) { if (me.job && me.job.k == 'rescue' && !me.job.i.an.wet && me.seq.length < 7) break; s.t = 0; s.begin && s.begin(); s.d = s.dur(); } s.t += left; const p = Math.min(1, s.t / s.d); s.f(p); if (p < 1) break; left = 0; me.seq.shift(); s.end && s.end(); if (dt === 0) break; }
    if (!me.seq.length && !me.job) { me.mode = 'idle'; }
    const g = me.g, w = Math.sin(T * 13), a = me.mode; g.position.copy(me.pos); const hi = me.say.until > T; let face = a == 'idle' ? (hi ? -Math.PI / 2 - base() - helm : 0) : me.face, d = face - g.rotation.y; d = Math.atan2(Math.sin(d), Math.cos(d)); g.rotation.y += d * Math.min(1, dt * 12 || 1); me.body.rotation.set(0, 0, 0); me.body.position.set(0, 0, 0); me.L.rotation.z = me.R.rotation.z = 0;
    if (a == 'idle') { const t = Math.sin(helm * 6) * .28; hi ? arms(1.15, 2.7 + Math.sin(T * 9) * .3, -.9, -.15) : arms(1.5 + t, 1.5 - t, -.16, .16); me.body.position.y = Math.sin(T * 2) * .012; }
    if (a == 'run' || a == 'carry') { me.L.rotation.z = w * .85; me.R.rotation.z = -w * .85; me.body.rotation.z = -.14; me.body.position.y = Math.abs(w) * .06; a == 'run' ? arms(-w * .9, w * .9) : arms(3.05, 3.05); }
    if (a == 'dive') { me.body.rotation.z = .3 - me.n * 2.4; arms(2.95, 2.95); }
    if (a == 'swim') { me.body.rotation.z = -1.35; me.body.position.y = .35; arms(1.6 + w * 1.3, 1.6 - w * 1.3); me.L.rotation.z = w * .5; me.R.rotation.z = -w * .5; }
    if (a == 'lift') { arms(3.05, 3.05); me.L.rotation.z = .5; me.R.rotation.z = -.4; }
    if (a == 'place') arms(1.5, 1.5);
    if (a == 'kneel') { me.body.position.y = -.26; me.L.rotation.z = 1.35; me.R.rotation.z = -.9; me.body.rotation.z = -.25; arms(1.1 + Math.sin(T * 16) * .12, 1.1 - Math.sin(T * 16) * .12); }
    // cat: wander, sit, look around
    const c = cat; c.hop += dt; if (c.seq.length) { const s = c.seq[0]; s.t += dt; const p = Math.min(1, s.t / 1); c.pos.lerpVectors(s.a, s.b, p); c.pos.y += Math.sin(p * Math.PI) * 2.6; if (p >= 1) { c.seq = []; c.to.copy(c.pos); } }
    else { const dx = c.to.x - c.pos.x, dz = c.to.z - c.pos.z, l = Math.hypot(dx, dz); if (l > .06) { const v = Math.min(l, dt * (storm > .4 || cat.scared > T ? 3.6 : 1.25)); c.pos.x += dx / l * v; c.pos.z += dz / l * v; c.face = Math.atan2(-dz, dx); c.rest = 1.5 + Math.random() * 3; } else if ((c.rest -= dt) < 0) { c.to.set(Math.random() * 14 - 9.5, TOP, Math.random() * 2.4 - 1.2); if (me.say.until < T && Math.random() < .4) c.say.set(['git status', 'git purr', 'nothing to commit', 'git stash fish'][Math.random() * 4 | 0], 2.2); }
      c.walk = l > .06; c.pos.y = TOP; }
    const h = c.hop < .6 ? Math.sin(c.hop / .6 * Math.PI) : 0; c.g.position.copy(c.pos); c.g.position.y += h * 1.1; let e = c.face - c.g.rotation.y; e = Math.atan2(Math.sin(e), Math.cos(e)); c.g.rotation.y += e * Math.min(1, dt * 7); c.body.rotation.y = h * 6.28; const cw = c.walk ? Math.sin(T * 10) * .6 : 0; c.legs.forEach((l, i) => l.rotation.z = (i == 0 || i == 3 ? cw : -cw)); c.tail.rotation.z = Math.sin(T * 2.6) * .22 + .12; c.tail.rotation.x = Math.sin(T * 1.9) * .25; c.head.rotation.y = c.walk ? 0 : Math.sin(T * .9) * .7;
    for (const [n, o] of [me, cat].entries()) { const e = still.matches ? 9 : (T - 3.3 - n * .5) / .55; o.g.visible = e > 0; const k = Math.max(.01, Math.min(1, e)); o.body.scale.setScalar(k < 1 ? k * (1 + Math.sin(k * Math.PI) * .25) : 1); }
    for (const o of [me, cat]) { o.say.s.visible = o.say.until > T; const k = narrow ? 1.15 : 1.25; o.say.s.scale.set(6.8 * k / o.g.scale.x, k / o.g.scale.x, 1); }
    const leap = whale.on && T - whale.t > 2.6 && T - whale.t < 6.6 && !working(), near = working(), dip = near && !!me.job && me.job.k == 'rescue' && !['lift', 'carry', 'place'].includes(me.mode), wx = me.pos.x * Math.cos(base() + helm) + me.pos.z * Math.sin(base() + helm); focus += ((near ? (narrow ? .82 : dip ? .74 : .62) : leap ? 1.16 : 1) - focus) * Math.min(1, dt * 1.8); fy += ((near ? (dip ? .1 : 2.4) : leap ? 1.1 : 0) - fy) * Math.min(1, dt * 1.8); fx += ((near ? wx * .8 : 0) - fx) * Math.min(1, dt * 1.8);
    for (const s of smoke) { const p = (T - s.t) / 1.5; s.p.visible = p < 1; if (p < 1) { s.p.position.copy(s.at); s.p.position.y += p * 2.2; s.p.position.x -= p * 1.3; s.p.scale.setScalar(.12 + p * .5); s.p.material.opacity = (1 - p) * .65; } }
  };
  // ---- whale: surfaces, spouts, then leaps ----
  const whale = (() => { const g = new THREE.Group(), pts = [[-4.2, .05], [-3.6, .24], [-2.6, .5], [-1.4, .92], [0, 1.3], [1.3, 1.45], [2.5, 1.32], [3.4, .95], [3.95, .5], [4.12, .02]].map(([y, x]) => new THREE.Vector2(x, y));
    const geo = new THREE.LatheGeometry(new THREE.SplineCurve(pts).getPoints(34).map(v => new THREE.Vector2(Math.max(.001, v.x), v.y)), 30); geo.rotateZ(-Math.PI / 2); const P = geo.attributes.position, c = new Float32Array(P.count * 3), back = C('#27407f'), belly = C('#e9f1fb'), k = new THREE.Color();
    for (let i = 0; i < P.count; i++) { const x = P.getX(i), y = P.getY(i); k.copy(y < -.5 - Math.max(0, -x) * .12 && x > -2.6 ? belly : back); k.toArray(c, i * 3); P.setY(i, y * .92 + (x < -1 ? (x + 1) * (x + 1) * .07 : 0)); } geo.setAttribute('color', new THREE.BufferAttribute(c, 3)); geo.computeVertexNormals();
    const body = part(g, geo, new THREE.MeshStandardMaterial({vertexColors: true, roughness: .45, side: THREE.DoubleSide}), 0, 0, 0), dark = std('#27407f', {roughness: .45}); const tail = pivot(g, -4, .62, 0), fins = [];
    for (const z of [1, -1]) { const f = part(tail, ball(1), dark, -.55, .05, z * .85); f.scale.set(.5, .09, 1.05); f.rotation.y = z * .5; const w = pivot(g, 1.3, -.55, z * 1.15), q = part(w, ball(1), dark, -.35, -.1, z * .75); q.scale.set(.42, .09, 1); q.rotation.y = z * .55; fins.push(w); part(g, ball(.13), std('#ffffff'), 2.75, .05, z * 1.08); part(g, ball(.085), std('#0b1330'), 2.82, .06, z * 1.15); }
    g.scale.setScalar(1.25); g.visible = false; scene.add(g); return {g, tail, fins, t: -99, on: false, body}; })();
  const drops = Array.from({length: 26}, () => { const m = new THREE.Mesh(ball(.16), new THREE.MeshStandardMaterial({color: '#f4faff', roughness: .4})); m.visible = false; scene.add(m); return {m, t: -9, p: V(0, 0, 0), v: V(0, 0, 0)}; }); let dn = 0;
  const spray = (x, y, z, n, up, wide) => { for (let i = 0; i < n; i++) { const d = drops[dn++ % drops.length]; d.t = T + i * .025; d.p.set(x, y, z); const a = Math.random() * 6.28; d.v.set(Math.cos(a) * wide * Math.random(), up * (.7 + Math.random() * .4), Math.sin(a) * wide * Math.random()); } };
  let nextWhale = 11; const WZ = -13;
  const callWhale = () => { if (whale.on) return false; Object.assign(whale, {on: true, t: T, s1: 0, s2: 0, s3: 0, s4: 0}); return true; };
  const actWhale = dt => {
    for (const d of drops) { const e = T - d.t; d.m.visible = e > 0 && e < 1.5; if (d.m.visible) { d.m.position.copy(d.p).addScaledVector(d.v, e); d.m.position.y -= 4.6 * e * e; d.m.scale.setScalar(1.15 - e * .55); if (d.m.position.y < wave(d.m.position.x, d.m.position.z) - .3) d.m.visible = false; } }
    const w = whale; w.g.visible = w.on; if (!w.on) return; const e = T - w.t, g = w.g, x0 = narrow ? -9 : -15, span = narrow ? .6 : 1;
    w.tail.rotation.z = Math.sin(T * 5) * .4; w.fins.forEach((f, i) => f.rotation.x = Math.sin(T * 4) * .3 * (i ? -1 : 1));
    if (e < 3.4) { const x = x0 + e * 2.2 * span, up = Math.min(1, e / 1.1) * Math.min(1, (3.4 - e) / .7); g.position.set(x, wave(x, WZ) - 2.4 + up * 2.3, WZ); g.rotation.set(0, .12, e > 2.7 ? -(e - 2.7) * .7 : .06); if (e > 1.2 && !w.s1) { w.s1 = 1; splash(x, WZ); if (!busy && !working()) { say('A whale! It just came to see how the deploy is going.'); me.say.set('Look, a whale', 2.2); } cat.say.set('git fish?', 2.2); cat.to.set(cat.pos.x, TOP, -1.2); } if (e > 1.25 && w.s1 < 7 && T - (w.sp || 0) > .13) { w.sp = T; w.s1++; spray(x + 2.6, g.position.y + 1.7, WZ, 4, 7.2, 1.3); } }
    else if (e < 6.5) { const p = (e - 3.4) / 3.1, x = x0 + (6 + p * 13) * span; g.position.set(x, -3.6 + Math.sin(p * Math.PI) * 8.4, WZ); g.rotation.set(Math.sin(p * Math.PI) * .5, .12, 1.05 - p * 2.15); if (p > .1 && !w.s2) { w.s2 = 1; splash(x + 1, WZ); spray(x + 1, .3, WZ, 12, 6.5, 3.4); } if (p > .84 && !w.s3) { w.s3 = 1; splash(x + 2, WZ); splash(x + 3.5, WZ + 1); spray(x + 2.5, .3, WZ, 14, 8.5, 4.4); } }
    else if (e > 7.6) { w.on = false; nextWhale = T + 32; } else g.position.y = -9; };
  let slow = 0, quality = 1; let nextFault = 12, focus = 1, fx = 0, fy = 0;
  const fault = () => { const free = crew().items.filter(i => i.cy == NY - 1 && !i.an && i.cx > 0 && i.cx < NX - 1 && i.cz == NZ - 1); if (!free.length) return; const i = free[Math.random() * free.length | 0]; i.an = {k: 'fault', t: T, dur: 1e9}; jobs.push({k: 'inspect', i}); if (Math.hypot(cat.pos.x - i.x, cat.pos.z - i.z) < 3.4) { cat.to.set(i.x > 0 ? i.x - 5 : i.x + 5, TOP, -1.2); cat.scared = T + 3; cat.say.set('git reset!', 1.6); } say('A container is shaking and heating up. I am on my way.'); };
  const step = dt => {
    T += dt; for (const j of q.filter(j => j.t <= T)) { q.splice(q.indexOf(j), 1); j.f(); }
    tw = tw.filter(k => { const p = Math.min(1, (T - k.t) / k.dur); k.set(k.a + (k.to - k.a) * ease(p)); return p < 1; });
    const h0 = helm; helm += (helmTo - helm) * Math.min(1, dt * 1.6); helmV = dt ? (helm - h0) / dt : 0; storm += (stormTo - storm) * Math.min(1, dt * 1.3); amp = 1 + storm * 1.7;
    const a = base() + helm, vx = Math.cos(a) * 5 * dt, vz = -Math.sin(a) * 5 * dt; off.x += vx; off.z += vz;
    U.uT.value = T; U.uA.value = amp; U.uO.value.set(off.x, off.z);
    for (const b of buoys) { const p = b.position; p.x -= vx; p.z -= vz; if (p.x < -60) { p.x += 125; p.z = (Math.random() < .5 ? -1 : 1) * (9 + Math.random() * 9); } if (p.z > 24) p.z -= 46; if (p.z < -34) p.z += 46;
      for (const s of ships) if (s.on) { const dx = p.x - s.x, dz = p.z - s.z, l = dx * Math.cos(a) - dz * Math.sin(a), w = dx * Math.sin(a) + dz * Math.cos(a); if (Math.abs(l) < 18 && Math.abs(w) < 3.9) { const push = (w < 0 ? -1 : 1) * 3.9 - w; p.x += push * Math.sin(a) * .3; p.z += push * Math.cos(a) * .3; } }
      p.y = wave(p.x, p.z) - .1; b.rotation.z = Math.sin(T * 1.4 + p.z) * .16 * amp; }
    for (const c of clouds) { c.position.x -= dt * .9; if (c.position.x < -72) c.position.x += 140; }
    gulls.forEach(g => { const u = g.userData, w = T * .32 + u.p, f = Math.sin(T * 7 + u.p * 3) * .5 + .1; g.position.set(Math.cos(w) * (13 + u.p), 7.6 + Math.sin(T * .6 + u.p) * 1.4 + u.p * .3, Math.sin(w) * 9 - 6); g.rotation.y = -w; u.l.rotation.z = f; u.r.rotation.z = -f; g.visible = storm < .5; });
    rain.material.opacity = storm * .6; rain.visible = storm > .02; if (rain.visible) { rs.forEach((r, i) => { r[1] -= r[3] * dt; if (r[1] < -2) r[1] += 28; rp.set([r[0], r[1], r[2], r[0] + .25, r[1] + 1.1, r[2]], i * 6); }); rain.geometry.attributes.position.needsUpdate = true; }
    sky.copy(SKY[0]).lerp(SKY[1], storm); scene.fog.color.copy(sky); scene.fog.far = 128 - storm * 34; hemi.intensity = .8 - storm * .22; sun.intensity = 1.25 - storm * .75; cloudMat.color.setScalar(1 - storm * .35); onsky('#' + sky.getHexString());
    if (T > nextFault && !busy && !working() && !still.matches && seen) { nextFault = T + 1e6; fault(); }
    const n = ships.map(s => pose(s, dt || 1))[active]; actCrew(dt); if (T > nextWhale && !busy && !working() && !whale.on && !still.matches && seen) callWhale(); actWhale(dt); const t = `${n} of ${TOTAL} containers running`; if (t != shown) count.textContent = shown = t; };
  const draw = () => { const a = cam.aspect, f = Math.tan(cam.fov * Math.PI / 360), d = Math.max((narrow ? 25 : 35.5) / 2 / (f * a), (narrow ? 15 : 14.4) / 2 / f) * zoom * focus + 4; const cx = fx + (narrow ? 1.6 * focus : 0); cam.position.set(cx, d * .27 + 1.5, d * .96); cam.lookAt(cx, (narrow ? .2 : .2) + fy, 0); gl.render(scene, cam); };
  const frame = t => { raf = 0; const dt = Math.min(.05, Math.max(0, (t - last) / 1000)); slow = slow * .95 + (t - last) * .05; last = t; step(dt); draw(); if (T > 1.5 && slow > 23 && quality > .5) { quality *= .75; slow = 0; gl.setPixelRatio(Math.max(.75, Math.min(1.75, devicePixelRatio || 1) * quality)); gl.setSize(canvas.clientWidth, canvas.clientHeight, false); } run(); };
  const run = () => { if (!paused && seen && !raf && !still.matches) raf = requestAnimationFrame(frame); };
  const go = () => { if (still.matches) { for (let i = 0; i < 4000 && (q.length || tw.length || ships.some(s => s.on && s.items.some(i => i.an)) || storm > .02 || working() || whale.on); i++) step(.033); draw(); } else { if (paused) api.pause(false); last = performance.now(); run(); } };

  const cur = () => crew().items[0].c;
  const toss = i => { const o = crew().items.find(o => o.cx == i.cx && o.cz == i.cz && o.cy == NY - 1); if (!o || o.an || jobs.length > 7) return false; const s = 1; o.an = {k: 'sea', t: T, dur: 1e9, s, a: V(o.x, o.y, o.z), p: V(o.x, o.y, o.z), f: V(Math.max(-10.5, Math.min(7, o.x + Math.random() * 1.6 - .8)), 0, s * 5)}; jobs.push({k: 'rescue', i: o}); return true; };
  const sweep = (list, c, gap) => { list.sort((a, b) => b.cx - a.cx || a.cz - b.cz || b.cy - a.cy).forEach((i, n) => at(n * gap, () => i.an = {k: 'swap', t: T, dur: .55, c})); return list.length * gap + .7; };
  let waiting = null; const begin = name => { if (!busy && working() && name) { say('Let me finish with this container first. Yours is next.'); if (!waiting) { const c = () => working() ? at(.2, c) : (() => { const n = waiting; waiting = null; api[n](); })(); at(.2, c); } waiting = name; go(); return false; } if (busy) { say('One thing at a time. This one is still going.'); return false; } busy = true; hot = null; return true; };
  const finish = (s, t) => at(s, () => { busy = false; say(t); });
  const api = {
    rolling() { if (!begin('rolling')) return; say('Rolling update: containers are swapped a few at a time while the ship keeps sailing.'); finish(sweep([...crew().items], cur() == 1 ? 0 : 1, .018), 'Every container now runs the new version. The ship never stopped.'); go(); },
    canary() { if (!begin('canary')) return; const c = cur() == 1 ? 0 : 1, all = crew().items, first = all.filter(i => i.cx == NX - 1), rest = all.filter(i => !first.includes(i));
      say(`Canary: ${first.length} of ${TOTAL} containers at the bow get the new version first.`); sweep(first, c, .08); at(2.4, () => say('Watching errors and response times before going further.')); at(4.2, () => { say('It looks healthy, so the rest follow.'); finish(sweep(rest, c, .013), 'Done. The canary became the release.'); }); go(); },
    bluegreen() { if (!begin('bluegreen')) return; const A = crew(), B = ships[1 - active], c = cur() == 2 ? 3 : 2; B.items.forEach(i => { i.c = c; i.an = null; }); B.on = true; B.x = narrow ? -18 : -56; B.z = narrow ? -40 : -10.5; B.y = 0;
      say('Blue/green: a second ship with the new version comes alongside. Customers are still on the first.'); tween(() => B.x, x => B.x = x, narrow ? 7 : 3, 3); if (narrow) tween(() => B.z, z => B.z = z, -9, 3); tween(() => zoom, z => zoom = z, 1.3, 2);
      at(3.6, () => { say('It passed its checks. All traffic switches at once.'); active = B.n; for (const o of [me, cat]) { const w = A.g.localToWorld(o.pos.clone()); B.g.add(o.g); B.g.updateMatrixWorld(); o.pos.copy(B.g.worldToLocal(w)); } smoke.forEach(k => B.g.add(k.p)); me.say.set('Switching ships', 1.6); arc(() => V(...HOME), 1.15, 3, 'lift'); cat.seq = [{t: 0, a: cat.pos.clone(), b: V(2, TOP, -.6)}]; tween(() => B.x, x => B.x = x, 0, 2.4); tween(() => B.z, z => B.z = z, 0, 2.4); tween(() => A.x, x => A.x = x, narrow ? -8 : -18, 2.2); tween(() => A.z, z => A.z = z, narrow ? 34 : 30, 2.2); tween(() => zoom, z => zoom = z, 1, 2.4); });
      at(6.2, () => { A.on = false; A.x = A.z = 0; }); finish(6.3, 'Switched. The old version is ready to take over again if needed.'); go(); },
    storm() { if (!begin('storm')) return; stormTo = 1; say('Storm coming in. Hold on.'); for (let n = 0; n < 5; n++) at(2 + n * .45, () => { for (let k = 0; k < 9 && !toss(crew().items[Math.random() * TOTAL | 0]); k++); });
      at(3.4, () => say('Containers overboard. I am going in after them, one at a time.')); at(8.5, () => { stormTo = 0; }); const done = () => working() ? at(.3, done) : (busy = false, nextFault = T + 14, say('All 216 containers are back aboard.')); at(9, done); go(); },
    whale() { say(callWhale() ? 'Something big is moving under the water.' : 'It is already here. Look behind the ship.'); go(); },
    faulty() { if (busy) return say('One thing at a time. This one is still going.'); if (jobs.length < 5) fault(); go(); },
    pause(p) { paused = p; api.onpause && api.onpause(p); if (!p) { last = performance.now(); run(); } }, get paused() { return paused; }, get busy() { return busy || working(); }, get crew() { return {me, cat, jobs}; }, toss: n => toss(ships[active].items[n]), step, draw, steer(x) { helmTo = x; } };

  const ray = new THREE.Raycaster(), pt = new THREE.Vector2(), aim = e => { const r = canvas.getBoundingClientRect(); pt.set((e.clientX - r.left) / r.width * 2 - 1, 1 - (e.clientY - r.top) / r.height * 2); ray.setFromCamera(pt, cam); };
  let down = null;
  canvas.addEventListener('pointerdown', e => down = {x: e.clientX, y: e.clientY, h: helmTo});
  canvas.addEventListener('pointermove', e => { aim(e); if (e.pointerType == 'touch') { if (down) helmTo = Math.max(-.6, Math.min(.6, down.h - (e.clientX - down.x) * .005)); return; } helmTo = -pt.x * .42; const h = !busy && ray.intersectObject(crew().mesh)[0]; const i = h && crew().items[h.instanceId]; hot = i ? crew().items.filter(o => o.cx == i.cx && o.cz == i.cz).pop() : null; canvas.style.cursor = 'pointer'; });
  canvas.addEventListener('pointerup', e => { if (!down || Math.hypot(e.clientX - down.x, e.clientY - down.y) > 8) { down = null; return; } down = null; aim(e); if (ray.intersectObject(cat.g, true).some(x => x.object.type == 'Mesh')) { cat.hop = 0; cat.say.set(['git commit -m "nap"', 'git push --paws', 'git blame the dog'][Math.random() * 3 | 0], 2.6); return go(); } if (whale.on && ray.intersectObject(whale.g, true).length) { spray(whale.g.position.x + 2.6, whale.g.position.y + 1.7, WZ, 14, 8, 1.8); say('The whale approves.'); return go(); } if (ray.intersectObject(me.g, true).some(x => x.object.type == 'Mesh')) { me.say.set('Hi, I am Pradeep', 2.6); return go(); } const h = ray.intersectObject(crew().mesh)[0];
    if (h) { if (busy) return say('Let this finish first.'); if (toss(crew().items[h.instanceId])) { hot = null; say('Container overboard. I dive in and bring it back.'); const c = () => working() ? at(.3, c) : say('Back in its place. Click another, or the cat.'); at(1, c); go(); } }
    else { const s = ray.intersectObject(sea)[0]; if (s) { splash(s.point.x, s.point.z); go(); } } });
  canvas.addEventListener('pointerleave', () => { hot = null; down = null; helmTo = 0; }); canvas.addEventListener('pointercancel', () => { down = null; });
  canvas.addEventListener('keydown', e => { const k = {ArrowLeft: .14, ArrowRight: -.14}[e.key]; if (k) { e.preventDefault(); helmTo = Math.max(-.6, Math.min(.6, helmTo + k)); go(); } });
  const size = () => { const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return; narrow = w / h < 1.25; gl.setPixelRatio(Math.max(.75, Math.min(1.75, devicePixelRatio || 1) * quality)); gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix(); step(0); draw(); };
  size(); if (!still.matches) ships[0].items.forEach(i => i.an = {k: 'drop', t: T + .1 + i.cy * .35 + i.cx * .055 + i.cz * .03, dur: .8});
  at(4, () => me.say.set('Hi, I am Pradeep', 3.5));
  const ro = new ResizeObserver(size); ro.observe(canvas);
  const io = new IntersectionObserver(e => { seen = e[e.length - 1].isIntersecting; last = performance.now(); run(); }); io.observe(canvas);
  last = performance.now(); run(); return api;
};
