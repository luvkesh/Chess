// Classic turned pieces after the owner's closing mock-up, cast in gold: for the film camera's beauty pictures only
// (the closing and Progress), where the pieces stand larger than any set of the game is modelled for.
window.GOLD = (function () {
  const T = window.THREE, lerp = (a, b, k) => a + (b - a) * k;
  function path(x, y) { const p = [[x, y]], last = () => p[p.length - 1], o = {
    to: (r, y) => { const [a, b] = last(), n = 4; for (let i = 1; i <= n; i++) p.push([lerp(a, r, i / n), lerp(b, y, i / n)]); return o; },
    q: (cr, cy, r, y, n = 14) => { const [a, b] = last(); for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; p.push([u * u * a + 2 * u * t * cr + t * t * r, u * u * b + 2 * u * t * cy + t * t * y]); } return o; },
    c: (x1, y1, x2, y2, r, y, n = 40) => { const [a, b] = last(); for (let i = 1; i <= n; i++) { const t = i / n, u = 1 - t; p.push([u * u * u * a + 3 * u * u * t * x1 + 3 * u * t * t * x2 + t * t * t * r, u * u * u * b + 3 * u * u * t * y1 + 3 * u * t * t * y2 + t * t * t * y]); } return o; },
    bead: (r, out, h, n = 20) => { const [, b] = last(); o.to(r, b); for (let i = 1; i <= n; i++) { const t = i / n * Math.PI; p.push([r + (out - r) * Math.sin(t), b + h * (1 - Math.cos(t)) / 2]); } return o; },
    end: () => p }; return o; }
  function turn(p, warp) {
    const N = 256, pts = p.map(([r, y]) => new T.Vector2(Math.max(r, 0.0001), y)), g = new T.LatheGeometry(pts, N);
    if (warp) { const a = g.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), r = Math.hypot(x, z), t = Math.atan2(x, z), [R, Y] = warp(r, y, t); if (r > 1e-3) { a.setX(i, x * R / r); a.setZ(i, z * R / r); } a.setY(i, Y); } g.computeVertexNormals(); seam(g, N, pts.length); }
    return g; }
  function seam(g, N, M) { const n = g.attributes.normal; for (let j = 0; j < M; j++) { const a = j, b = N * M + j, x = n.getX(a) + n.getX(b), y = n.getY(a) + n.getY(b), z = n.getZ(a) + n.getZ(b), l = Math.hypot(x, y, z) || 1; for (const i of [a, b]) n.setXYZ(i, x / l, y / l, z / l); } }
  // the foot they all share: two steps, a bulb and a ring; w how wide, h how tall
  const foot = (w, h) => path(0, 0).to(w * 0.93, 0).q(w, 0, w, 0.06 * h).to(w, 0.13 * h).q(w, 0.25 * h, w * 0.9, 0.26 * h).to(w * 0.86, 0.28 * h).bead(w * 0.86, w * 0.95, 0.2 * h).to(w * 0.8, 0.5 * h).c(w * 1.0, 0.58 * h, w * 1.0, 0.86 * h, w * 0.68, 0.99 * h).to(w * 0.63, h).bead(w * 0.63, w * 0.7, 0.09 * h);
  function king() {
    const p = foot(1, 1).to(0.58, 1.12).c(0.41, 1.5, 0.3, 1.86, 0.29, 2.28).to(0.33, 2.3).bead(0.33, 0.43, 0.08).to(0.38, 2.39).bead(0.38, 0.57, 0.11).to(0.36, 2.51).bead(0.36, 0.44, 0.07).to(0.33, 2.6).q(0.325, 2.66, 0.34, 2.72).c(0.37, 2.95, 0.46, 3.08, 0.56, 3.27).q(0.58, 3.33, 0.53, 3.34).to(0.46, 3.3).c(0.4, 3.43, 0.24, 3.47, 0.12, 3.49).bead(0.1, 0.14, 0.07).to(0.0, 3.57).end();
    const g = new T.Group(); g.add(new T.Mesh(turn(p, (r, y, t) => { const k = Math.min(1, Math.max(0, (y - 2.78) / 0.5)) * (r > 0.3 && y < 3.4 && y > 2.78 ? 1 : 0), l = Math.pow(Math.abs(Math.cos(t * 5)), 0.55); return [r + 0.035 * k * (l - 0.5), y - 0.085 * k * k * (1 - l)]; })));
    const s = new T.Shape(), a = 0.055, b = 0.115, L = 0.215; s.moveTo(-a, -L - 0.03); s.lineTo(a, -L - 0.03); s.quadraticCurveTo(a * 0.9, -a * 1.4, a, -a); s.quadraticCurveTo(a * 1.6, -a, L, -b); s.quadraticCurveTo(L + 0.02, 0, L, b); s.quadraticCurveTo(a * 1.6, a, a, a); s.quadraticCurveTo(a, a * 1.6, b, L); s.quadraticCurveTo(0, L + 0.02, -b, L); s.quadraticCurveTo(-a, a * 1.6, -a, a); s.quadraticCurveTo(-a * 1.6, a, -L, b); s.quadraticCurveTo(-L - 0.02, 0, -L, -b); s.quadraticCurveTo(-a * 1.6, -a, -a, -a); s.quadraticCurveTo(-a * 0.9, -a * 1.4, -a, -L - 0.03);
    const e = new T.ExtrudeGeometry(s, { depth: 0.07, bevelEnabled: true, bevelThickness: 0.032, bevelSize: 0.03, bevelSegments: 6, curveSegments: 20 }); e.translate(0, 3.57 + L + 0.02, -0.035); g.add(new T.Mesh(e)); return g; }
  function rook() {
    const p = foot(0.77, 0.82).to(0.45, 0.92).c(0.39, 1.2, 0.36, 1.38, 0.365, 1.56).to(0.4, 1.575).bead(0.4, 0.48, 0.085).to(0.44, 1.67).c(0.45, 1.73, 0.55, 1.74, 0.56, 1.81).to(0.56, 1.9).q(0.56, 1.915, 0.545, 1.915).to(0.405, 1.915).to(0.395, 1.87).to(0.0, 1.87).end();
    const g = new T.Group(); g.add(new T.Mesh(turn(p))); const n = 6, span = Math.PI * 2 / n * 0.66;
    for (let i = 0; i < n; i++) { const c = i * Math.PI * 2 / n + 0.26, s = new T.Shape(), o = 0.535, q = 0.43; s.absarc(0, 0, o, c - span / 2, c + span / 2, false); s.absarc(0, 0, q, c + span / 2, c - span / 2, true); const e = new T.ExtrudeGeometry(s, { depth: 0.2, bevelEnabled: true, bevelThickness: 0.022, bevelSize: 0.022, bevelSegments: 5, curveSegments: 24 }); e.rotateX(-Math.PI / 2); e.translate(0, 1.9, 0); g.add(new T.Mesh(e)); }
    return g; }
  function pawn() {
    const p = foot(0.62, 0.68).to(0.35, 0.755).c(0.22, 0.95, 0.165, 1.05, 0.16, 1.2).to(0.2, 1.215).bead(0.2, 0.31, 0.085).to(0.19, 1.31).q(0.15, 1.33, 0.17, 1.355); const c = 1.62, R = 0.315; for (let i = 0; i <= 60; i++) { const t = -1.0 + (1.0 + Math.PI / 2) * i / 60; p.end().push([R * Math.cos(t), c + R * Math.sin(t)]); } return Object.assign(new T.Group(), {}).add(new T.Mesh(turn(p.end()))); }
  // a goldsmith's light: warm boxes left and right, a pale band behind, dark between, so the metal shows its shape
  let env = null;
  function light(R, e) { if (env) return env; const s = new T.Scene(), g = new T.SphereGeometry(20, 64, 32), m = new T.ShaderMaterial({ side: T.BackSide, uniforms: { up: { value: new T.Color(...(e.up || [0.12, 0.08, 0.14])) }, mid: { value: new T.Color(...(e.mid || [1.5, 0.78, 0.34])) }, low: { value: new T.Color(...(e.low || [0.16, 0.05, 0.03])) } }, vertexShader: 'varying vec3 p; void main() { p = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec3 p; uniform vec3 up, mid, low; void main() { float y = p.y; vec3 c = mix(mid, up, smoothstep(0.0, 0.5, y)); c = mix(c, low, smoothstep(0.0, -0.16, y)); gl_FragColor = vec4(c * (0.55 + 0.45 * smoothstep(-0.9, 0.9, -p.z)), 1.0); }' }); s.add(new T.Mesh(g, m));
    const card = (x, y, z, w, h, c) => { const b = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: new T.Color(...c), side: T.DoubleSide })); b.position.set(x, y, z); b.lookAt(0, 0, 0); s.add(b); };
    for (const c of e.cards || [[-11, 6, 5, 5, 11, [9, 6.6, 4]], [12, 5, 3, 3, 10, [6, 3.6, 1.7]], [2, 13, 2, 9, 4, [3, 2.5, 2.1]], [6, 3, -13, 9, 5, [4.4, 2.4, 1.0]]]) card(...c);
    const P = new T.PMREMGenerator(R); env = P.fromScene(s, 0.01, 0.1, 100).texture; return env; }
  let group = null;
  function place(scene, R, list, g) { if (group) scene.remove(group); if (!list) return; group = new T.Group(); const E = light(R, g.env2 || {}), m = new T.MeshPhysicalMaterial({ color: g.color || '#f2b64e', metalness: 1, roughness: g.rough === undefined ? 0.16 : g.rough, envMap: E, envMapIntensity: g.env || 1, clearcoat: g.coat === undefined ? 0.35 : g.coat, clearcoatRoughness: 0.08 });
    for (const q of list) { const o = { k: king, r: rook, p: pawn }[q.t](); o.scale.setScalar(q.s || 0.46); o.position.set(q.x, 0.005, q.z); o.rotation.y = q.turn || 0; o.traverse((x) => { if (x.isMesh) { x.material = m; x.castShadow = x.receiveShadow = true; x.layers.enable(2); } }); group.add(o); } scene.add(group); return m; }
  return { place, light };
})();
