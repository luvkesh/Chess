'use strict';
// Finished sets and boards. What stands on the table is made ahead of time (tools/table/): every piece,
// board, tray and clock was modelled once, in the finest detail, and what that detail does to light was
// drawn into pictures that lie on a much simpler shape. A set travels in one pack, meshes/set-<id>.bin; a
// board with the trays and the clock that belong to it in another, meshes/board-<id>.bin. Both are built
// like a finished room's pack (rooms3d.js), and until one arrives, or if it cannot, the pieces of
// pieces3d.js and the board of world3d.js stand in its place.
//
//   const T = ChacklateTable(THREE, RF, { skip: (kind) => 0 })   RF: the finished rooms; skip: how many of the
//                                      largest sizes of the pictures of a 'set' or 'board' to leave out
//   T.has('set', 'regency')            a finished version exists and this browser can show it
//   await T.load('board', 'walnut')    fetches and unpacks it (once); null if it cannot be had
//   T.now('board', 'walnut')           the same if it is there already, or null
//   T.levels(group, camera, height)    gives every piece in the group the shape a picture this high needs
//   T.trim(['set-regency'])            lets go of what was not used lately, never of the ones named
//
// A set is { geo, skins, textures } (see pieces3d.js), a board { lay, tray, clock, textures } (see boardOf).
function ChacklateTable(THREE, rooms, o) {
  o = o || {};
  const LIST = o.list || (typeof CHACKLATE_TABLE !== 'undefined' ? CHACKLATE_TABLE : []);
  const { able, address, unpack, texture, words, bytes, indices } = rooms.kit;

  // ------------------------------------------------------------------ fetching
  const LOADED = new Map(), FAILED = new Set();   // 'set-regency' -> { it, coming }, the one used last at the end
  const has = (kind, id) => able && LIST.includes(kind + '-' + id) && !FAILED.has(kind + '-' + id);
  function load(kind, id) {
    const k = kind + '-' + id;
    if (!has(kind, id)) return Promise.resolve(null);
    if (!LOADED.has(k)) {
      const e = { it: null };
      e.coming = fetch(address('meshes/' + k + '.wasm')).then((r) => (r.ok ? r.arrayBuffer() : Promise.reject(new Error(r.status))))
        .then((ab) => unpack(ab, o.skip ? o.skip(kind) : 0)).then((d) => (e.it = kind === 'set' ? setOf(d) : boardOf(d, id)))
        .catch((err) => {
          if (typeof console !== 'undefined') console.warn('table:', k, 'not loaded', err && err.message);
          LOADED.delete(k); FAILED.add(k);
          return null;
        });
      LOADED.set(k, e);
    }
    return LOADED.get(k).coming;
  }
  function now(kind, id) {
    const k = kind + '-' + id, e = LOADED.get(k);
    if (!e || !e.it) return null;
    LOADED.delete(k); LOADED.set(k, e);
    return e.it;
  }
  // Each keeps its pictures (some 40 MB for a set), so that it can go back onto the graphics card at once.
  // The three sets and three boards used last stay.
  function trim(inUse) {
    for (const kind of ['set-', 'board-']) {
      const all = [...LOADED].filter(([k, e]) => k.startsWith(kind) && e.it);
      for (const [k, e] of all.slice(0, -3)) if (!inUse.includes(k)) { LOADED.delete(k); e.it.dispose(); }
    }
  }

  // ------------------------------------------------------------------ shapes
  // Corners come in the order in which the triangles first use them. Places lie on a grid of 8192 steps
  // over the part, places in the picture on one of 16384, directions are folded onto a square.
  // A piece has two lists of triangles over the same corners: `near` for a close look, `play` for the table.
  function shape(u, p) {
    const n = p.n, at = p.at, b = p.box, pos = new Float32Array(n * 3), q = words(u, at.p, n, 3, 3), nor = new Int8Array(n * 4), d = new Int8Array(bytes(u, at.n, n, 2).buffer), uv = words(u, at.u, n, 2, 2);
    for (let i = 0; i < n * 3; i++) { const a = i % 3; pos[i] = b[a] + (q[i] / 8191) * b[a + 3]; }
    for (let i = 0; i < n; i++) {
      let x = d[2 * i] / 127, y = d[2 * i + 1] / 127; const z = 1 - Math.abs(x) - Math.abs(y);
      if (z < 0) { const t = x; x = (1 - Math.abs(y)) * (t >= 0 ? 1 : -1); y = (1 - Math.abs(t)) * (y >= 0 ? 1 : -1); }
      const k = 127 / Math.hypot(x, y, z); nor[4 * i] = Math.round(x * k); nor[4 * i + 1] = Math.round(y * k); nor[4 * i + 2] = Math.round(z * k);
    }
    for (let i = 0; i < uv.length; i++) uv[i] *= 4;
    const own = { position: new THREE.BufferAttribute(pos, 3), normal: new THREE.BufferAttribute(nor, 4, true), uv: new THREE.BufferAttribute(uv, 2, true) };
    if (at.f !== undefined) own.turn = new THREE.BufferAttribute(new Int8Array(bytes(u, at.f, n, 4).buffer), 4, true);
    if (at.s !== undefined) {
      const s = bytes(u, at.s, n, 2), made = new Uint8Array(n * 4);
      for (let i = 0; i < n; i++) { made[4 * i] = s[2 * i]; made[4 * i + 1] = s[2 * i + 1]; }
      own.made = new THREE.BufferAttribute(made, 4, true);
    }
    const box = new THREE.Box3(new THREE.Vector3(b[0], b[1], b[2]), new THREE.Vector3(b[0] + b[3], b[1] + b[4], b[2] + b[5])), ball = box.getBoundingSphere(new THREE.Sphere());
    const over = (list) => { const g = new THREE.BufferGeometry(); for (const k in own) g.setAttribute(k, own[k]); g.setIndex(new THREE.BufferAttribute(list, 1)); g.boundingBox = box; g.boundingSphere = ball; return g; };
    const near = over(indices(u, at.i, p.ni, false));
    // (whoever frees one of the two frees both: they share their corners)
    if (p.np) { const play = over(words(u, at.j, p.np / 3, 3, 3)); near.userData.levels = play.userData.levels = { near, play }; }
    return near;
  }

  // Which pieces show their `near` shape: those that stand taller than 300 pixels, the tallest first, as
  // long as all pieces in view stay within `most` triangles. With no camera none does.
  const TALL = 300, sight = new THREE.Frustum(), across = new THREE.Matrix4(), ball = new THREE.Sphere();
  function levels(group, camera, height, most) {
    const big = [], each = [];
    group.traverse((m) => { if (m.geometry && m.geometry.userData.levels) { m.geometry = m.geometry.userData.levels.play; each.push(m); } });
    if (!camera || !each.length) return;
    group.updateMatrixWorld();
    sight.setFromProjectionMatrix(across.multiplyMatrices(camera.projectionMatrix, camera.matrixWorldInverse), camera.coordinateSystem, camera.reversedDepth);
    let left = most || 165000;
    for (const m of each) {
      ball.copy(m.geometry.boundingSphere).applyMatrix4(m.matrixWorld);
      if (!sight.intersectsSphere(ball)) continue;
      left -= m.geometry.index.count / 3;
      const px = m.geometry.boundingBox.max.y * m.matrixWorld.getMaxScaleOnAxis() * camera.projectionMatrix.elements[5] * height / 2 / Math.max(0.1, ball.center.distanceTo(camera.position));
      if (px > TALL) big.push([px, m]);
    }
    for (const [, m] of big.sort((a, b) => b[0] - a[0])) {
      const { near, play } = m.geometry.userData.levels, more = (near.index.count - play.index.count) / 3;
      if (more <= left) { left -= more; m.geometry = near; }
    }
  }

  // ------------------------------------------------------------------ materials
  // Both are three.js's own materials with some steps of their shaders replaced. A step that is missing (a
  // newer three.js) is an error at once, not a piece that quietly looks wrong.
  const put = (code, steps) => steps.reduce((s, [step, by]) => { if (!s.includes(step)) throw new Error('table: the shader has no ' + step); return s.replace(step, () => by); }, code);
  const TWO = '#define TWO(t) (t)' + (rooms.press && rooms.press.kind === 'astc' ? '.ra' : '.rg');   // how the press hands back two channels
  const LUM = 'vec3(0.30, 0.59, 0.11)';

  // An army: ivory, lacquer or wood, with gilding on it. Its three pictures:
  //   colour   what stands in the design against the bare material's own colour, as a square root
  //   turn     which way the fine work faces, inside a patch of the surface; `turn` at each corner lays the patch
  //   gilt     .8 and more: gold leaf; below that how much light reaches the spot, from .30 where it is polished
  //            and from 0 where the lacquer is rubbed dull
  const PHYSICAL = THREE.ShaderChunk.lights_physical_pars_fragment, LAMBERT = 'reflectedLight.directDiffuse += irradiance * BRDF_Lambert( material.diffuseColor );';
  const ARMY = [
    ['#include <common>', `#include <common>
      ${TWO}
      uniform vec3 uRest, uLeaf, uLight; uniform vec2 uRange, uMade; uniform vec4 uGold; uniform float uGoldLight;
      flat varying vec4 vTurn; float mGold, mDull, shade;`],
    ['#include <map_fragment>', `
      vec3 c = texture2D(map, vMapUv).rgb; float q = texture2D(roughnessMap, vRoughnessMapUv).r, soft = clamp(fwidth(q) * 0.7, 0.02, 0.2);
      mGold = smoothstep(0.8 - soft, 0.8 + soft, q); mDull = uMade.y * (1.0 - smoothstep(0.25, 0.30, q));
      c *= c * mix(uRange.x, uRange.y, mGold);
      // Gold and ivory are lit first and shaded after (at the end): shade is what the design shows of them,
      // colour set aside. Lacquer and wood are darker where little light reaches.
      float l = max(dot(c, ${LUM}), 1e-4), s = clamp(mix((q - 0.30) / 0.25, q / 0.25, mDull), 0.06, 1.0);
      shade = mix(s * s, l, max(uMade.x, mGold));
      diffuseColor.rgb = mix(uRest, uLeaf, mGold) * c / shade;`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(roughness, 0.60, mDull), uGold.y, mGold);'],
    ['#include <metalnessmap_fragment>', 'float metalnessFactor = uGold.x * mGold;'],
    ['#include <normal_fragment_maps>', `
      vec2 t = TWO(texture2D(normalMap, vNormalMapUv)) * 2.0 - 1.0; vec3 n = vec3(t, sqrt(max(0.0, 1.0 - dot(t, t)))); vec4 f = normalize(vTurn);
      n += 2.0 * cross(f.xyz, cross(f.xyz, n) + f.w * n);
      normal = normalize(normalMatrix * n); nonPerturbedNormal = normal;
      // the design was drawn in a studio, bright above and dark below. Its gold carries that light already:
      // it is taken out for what each spot mirrored there, seen level, and the room's own light goes in.
      { vec3 v = normalize(vViewPosition), up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), h = v - up * dot(v, up); h = normalize(h + 1e-3 * v);
        shade *= mix(1.0, exp(-1.12 * tanh(1.75 * dot(normalize(reflect(-v, normal) + h + 1e-3 * normal), up))), mGold); }`],
    ['#include <clearcoat_normal_fragment_begin>', 'vec3 clearcoatNormal = normal;'],
    // light goes into ivory and comes out again past the edge of the shadow, warmer
    ['#include <lights_physical_pars_fragment>', put(PHYSICAL, [[LAMBERT, `float past = saturate((dot(geometryNormal, directLight.direction) + 0.28) / 1.28);
      vec3 inside = past * mix(vec3(1.0, 0.80, 0.60), vec3(1.0), smoothstep(0.0, 0.55, past)) * directLight.color;
      reflectedLight.directDiffuse += mix(irradiance, inside, uMade.x * (1.0 - mGold)) * BRDF_Lambert(material.diffuseColor);`]])],
    ['#include <lights_physical_fragment>', `#include <lights_physical_fragment>
      material.clearcoat = mix(mix(clearcoat, 0.30, mDull), uGold.z, mGold);
      material.clearcoatRoughness += mix(mix(0.0, 0.45 - clearcoatRoughness, mDull), uGold.w - clearcoatRoughness, mGold);
      material.specularColor = mix(vec3(0.04 * mix(specularIntensity, 1.0, mGold)), diffuseColor.rgb, metalnessFactor);
      material.specularF90 = mix(mix(specularIntensity, 1.0, mGold), 1.0, metalnessFactor);`],
    ['#include <opaque_fragment>', `
      { vec3 x = max(outgoingLight * shade, vec3(1e-5)) * mix(uLight, vec3(uGoldLight), mGold);
        outgoingLight = x * pow(vec3(clamp(x.r, 0.03, 1.4)), uMade.x * (1.0 - mGold) * vec3(0.28, 0.38, 0.48)); }
      #include <opaque_fragment>`],
  ];
  const ARMY_CORNERS = [['#include <common>', '#include <common>\nattribute vec4 turn; flat varying vec4 vTurn;'], ['#include <uv_vertex>', '#include <uv_vertex>\nvTurn = turn;']];
  const GOLD = { metal: 0.86, rough: 0.275, coat: 0.35, coatRough: 0.22, light: 1.5 };
  function armySkin(L, colour, turn, gilt) {
    const g = Object.assign({}, GOLD, L.gold), v3 = (a) => ({ value: new THREE.Vector3(...a) });
    const u = { uRest: v3(L.rest), uLeaf: v3(L.leaf), uLight: v3(L.light), uRange: { value: new THREE.Vector2(...L.range) }, uMade: { value: new THREE.Vector2(L.made === 'ivory' ? 1 : 0, L.made === 'lacquer' ? 1 : 0) },
      uGold: { value: new THREE.Vector4(g.metal, g.rough, g.coat, g.coatRough) }, uGoldLight: { value: g.light } };
    const m = new THREE.MeshPhysicalMaterial({ map: colour, normalMap: turn, normalMapType: THREE.ObjectSpaceNormalMap, roughnessMap: gilt, roughness: L.rough, clearcoat: L.coat, clearcoatRoughness: L.coatRough, specularIntensity: L.spec, envMapIntensity: L.own });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = put(sh.vertexShader, ARMY_CORNERS); sh.fragmentShader = put(sh.fragmentShader, ARMY); };
    m.customProgramCacheKey = () => 'army';
    // Polished pieces mirror surroundings brighter than the room's own glow (scene.js: `around`), or gold
    // turns brown and lacquer grey.
    m.onBeforeRender = (renderer, scene) => { m.envMap = scene.userData.around || scene.environment; };
    return m;
  }

  // The board hides much of the table under it, and the table of the room. three.js draws solid things in the
  // order in which their materials were made, and a pack mostly comes after the room: so that nothing is lit
  // in vain, what stands on the table is drawn before the room (the pieces even earlier: pieces3d.js).
  const BEFORE = -1;
  // A board with its trays and its clock: one page of three pictures.
  //   colour   as a square root
  //   turn     which way the surface faces, leaning from the shape's own
  //   polish   first the stuff and how rough it is: 0 cloth, .17 to .50 bare (.17 + .62 x its roughness), .84
  //            (matt) to 1 (bright) gilding; then how much light reaches the spot, as a square root
  // `made` at each corner: a shade that was worked out for the shape, and whether it is wood.
  const PAGE = [
    ['#include <common>', `#include <common>
      ${TWO}
      uniform vec4 uWood, uMetal; centroid varying vec2 vMade; float mGold, mCloth, shade;`],
    ['#include <map_fragment>', `
      vec3 c = texture2D(map, vMapUv).rgb; vec2 q = TWO(texture2D(roughnessMap, vRoughnessMapUv)); c *= c * vMade.x; shade = q.y * q.y;
      mGold = smoothstep(0.64, 0.83, q.x); mCloth = 1.0 - smoothstep(0.07, 0.15, q.x);
      // a clock's skin stains its wood and plates its metal, and the grain and the wear still show
      { float l = dot(c, ${LUM}), pale = smoothstep(0.05, 0.40, dot(uWood.rgb, ${LUM}));
        vec3 stain = uWood.rgb * clamp(pow(max(l, 1e-4) / 0.055, mix(0.75, 0.28, pale)), 0.25, mix(2.4, 1.12, pale));
        c = mix(mix(c, stain, uWood.a * vMade.y), mix(c, uMetal.rgb * (l / 0.60), uMetal.a), mGold); }
      diffuseColor.rgb = c;`],
    ['#include <roughnessmap_fragment>', 'float roughnessFactor = mix(mix(clamp((q.x - 0.17) / 0.62, 0.1, 0.53), 0.95, mCloth), min(0.2 + 1.25 * (1.0 - q.x), 0.45), mGold);'],
    ['#include <metalnessmap_fragment>', 'float metalnessFactor = 0.92 * mGold;'],
    ['#include <normal_fragment_maps>', 'vec3 n = vec3(TWO(texture2D(normalMap, vNormalMapUv)) * 2.0 - 1.0, 0.0); n.z = sqrt(max(0.0, 1.0 - dot(n.xy, n.xy))); normal = normalize(tbn * n);'],
    // a lamp's image in the polish stays a soft sheen (as softenGlints does for the coded boards, scene.js)
    ['#include <lights_fragment_end>', `#include <lights_fragment_end>
      reflectedLight.directSpecular /= 1.0 + (1.0 - 0.8 * mGold) * reflectedLight.directSpecular / 0.12;`],
    // velvet and baize catch the light along their edge
    ['#include <opaque_fragment>', `
      outgoingLight *= shade * mix(1.0, 1.5, mGold);
      outgoingLight += mCloth * diffuseColor.rgb * pow(1.0 - saturate(dot(normal, normalize(vViewPosition))), 2.5) * 1.6 * reflectedLight.indirectDiffuse;
      #include <opaque_fragment>`],
  ];
  const PAGE_CORNERS = [['#include <common>', '#include <common>\nattribute vec4 made; centroid varying vec2 vMade;'], ['#include <uv_vertex>', '#include <uv_vertex>\nvMade = made.xy;']];
  function pageSkin(tex) {
    const none = () => ({ value: new THREE.Vector4(0, 0, 0, 0) }), u = { uWood: none(), uMetal: none() };
    const m = new THREE.MeshStandardMaterial({ map: tex.colour, normalMap: tex.turn, roughnessMap: tex.polish, roughness: 1, metalness: 1 });
    m.onBeforeCompile = (sh) => { Object.assign(sh.uniforms, u); sh.vertexShader = put(sh.vertexShader, PAGE_CORNERS); sh.fragmentShader = put(sh.fragmentShader, PAGE); };
    m.customProgramCacheKey = () => 'page';
    m.userData.skin = u;
    return m;
  }

  // ------------------------------------------------------------------ sets and boards
  const pictures = (d) => { const t = {}; for (const n of Object.keys(d.pics)) t[n] = texture(d.pics[n], true); return t; };
  function setOf(d) {
    const tex = pictures(d), geo = {}, skins = {};
    for (const side of ['w', 'b']) {
      const s = d.head.sides[side];
      skins[side] = armySkin(s.look, tex[side + '-colour'], tex[side + '-turn'], tex[side + '-gilt']);
      for (const type of Object.keys(s.parts)) { const lv = shape(d.geo, s.parts[type]).userData.levels; geo[side + '.' + type + '.show'] = { army: lv.near }; geo[side + '.' + type + '.play'] = { army: lv.play }; }
    }
    return { geo, skins, textures: Object.values(tex), dispose: () => { for (const g of Object.values(geo)) g.army.dispose(); for (const x of Object.values(tex).concat(skins.w, skins.b)) x.dispose(); } };
  }
  function boardOf(d, id) {
    const tex = pictures(d), geo = {}, page = pageSkin(tex);
    for (const k of Object.keys(d.head.parts)) geo[k] = shape(d.geo, d.head.parts[k]);
    const mesh = (k) => { const m = new THREE.Mesh(geo[k], page); m.castShadow = m.receiveShadow = true; m.renderOrder = BEFORE; return m; };
    let clock = null;
    return {
      id, textures: Object.values(tex),
      // the board itself, as world3d.js's board() gives it; its letters stand upright for the side that watches
      lay(side) {
        const grp = new THREE.Group(), letters = { white: mesh('w'), black: mesh('b') };
        grp.add(mesh('board'), letters.white, letters.black);
        const relabel = (s) => { letters.black.visible = s === 'black'; letters.white.visible = s !== 'black'; };
        relabel(side);
        grp.userData = { boardId: id, relabel, dispose() {} };   // (what it holds on the graphics card is freed with the rest of the scene's, scene.js: releaseHeld)
        return grp;
      },
      tray: (long) => mesh(long ? 'long' : 'short'),
      clock: () => clock || (clock = clockOf(geo, pageSkin(tex))),
      dispose() { for (const g of Object.values(geo)) g.dispose(); for (const t of Object.values(tex)) t.dispose(); page.dispose(); if (clock) clock.userData.dispose(); },
    };
  }

  // The clock: its case; the buttons, hands and flags as one small mesh whose corners move with the time; the
  // two dials, painted on one canvas; and the glass over them, which only mirrors. userData: dress(skin) puts
  // a clock skin on it (null: as it comes with the board), show(state, flip, fmt) sets it (true if a button moved),
  // size is what it covers of the table.
  function clockOf(geo, page) {
    const X = 0.42, Y = 0.55, FRONT = 0.18, TAU = Math.PI * 2, G = new THREE.Group(), skinOf = page.userData.skin;   // the middles of the dials
    const body = new THREE.Mesh(geo.clock, page); body.castShadow = body.receiveShadow = true; body.renderOrder = BEFORE;
    // button, hand and flag of the left dial, then of the right one
    const src = [geo.button, geo.hand, geo.flag], parts = []; let nv = 0, ni = 0;
    for (let s = 0; s < 2; s++) for (const g of src) { parts.push({ g, v: nv, i: ni }); nv += g.attributes.position.count; ni += g.index.count; }
    const pos = new Float32Array(nv * 3), nor = new Float32Array(nv * 3), uv = new Uint16Array(nv * 2), made = new Uint8Array(nv * 4), ix = new Uint16Array(ni), mg = new THREE.BufferGeometry();
    for (const p of parts) { const a = p.g.attributes; uv.set(a.uv.array, p.v * 2); made.set(a.made.array, p.v * 4); p.g.index.array.forEach((k, i) => { ix[p.i + i] = p.v + k; }); }
    mg.setAttribute('position', new THREE.BufferAttribute(pos, 3).setUsage(THREE.DynamicDrawUsage)); mg.setAttribute('normal', new THREE.BufferAttribute(nor, 3).setUsage(THREE.DynamicDrawUsage));
    mg.setAttribute('uv', new THREE.BufferAttribute(uv, 2, true)); mg.setAttribute('made', new THREE.BufferAttribute(made, 4, true)); mg.setIndex(new THREE.BufferAttribute(ix, 1));
    mg.boundingSphere = geo.clock.boundingSphere; mg.boundingBox = geo.clock.boundingBox;
    const place = (p, turn, x, y, z) => {
      const a = p.g.attributes.position, n = p.g.attributes.normal, c = Math.cos(turn), s = Math.sin(turn);
      for (let i = 0; i < a.count; i++) {
        const k = 3 * (p.v + i), px = a.getX(i), py = a.getY(i), nx = n.getX(i), ny = n.getY(i);
        pos[k] = x + c * px - s * py; pos[k + 1] = y + s * px + c * py; pos[k + 2] = z + a.getZ(i);
        nor[k] = c * nx - s * ny; nor[k + 1] = s * nx + c * ny; nor[k + 2] = n.getZ(i);
      }
    };
    const moving = new THREE.Mesh(mg, page); moving.castShadow = moving.receiveShadow = true; moving.renderOrder = BEFORE;
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 512;
    const g = cv.getContext('2d'), tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = false; tex.anisotropy = 8;
    const dials = new THREE.Mesh(geo.dials, new THREE.MeshBasicMaterial({ map: tex, toneMapped: false }));
    const glass = new THREE.Mesh(geo.glass, new THREE.MeshStandardMaterial({ color: '#000000', roughness: 0.06, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false })); glass.renderOrder = 2;
    G.add(body, moving, dials, glass);
    // one empty dial: enamel, a minute ring with twelve pearls, a fine ring inside it, and the shade its bezel throws
    const blanks = new Map();
    function blank(face, ink, gilt, on) {
      const key = [face, ink, gilt, on].join(); if (blanks.has(key)) return blanks.get(key);
      const c = document.createElement('canvas'), q = c.getContext('2d'); c.width = c.height = 512; q.translate(256, 256);
      const disc = (r, fill) => { q.fillStyle = fill; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.fill(); }, ring = (r, w, ink) => { q.strokeStyle = ink; q.lineWidth = w; q.beginPath(); q.arc(0, 0, r, 0, TAU); q.stroke(); };
      const glow = (x, y, r0, r1, stops) => { const k = q.createRadialGradient(x, y, r0, 0, 0, r1); for (const [at, col] of stops) k.addColorStop(at, col); return k; };
      disc(256, face); disc(256, glow(-50, -70, 20, 256, [[0, 'rgba(255,250,236,0.14)'], [0.55, 'rgba(255,250,236,0)'], [1, 'rgba(70,38,10,0.34)']]));
      ring(247, 6, 'rgba(0,0,0,0.35)'); ring(220, 2, ink); q.globalAlpha = 0.9;
      for (let i = 0; i < 60; i++) {
        q.save(); q.rotate(i * TAU / 60);
        if (i % 5) { q.fillStyle = ink; q.fillRect(-1.2, -240, 2.4, 14); } else {
          const m = q.createRadialGradient(-2, -235, 1, 0, -232, 9); m.addColorStop(0, '#fff0c4'); m.addColorStop(0.5, gilt); m.addColorStop(1, '#6b4414');
          q.beginPath(); q.arc(0, -232, i % 15 ? 6.2 : 8.6, 0, TAU); q.fillStyle = m; q.fill(); q.strokeStyle = ink; q.lineWidth = 1; q.stroke();
        }
        q.restore();
      }
      q.globalAlpha = 1;
      if (on) { q.globalCompositeOperation = 'lighter'; disc(250, glow(0, 0, 60, 250, [[0, 'rgba(255,214,140,0.10)'], [0.8, 'rgba(255,206,110,0.05)'], [1, 'rgba(255,186,80,0.38)']])); q.globalCompositeOperation = 'source-over'; }
      disc(252, glow(6, 16, 196, 252, [[0, 'rgba(20,10,4,0)'], [1, 'rgba(20,10,4,0.42)']]));
      blanks.set(key, c); return c;
    }
    let skin = null, pressed = '';
    const box = geo.clock.boundingBox, paint = (u, colour) => { if (!colour) u.value.w = 0; else { const k = new THREE.Color(colour); u.value.set(k.r, k.g, k.b, 1); } };
    G.userData = {
      size: { w: box.max.x - box.min.x, d: box.max.z - box.min.z, h: box.max.y },
      dress(sk) { skin = sk && sk.css !== 'classic' ? sk : null; blanks.clear(); paint(skinOf.uWood, skin && skin.body); paint(skinOf.uMetal, skin && skin.metal); },
      // White's face is ivory with dark figures, Black's ebony with gold ones; the one whose time runs glows
      show(st, flip, fmt) {
        const FACE = { w: { face: (skin && skin.face) || '#e6d6b4', ink: (skin && skin.ink) || '#33200f' }, b: { face: '#1d1413', ink: '#f1cf86' } }, gilt = (skin && skin.metal) || '#d9a648';
        for (let i = 0; i < 2; i++) {
          const who = (i === 0) !== flip ? 'b' : 'w', ms = Math.max(0, who === 'b' ? st.blackMs : st.whiteMs), on = st.active === who, idle = st.active && !on, f = FACE[who], cx = 256 + i * 512, x = i ? X : -X, sec = ms / 1000, text = fmt(ms);
          g.drawImage(blank(f.face, f.ink, gilt, on), cx - 256, 0);
          g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = '600 100px "Cinzel", Georgia, serif';
          g.font = '600 ' + Math.min(148, 38400 / g.measureText(text).width) + 'px "Cinzel", Georgia, serif';
          g.fillStyle = on && who === 'w' && skin ? skin.glow : f.ink; g.globalAlpha = idle ? 0.75 : 1; g.fillText(text, cx, 258); g.globalAlpha = 1;
          if (idle) { g.fillStyle = 'rgba(12,6,3,0.34)'; g.beginPath(); g.arc(cx, 256, 253, 0, TAU); g.fill(); }
          const [button, hand, flag] = parts.slice(3 * i, 3 * i + 3);
          place(button, 0, x, Y + 0.345 + (idle ? 0.052 : st.active ? 0.088 : 0.07), 0);
          place(hand, ((sec % 60) / 60) * TAU, x, Y, FRONT + 0.0085);
          // the flag falls in the last minute
          place(flag, sec <= 60 && sec > 0 ? -1.45 * Math.min(1, (60 - sec) / 50) : 0, x, Y + 0.226, FRONT + 0.004);
        }
        tex.needsUpdate = mg.attributes.position.needsUpdate = mg.attributes.normal.needsUpdate = true;
        const was = pressed; pressed = st.active + '|' + flip; return pressed !== was;
      },
      dispose() { mg.dispose(); tex.dispose(); page.dispose(); dials.material.dispose(); glass.material.dispose(); },
    };
    return G;
  }

  return { has, load, now, levels, trim };
}
if (typeof module !== 'undefined') module.exports = ChacklateTable;
