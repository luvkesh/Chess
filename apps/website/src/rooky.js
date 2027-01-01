/* Rooky at the table: the coach's full figure, cut out of the owner's character sheet (tools/cut-figure.py), sits
   across the board in the live 3D room. He is a picture on a plane, drawn by the table's own renderer, so the
   pieces stand before him, the room lies behind him and the polished board mirrors him. He breathes, his mane
   stirs, he blinks, looks at the board, at the visitor or after the pointer, and his mouth moves while he explains.
   All places below are in the picture's own pixels (1008 x 1392), from its top left corner.

   var r = ChackmateRooky(view, 'film/rooky.webp', { still: reducedMotion })
   r.seat({ x, top, z, h, tilt }, now)   where he sits: in the board's squares; `top` is the height of his ears
   r.show(true | false, now)   r.talk(seconds)   r.nod()   r.look(x, y)   the pointer, in CSS px */
window.ChackmateRooky = function (view, src, o) {
  'use strict';
  var T = window.THREE; if (!view || !view.three || !T) return null;
  o = o || {};
  var W = 1008, H = 1392, scene = view.three.scene;
  var U = {
    T: { value: null }, t: { value: 0 }, blink: { value: 0 }, jaw: { value: 0 }, nod: { value: 0 }, talk: { value: 0 },
    look: { value: new T.Vector2() }, on: { value: 0 }, foot: { value: 1000 }
  };
  var mat = new T.ShaderMaterial({
    uniforms: U, transparent: true, depthWrite: false, toneMapped: false,
    vertexShader: 'varying vec2 q; void main() { q = vec2(uv.x * 1008.0, (1.0 - uv.y) * 1392.0); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: [
      'uniform sampler2D T; uniform float t, blink, jaw, nod, talk, on, foot; uniform vec2 look; varying vec2 q;',
      'const vec2 S = vec2(1008.0, 1392.0), NECK = vec2(560.0, 660.0);',
      'vec2 gx, gy;',
      'vec4 pic(vec2 p) { return texture2DGradEXT(T, vec2(p.x, S.y - p.y) / S, gx, gy); }',
      'vec2 rot(vec2 p, vec2 c, float a) { p -= c; float s = sin(a), k = cos(a); return vec2(k * p.x - s * p.y, s * p.x + k * p.y) + c; }',
      'vec3 lin(vec3 c) { return pow(c, vec3(2.2)); }',
      // what is inside an eye slides towards where he looks: most at the middle, nothing at the rim
      'vec2 gaze(vec2 p, vec4 e) { float w = smoothstep(1.0, 0.25, length((p - e.xy) / e.zw)); return p - look * e.zw * 0.3 * w; }',
      // a lid: skin from beside the eye comes down over it with its lashes at the edge. top, bottom: the open eye here
      'vec4 lid(vec4 col, vec2 p, float top, float bottom, vec2 skin, float lash, float side) {',
      '  float edge = mix(top, bottom, blink), e = max(1.2, fwidth(p.y));',
      '  vec3 c = pic(skin).rgb * mix(1.0, 0.8, clamp((p.y - top) / (bottom - top), 0.0, 1.0));',
      '  c = mix(c, vec3(0.012, 0.005, 0.004), smoothstep(edge - lash - e, edge - lash + e, p.y));',
      '  float a = smoothstep(top - 12.0, top - 7.0, p.y) * (1.0 - smoothstep(edge - e, edge + e, p.y)) * side * smoothstep(0.0, 0.1, blink);',
      '  return vec4(mix(col.rgb, c, a), max(col.a, a)); }',
      'void main() {',
      '  gx = dFdx(q) * vec2(1.0, -1.0) / S; gy = dFdy(q) * vec2(1.0, -1.0) / S;',
      '  float head = smoothstep(NECK.y + 30.0, NECK.y - 190.0, q.y), body = smoothstep(NECK.y - 60.0, NECK.y + 160.0, q.y), br = sin(t * 1.55);',
      // the mane and the cape stir a little, as on a terrace at night
      '  float mane = smoothstep(430.0, 170.0, q.x) * smoothstep(40.0, 260.0, q.y) * smoothstep(780.0, 640.0, q.y), cape = smoothstep(330.0, 90.0, q.x) * smoothstep(860.0, 1060.0, q.y);',
      '  vec2 p = q; p.x += mane * (4.5 * sin(t * 1.15 + q.y * 0.011) + 2.0 * sin(t * 2.3 + q.y * 0.03)) + cape * 4.0 * sin(t * 0.9 + q.y * 0.006);',
      '  float a = 0.016 * sin(t * 0.83) + 0.008 * sin(t * 0.37 + 1.0) - 0.03 * look.x + talk * (0.013 * sin(t * 4.7) + 0.009 * sin(t * 2.1)) + nod * 0.05;',
      '  p = rot(p, NECK, -a * head);',
      '  p = vec2(504.0, 1392.0) + (p - vec2(504.0, 1392.0)) / (1.0 + 0.009 * br * body);',
      '  p.y += (3.4 * br - 9.0 * look.y - 9.0 * nod + talk * 3.0 * sin(t * 4.7 + 0.6)) * head;',
      // the mouth: below the line of his smile the jaw swings down from the corner of the mouth
      '  float x = (p.x - 580.0) / 212.0, line = 370.2 + x * (192.7 + x * (-158.3 + x * (22.6 - 6.2 * x))), gap = jaw * 30.0 * pow(clamp(x, 0.0, 1.0), 0.7), e = max(1.2, fwidth(p.y));',
      '  vec2 f = gaze(gaze(p, vec4(528.0, 274.0, 41.0, 35.0)), vec4(641.0, 246.0, 17.0, 21.0)); vec4 col = pic(f);',
      '  if (x > 0.0 && x < 1.2 && p.y > line - e) {',
      '    float drop = gap * (1.0 - smoothstep(506.0, 566.0, p.y)), in01 = clamp((p.y - line) / max(gap, 0.01), 0.0, 1.0), front = 1.0 - smoothstep(0.955, 1.0, x);',
      '    vec3 deep = mix(lin(vec3(0.16, 0.03, 0.03)), lin(vec3(0.42, 0.13, 0.11)), smoothstep(0.1, 0.9, x) * 0.6);',
      '    deep = mix(deep, lin(vec3(0.72, 0.34, 0.30)), smoothstep(0.58, 0.72, in01) * smoothstep(0.25, 0.5, x) * smoothstep(0.98, 0.84, x));',
      '    deep = mix(deep, lin(vec3(0.95, 0.90, 0.82)) * smoothstep(0.1, 0.8, x), (1.0 - smoothstep(0.36, 0.44, in01)) * smoothstep(0.22, 0.34, x) * smoothstep(5.0, 11.0, gap));',
      '    float open = smoothstep(line - e, line + e, p.y) * smoothstep(0.5, 3.0, gap); col = mix(col, vec4(deep, front), open);',
      '    vec4 low = pic(vec2(p.x + drop * 0.16, p.y - drop)); col = mix(col, low, smoothstep(line + gap - e, line + gap + e, p.y));',
      '  }',
      '  if (blink > 0.01) {',
      '    float u = (p.x - 532.0) / 35.0, up = 243.0 + 27.0 * u * u, dn = 303.0 - 0.24 * (p.x - 500.0);',
      '    if (p.x > 488.0 && p.x < 578.0) col = lid(col, p, up, dn, vec2(530.0 + (p.x - 532.0) * 0.4, 224.0 + (p.y - up) * 0.1), 6.5, smoothstep(491.0, 498.0, p.x) * smoothstep(575.0, 567.0, p.x));',
      '    float v = (p.x - 640.0) / 18.0; if (abs(v) < 1.3) col = lid(col, p, 221.0 + 12.0 * max(v, 0.0), 264.0 - 12.0 * max(-v, 0.0), vec2(622.0 + (p.x - 640.0) * 0.2, 205.0 + (p.y - 221.0) * 0.1), 5.0, smoothstep(-1.15, -0.8, v) * smoothstep(1.3, 0.9, v));',
      '  }',
      // the lamp on the table lights him from below; where the table's edge hides him he stands in its shade
      '  float shade = smoothstep(foot - 30.0, foot - 430.0, q.y); col.rgb *= mix(vec3(0.34, 0.27, 0.26), vec3(1.02, 1.0, 0.98), shade);',
      '  gl_FragColor = vec4(col.rgb, col.a * on); if (gl_FragColor.a < 0.004) discard;',
      '}'
    ].join('\n')
  });
  var mesh = new T.Mesh(new T.PlaneGeometry(1, 1), mat);
  mesh.name = 'rooky'; mesh.visible = false; mesh.frustumCulled = false; mesh.renderOrder = 2;
  mesh.layers.enable(2);   // the board's polish mirrors him, as it does the lamps (REFLECT in scene.js)
  var tex = null, want = false, on = 0, to = null, at = null, last = 0, ready = null;
  var blinkAt = 0, blinkT = -9, nodT = -9, talkTo = 0, glance = { x: 0, y: 0, tx: 0, ty: 0, next: 0 }, ptr = { x: 0, y: 0, t: -9e9 }, v3 = new T.Vector3();
  function load() {
    if (ready) return ready;
    ready = new Promise(function (done) {
      new T.TextureLoader().load(src, function (x) {
        x.colorSpace = T.SRGBColorSpace; x.anisotropy = 4; x.generateMipmaps = true; x.minFilter = T.LinearMipmapLinearFilter;
        tex = U.T.value = x; scene.add(mesh); if (want) wake(); done(true);
      }, undefined, function () { done(false); });
    });
    return ready;
  }
  // one picture is enough where nothing else keeps the table drawing; while he is there, about thirty a second,
  // and none more while the table is out of sight (`away`)
  var raf = 0, drawn = 0, away = false;
  function wake() { if (!raf && tex) raf = requestAnimationFrame(loop); }
  function loop(ms) {
    raf = 0; if (!tex || (!want && on <= 0.002)) return;
    if (!document.hidden && ms - drawn > 30) { drawn = ms; view.setFocus({}); }
    if (!away && (!o.still || on < 1 || moving)) raf = requestAnimationFrame(loop);
  }
  var held = null, moving = false, near = function (a, b, k) { return a + (b - a) * k; };
  mesh.onBeforeRender = function (r, s, camera) {
    var now = performance.now() / 1000, dt = Math.min(0.1, now - last);
    if (dt > 0.002) {
      last = now; var k = o.still ? 1 : 1 - Math.exp(-dt * 3.4);
      on = near(on, want ? 1 : 0, o.still ? 1 : 1 - Math.exp(-dt * (want ? 4 : 7))); if (Math.abs(on - (want ? 1 : 0)) < 0.004) on = want ? 1 : 0;
      moving = false;
      for (var n in to) { if (Math.abs(to[n] - at[n]) > 0.004) moving = true; at[n] = near(at[n], to[n], k); }
      if (!o.still) {
        U.t.value = now % 1000;
        if (now > blinkAt) { blinkT = now; blinkAt = now + 2.2 + Math.random() * 3.6 - (Math.random() < 0.18 ? 1.9 : 0); }
        var b = (now - blinkT) / 0.24; U.blink.value = b < 0 || b > 1 ? 0 : b < 0.4 ? b / 0.4 : 1 - (b - 0.4) / 0.6;
        var d = now - nodT; U.nod.value = d < 0.9 ? Math.sin(d / 0.9 * Math.PI) * Math.sin(d / 0.9 * Math.PI * 1.5) : 0;
        var talk = now < talkTo ? 1 : 0; U.talk.value = near(U.talk.value, talk, 1 - Math.exp(-dt * 8));
        U.jaw.value = U.talk.value * Math.pow(0.5 + 0.5 * Math.sin(now * 12.4 + 1.7 * Math.sin(now * 3.1)), 1.3) * (0.55 + 0.45 * Math.sin(now * 4.3));
        // his eyes: after the pointer while it moves, else between the board and the visitor
        if (now - ptr.t < 2.6) {
          v3.set(mesh.position.x, at.top - 0.2 * at.h, mesh.position.z).project(camera);
          glance.tx = Math.max(-1, Math.min(1, (ptr.x - (v3.x + 1) / 2 * innerWidth) / 420)); glance.ty = Math.max(-1, Math.min(1, (ptr.y - (1 - v3.y) / 2 * innerHeight) / 320)); glance.next = now + 0.8;
        } else if (now > glance.next) { var g = Math.random(); glance.tx = g < 0.55 ? 0 : -0.25 + 0.2 * Math.random(); glance.ty = g < 0.55 ? 0 : 0.75; glance.next = now + (g < 0.55 ? 2.4 : 1.2) + Math.random() * 1.8; }
        glance.x = near(glance.x, glance.tx, 1 - Math.exp(-dt * 7)); glance.y = near(glance.y, glance.ty, 1 - Math.exp(-dt * 7)); U.look.value.set(glance.x, glance.y);
      }
      for (var h in held) { if (h === 'look') U.look.value.set(held.look[0], held.look[1]); else U[h].value = held[h]; }
      U.on.value = on; U.foot.value = Math.min(H + 400, (at.top + 0.5) / at.h * H);
    }
    // he faces the visitor; he leans with the seat's tilt
    mesh.position.set(at.x, at.top - at.h / 2 - (1 - on) * 0.5, at.z); mesh.scale.set(at.h * W / H, at.h, 1);
    mesh.rotation.set(at.tilt, Math.atan2(camera.position.x - at.x, camera.position.z - at.z), 0, 'YXZ');
    mesh.updateMatrixWorld(true);
    if (!want && on <= 0.002) mesh.visible = false;
  };
  return {
    seat: function (s, now) { to = { x: s.x, top: s.top, z: s.z, h: s.h, tilt: s.tilt || 0 }; if (!at || now || !mesh.visible) at = Object.assign({}, to); wake(); },
    show: function (yes, now) { want = !!yes && !!to; if (want) { load(); mesh.visible = true; } if (now) on = want ? 1 : 0; wake(); },
    rest: function (yes) { var back = away && !yes; away = !!yes; if (back) wake(); },
    talk: function (s) { talkTo = s ? performance.now() / 1000 + s : 0; },
    nod: function () { nodT = performance.now() / 1000; },
    look: function (x, y) { ptr.x = x; ptr.y = y; ptr.t = performance.now() / 1000; },
    pose: function (u) { held = u; },   // pictures of him: a pose to hold, such as { jaw: 1, blink: 0, look: [0, 0] }
    load: load, mesh: mesh
  };
};
