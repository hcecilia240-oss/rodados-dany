/* La bici en 3D: acá se dibuja cada pieza. Para cambiar textos o precios no hace falta tocar este archivo. */
window.Bici = (() => {
  const T = THREE, V = (x, y, z = 0) => new T.Vector3(x, y, z);
  const col = h => new T.Color(h).convertSRGBToLinear();

  /* ---------- Materiales ---------- */
  function materiales(color) {
    const M = (c, r, m, x = {}) => new (x.clearcoat ? T.MeshPhysicalMaterial : T.MeshStandardMaterial)({ color: col(c), roughness: r, metalness: m, ...x });
    return {
      pintura: M(color, .34, .0, { clearcoat: 1, clearcoatRoughness: .05 }),
      negro: M('#17181a', .3, .5),
      mate: M('#1b1b1c', .62, .1),
      goma: M('#151515', .86, 0),
      flanco: M('#1d1c1c', .7, 0),
      acero: M('#dfe2e4', .22, 1, { envMapIntensity: 1.7 }),
      aluminio: M('#c4c8cb', .36, 1, { envMapIntensity: 1.7 }),
      oscuro: M('#7d8185', .32, 1, { envMapIntensity: 1.5 }),
      cadena: M('#b9bbbc', .3, 1, { envMapIntensity: 1.7 }),
      rojo: M('#d63a2c', .35, .1)
    };
  }

  /* ---------- Ayudas para dibujar ---------- */
  const malla = (g, m) => { const o = new T.Mesh(g, m); o.castShadow = true; return o };
  function tubo(a, b, r1, r2, m, seg = 28) {
    const d = b.clone().sub(a), o = malla(new T.CylinderGeometry(r2, r1, d.length(), seg, 1), m);
    o.position.copy(a).addScaledVector(d, .5);
    o.quaternion.setFromUnitVectors(V(0, 1, 0), d.normalize());
    return o;
  }
  const curva = (pts, r, m, seg = 28, rad = 12, cerrada = false) =>
    malla(new T.TubeGeometry(new T.CatmullRomCurve3(pts, cerrada, 'catmullrom', .5), seg, r, rad, cerrada), m);
  const bola = (p, r, m, sx = 1, sy = 1, sz = 1) => { const o = malla(new T.SphereGeometry(r, 24, 16), m); o.position.copy(p); o.scale.set(sx, sy, sz); return o };
  function caja(w, h, d, m, bisel = .003) {
    const s = new T.Shape(), x = w / 2 - bisel, y = h / 2 - bisel, k = Math.min(x, y) * .55;
    s.moveTo(-x + k, -y); s.lineTo(x - k, -y); s.quadraticCurveTo(x, -y, x, -y + k); s.lineTo(x, y - k); s.quadraticCurveTo(x, y, x - k, y);
    s.lineTo(-x + k, y); s.quadraticCurveTo(-x, y, -x, y - k); s.lineTo(-x, -y + k); s.quadraticCurveTo(-x, -y, -x + k, -y);
    const g = new T.ExtrudeGeometry(s, { depth: Math.max(.0005, d - bisel * 2), bevelSize: bisel, bevelThickness: bisel, bevelSegments: 3, curveSegments: 6 });
    g.translate(0, 0, -d / 2 + bisel); return malla(g, m);
  }
  /* cilindro acostado: eje a lo ancho de la bici */
  const eje = (r, l, m, z = 0, r2 = r, seg = 36) => { const o = malla(new T.CylinderGeometry(r2, r, l, seg), m); o.rotation.x = Math.PI / 2; o.position.z = z; return o };
  function plato(forma, esp, m, z, bis = .0006) {
    const g = new T.ExtrudeGeometry(forma, { depth: esp, bevelSize: bis, bevelThickness: bis, bevelSegments: 1, curveSegments: 10 });
    g.translate(0, 0, z - esp / 2); return malla(g, m);
  }
  function engranaje(r, n, alto) {
    const s = new T.Shape();
    for (let i = 0; i < n; i++) {
      const a = i / n * Math.PI * 2, p = Math.PI * 2 / n;
      [[0, r - alto], [.22, r - alto * .9], [.42, r], [.58, r], [.78, r - alto * .9]].forEach(([k, q], j) => {
        const x = Math.cos(a + p * k) * q, y = Math.sin(a + p * k) * q; i + j ? s.lineTo(x, y) : s.moveTo(x, y);
      });
    }
    s.closePath(); return s;
  }
  const agujero = (s, x, y, r) => { const h = new T.Path(); h.absarc(x, y, r, 0, Math.PI * 2, true); s.holes.push(h) };
  function repetir(geo, mat, lista) {
    const o = new T.InstancedMesh(geo, mat, lista.length); lista.forEach((m, i) => o.setMatrixAt(i, m)); return o;
  }

  /* ---------- Fundir: une todo lo que se mueve junto, para que la placa de video dibuje mucho menos ---------- */
  const movil = g => { g.userData.movil = true; return g };
  function fundir(raiz) {
    const grupos = []; raiz.traverse(o => { if (o.userData.movil) grupos.push(o) }); raiz.updateMatrixWorld(true);
    grupos.forEach(g => {
      const inv = g.matrixWorld.clone().invert(), porMat = new Map(), fuera = [];
      const juntar = o => o.children.forEach(h => {
        if (h.userData.movil) return;
        if (h.isMesh && !h.isInstancedMesh && !h.material.map) { if (!porMat.has(h.material)) porMat.set(h.material, []); porMat.get(h.material).push(h); fuera.push(h) }
        juntar(h);
      }); juntar(g);
      porMat.forEach((mallas, mat) => {
        const pos = [], nor = [], idx = [], v = new T.Vector3(), nm = new T.Matrix3(), m4 = new T.Matrix4();
        mallas.forEach(h => {
          m4.multiplyMatrices(inv, h.matrixWorld); nm.getNormalMatrix(m4); const p = h.geometry.attributes.position, n = h.geometry.attributes.normal, base = pos.length / 3, ix = h.geometry.index;
          for (let i = 0; i < p.count; i++) { v.fromBufferAttribute(p, i).applyMatrix4(m4); pos.push(v.x, v.y, v.z); v.fromBufferAttribute(n, i).applyMatrix3(nm).normalize(); nor.push(v.x, v.y, v.z) }
          for (let i = 0, k = ix ? ix.count : p.count; i < k; i++) idx.push(base + (ix ? ix.getX(i) : i));
          h.geometry.dispose();
        });
        const geo = new T.BufferGeometry(); geo.setAttribute('position', new T.Float32BufferAttribute(pos, 3)); geo.setAttribute('normal', new T.Float32BufferAttribute(nor, 3)); geo.setIndex(idx);
        const o = new T.Mesh(geo, mat); o.castShadow = true; g.add(o);
      });
      fuera.forEach(h => h.parent.remove(h));
    });
  }

  /* ---------- Rueda ---------- */
  function rueda(r, ancho, M, { disco = true, atras = false, hidraulico = false, rayos = 32, tacos = true, colorAro = null } = {}) {
    const g = new T.Group(), giro = new T.Group(); movil(g); movil(giro); g.add(giro); g.userData.giro = giro;
    const rt = ancho / 2, R = r - rt - .003, ra = R - rt * .82, prof = r > .25 ? .02 : .014;
    const cub = malla(new T.TorusGeometry(R, rt, 14, 88), M.goma); giro.add(cub);
    [-1, 1].forEach(s => { const f = malla(new T.TorusGeometry(R - rt * .35, rt * .16, 6, 88), M.flanco); f.position.z = s * rt * .84; giro.add(f) });
    if (tacos) {
      const lista = [], n = Math.round(r * 190), m4 = new T.Matrix4(), q = new T.Quaternion(), e = new T.Euler();
      for (let i = 0; i < n; i++) for (const [ang, corr] of [[0, 0], [.42, .5], [-.42, .5], [.86, 0], [-.86, 0]]) {
        const a = (i + corr) / n * Math.PI * 2, rr = R + Math.cos(ang) * rt, z = Math.sin(ang) * rt;
        e.set(0, 0, a - Math.PI / 2, 'ZXY'); q.setFromEuler(e); q.multiply(new T.Quaternion().setFromAxisAngle(V(1, 0, 0), ang));
        const w = Math.abs(ang) > .8 ? .8 : 1;
        m4.compose(V(Math.cos(a) * rr, Math.sin(a) * rr, z), q, V(w, 1, w)); lista.push(m4.clone());
      }
      giro.add(repetir(new T.BoxGeometry(r * .021, .0062, rt * .36), M.goma, lista));
    }
    /* aro de doble pared */
    const aw = rt * .74, perfil = [[ra + .005, -aw], [ra + .007, -aw * .8], [ra - .003, -aw * .66], [ra - .003, aw * .66], [ra + .007, aw * .8], [ra + .005, aw], [ra - prof * .5, aw * .94], [ra - prof, aw * .45], [ra - prof, -aw * .45], [ra - prof * .5, -aw * .94], [ra + .005, -aw]].map(p => new T.Vector2(p[0], p[1]));
    const matAro = colorAro ? M[colorAro].clone() : M.negro.clone(); matAro.side = T.DoubleSide;
    const aro = malla(new T.LatheGeometry(perfil, 88), matAro); aro.rotation.x = Math.PI / 2; giro.add(aro);
    /* maza y rayos */
    const hw = atras ? .058 : .046, br = r > .25 ? .029 : .021;
    giro.add(eje(.0135, hw * 2, M.negro)); [-1, 1].forEach(s => { giro.add(eje(br, .0035, M.negro, s * hw * .62)); giro.add(eje(.019, .012, M.negro, s * hw * .84)) });
    const rl = [], m4 = new T.Matrix4(), nip = [];
    for (let i = 0; i < rayos; i++) {
      const s = i % 2 ? 1 : -1, cr = (i >> 1) % 2 ? 1 : -1, af = i / rayos * Math.PI * 2, ah = af + cr * (r > .25 ? 1.15 : .8);
      const a = V(Math.cos(ah) * br * .88, Math.sin(ah) * br * .88, s * hw * .62), b = V(Math.cos(af) * (ra - prof), Math.sin(af) * (ra - prof), s * .003), d = b.clone().sub(a), l = d.length(); d.normalize();
      m4.compose(a.clone().addScaledVector(d, l / 2), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d), V(1, l, 1)); rl.push(m4.clone());
      m4.compose(b.clone().addScaledVector(d, -.006), new T.Quaternion().setFromUnitVectors(V(0, 1, 0), d), V(2, .013, 2)); nip.push(m4.clone());
    }
    const gr = new T.CylinderGeometry(.00105, .00105, 1, 4); giro.add(repetir(gr, M.acero, rl), repetir(gr, M.aluminio, nip));
    /* válvula */
    const vv = tubo(V(ra - prof, 0), V(ra - prof - .03, 0), .003, .0026, M.mate, 10); giro.add(vv);
    if (disco) {
      const rd = r > .3 ? .08 : .07, s = new T.Shape(); s.absarc(0, 0, rd, 0, Math.PI * 2);
      const h = new T.Path(); h.absarc(0, 0, rd - .015, 0, Math.PI * 2, true); s.holes.push(h);
      for (let i = 0; i < 36; i++) { const a = i / 36 * Math.PI * 2, k = rd - (i % 3 ? i % 3 > 1 ? .0045 : .0075 : .0105); agujero(s, Math.cos(a) * k, Math.sin(a) * k, .0021) }
      const zd = -.0505; giro.add(plato(s, .0014, M.acero, zd, .0002));
      const ar = new T.Shape(); ar.absarc(0, 0, .0225, 0, Math.PI * 2); agujero(ar, 0, 0, .016); giro.add(plato(ar, .003, M.negro, zd));
      for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2; giro.add(tubo(V(Math.cos(a) * .021, Math.sin(a) * .021, zd), V(Math.cos(a + .55) * (rd - .013), Math.sin(a + .55) * (rd - .013), zd), .0036, .0024, M.negro, 8)); const t = eje(.0028, .002, M.acero, zd - .0024, .0028, 8); t.position.x = Math.cos(a) * .019; t.position.y = Math.sin(a) * .019; giro.add(t) }
    }
    g.add(eje(.0052, atras ? .152 : .128, M.acero));
    [-1, 1].forEach(s => g.add(eje(.0098, .007, M.acero, s * (atras ? .078 : .073), .0098, 6)));
    return g;
  }

  /* ---------- Asiento ---------- */
  function asiento(M, k = 1) {
    const L = .27 * k, nu = 40, nv = 22, p = [], ix = [];
    for (let i = 0; i <= nu; i++) {
      const t = i / nu, w = (.019 + .056 * Math.pow(T.MathUtils.smoothstep(1 - t, .34, 1), 1.15)) * k * Math.pow(Math.min(1, Math.min(t, 1 - t) / .06 + .02), .42);
      const y0 = (.012 * Math.pow(1 - t, 3) + .006 * Math.pow(t, 4) - .006 * Math.sin(t * Math.PI)) * k, h = (.046 - .012 * t) * k;
      for (let j = 0; j <= nv; j++) { const a = j / nv * Math.PI * 2, s = Math.sin(a), c = Math.cos(a), sg = Math.sign(c); p.push((t - .42) * L, y0 + (s > 0 ? s * h * .42 : s * h * .62 * (1 - .25 * t)), sg * Math.pow(Math.abs(c), .72) * w) }
    }
    for (let i = 0; i < nu; i++) for (let j = 0; j < nv; j++) { const a = i * (nv + 1) + j, b = a + nv + 1; ix.push(a, a + 1, b, a + 1, b + 1, b) }
    const g = new T.BufferGeometry(); g.setAttribute('position', new T.Float32BufferAttribute(p, 3)); g.setIndex(ix); g.computeVertexNormals();
    const m = M.mate.clone(); m.side = T.DoubleSide; const o = new T.Group(); o.add(malla(g, m));
    [-1, 1].forEach(s => o.add(curva([V(-.095 * k, -.016 * k, s * .03 * k), V(-.05 * k, -.04 * k, s * .022 * k), V(.03 * k, -.04 * k, s * .02 * k), V(.115 * k, -.012 * k, s * .009 * k)], .0034, M.acero, 24, 8)));
    return o;
  }

  function calco(texto, tinta) {
    const c = document.createElement('canvas'); c.width = 1024; c.height = 160; const x = c.getContext('2d');
    x.fillStyle = tinta; x.font = 'italic 900 138px Archivo, Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(texto, 512, 86, 1000);
    const t = new T.CanvasTexture(c); t.encoding = T.sRGBEncoding; t.anisotropy = 8; return t;
  }

  /* ---------- Bici completa ----------
     Cada grupo es una pieza que se puede separar: cuadro, horquilla, ruedas, etc. */
  const MEDIDAS = {
    29: { r: .368, ancho: .056, dx: 1.115, cs: .437, bb: .312, ang: 68.5, hor: .497, ht: .115, st: .44, tt: .4, asi: .69, bar: .72, k: 1 },
    26: { r: .336, ancho: .058, dx: 1.045, cs: .4, bb: .318, ang: 69, hor: .468, ht: .11, st: .33, tt: .3, asi: .43, bar: .74, k: 1 },
    16: { r: .2, ancho: .046, dx: .72, cs: .275, bb: .19, ang: 68, hor: .262, ht: .1, st: .235, tt: .14, asi: .345, bar: .5, k: .8 }
  };
  function crear({ rodado = 29, color = '#ffd51c', tinta = '#1c0d0a', texto = 'RODADOS DANY', hidraulico = true, suspension = true, cambios = true, rueditas = false, aro = null } = {}) {
    const m = MEDIDAS[rodado], M = materiales(color), P = {}, bici = new T.Group();
    const g = n => { const o = movil(new T.Group()); o.name = n; P[n] = o; bici.add(o); return o };
    const rad = Math.PI / 180, u = V(-Math.cos(m.ang * rad), Math.sin(m.ang * rad)), n = V(u.y, -u.x), chica = rodado < 20;
    const R = V(0, m.r), F = V(m.dx, m.r), BB = V(m.cs, m.bb), P0 = F.clone().addScaledVector(n, -.044 * m.k);
    const H0 = P0.clone().addScaledVector(u, m.hor), H1 = H0.clone().addScaledVector(u, m.ht);
    const sd = V(-Math.cos(74 * rad), Math.sin(74 * rad)), ST = BB.clone().addScaledVector(sd, m.st), TT = BB.clone().addScaledVector(sd, m.tt);
    const q = chica ? .8 : 1, z = (v, k) => V(v.x, v.y, k);

    /* cuadro */
    const c = g('cuadro'), p = M.pintura;
    c.add(tubo(H0.clone().addScaledVector(u, -.002), H1.clone().addScaledVector(u, .002), .0245 * q, .0225 * q, p));
    [H0, H1].forEach((h, i) => c.add(tubo(h.clone().addScaledVector(u, i ? .001 : -.009), h.clone().addScaledVector(u, i ? .009 : -.001), .0262 * q, .0262 * q, M.negro)));
    const hd = H0.clone().addScaledVector(u, m.ht * .24), hu = H0.clone().addScaledVector(u, m.ht * .74), dd = BB.clone().sub(hd).normalize();
    c.add(tubo(hd, BB, .0245 * q, .0215 * q, p, 36));
    const medio = hu.clone().lerp(TT, .5); medio.y += chica ? -.02 : .012;
    c.add(curva([hu, medio, TT], .0178 * q, p, 40, 24));
    c.add(tubo(BB, ST, .0172 * q, .0165 * q, p)); c.add(eje(.0235 * q, .073, p)); c.children[c.children.length - 1].position.copy(BB);
    c.add(bola(hd, .0262 * q, p), bola(hu, .021 * q, p), bola(TT, .0195 * q, p), bola(BB, .026 * q, p, 1, 1, 1.1));
    if (!chica) { const ref = hu.clone().lerp(hd, .5).addScaledVector(dd, .02); c.add(tubo(hu.clone().addScaledVector(dd, .02), hd.clone().addScaledVector(dd, .045), .01, .012, p), bola(ref, .012, p)) }
    const zo = .069;
    [-1, 1].forEach(s => {
      c.add(curva([z(BB, s * .026), V(BB.x - .075 * m.k, BB.y + .006, s * .037), V(BB.x * .45, (BB.y + R.y) / 2, s * .056), V(.018, R.y - .002, s * zo)], .0098 * q, p, 40, 16));
      const top = BB.clone().addScaledVector(sd, m.tt * .97);
      c.add(curva([z(top, s * .014), V(top.x * .84, R.y + (top.y - R.y) * .83, s * .037), V(top.x * .36, R.y + (top.y - R.y) * .36, s * .058), V(.004, R.y + .02, s * zo)], .0078 * q, p, 40, 14));
      const d = caja(.05, .046, .0075, p); d.position.set(.008, R.y + .003, s * zo); c.add(d);
    });
    c.add(tubo(ST.clone().addScaledVector(sd, -.018), ST.clone().addScaledVector(sd, .004), .0205 * q, .0205 * q, M.negro));
    const pal = caja(.036, .009, .008, M.acero); pal.position.set(ST.x - .012, ST.y - .006, .021); c.add(pal);
    if (texto) {
      const tex = calco(texto, tinta), ld = hd.distanceTo(BB), l = ld * .5, a = hd.clone().addScaledVector(dd, ld * .5), mt = new T.MeshPhysicalMaterial({ map: tex, transparent: true, roughness: .35, clearcoat: 1, clearcoatRoughness: .05, polygonOffset: true, polygonOffsetFactor: -4 });
      [1, -1].forEach(s => {
        const rr = .0236 * q, geo = new T.PlaneGeometry(l, 1, 40, 14), ps = geo.attributes.position;
        for (let i = 0; i < ps.count; i++) { const an = ps.getY(i) * 1.9 - .12, ex = ps.getX(i) / ld, r2 = rr + ex * -s * -.003 * q * s + .0009; ps.setY(i, Math.sin(an) * r2); ps.setZ(i, Math.cos(an) * r2) }
        geo.computeVertexNormals(); const o = new T.Mesh(geo, mt); o.position.copy(a);
        o.rotation.set(0, s > 0 ? 0 : Math.PI, 0); const an = Math.atan2(hd.y - BB.y, hd.x - BB.x); o.rotateZ(s > 0 ? an : -an); c.add(o);
      });
    }

    /* horquilla */
    const h = g('horquilla'), leg = .064, cor = H0.clone().addScaledVector(u, -.026 * q);
    const enPata = d => F.clone().addScaledVector(u, d);
    if (suspension) {
      const lar = m.hor - .03;
      [-1, 1].forEach(s => {
        h.add(tubo(z(enPata(-.012), s * leg), z(enPata(.275), s * leg), .0168, .0205, M.negro)); h.add(tubo(z(enPata(.272), s * leg), z(enPata(.284), s * leg), .0218, .0205, M.mate));
        h.add(tubo(z(enPata(.28), s * leg), z(enPata(lar), s * leg), .0148, .0148, M.acero)); const pt = caja(.034, .044, .014, M.negro); pt.position.copy(z(F, s * (leg + .002))); h.add(pt);
        h.add(tubo(z(enPata(lar - .012), s * leg), z(enPata(lar + .034), s * leg), .0205, .0195, M.negro)); h.add(tubo(z(enPata(lar + .034), s * leg), z(enPata(lar + .046), s * leg), .0165, .0145, s > 0 ? M.rojo : M.oscuro));
      });
      h.add(curva([z(enPata(.262), -leg), z(enPata(.262 + .118), -leg * .72).addScaledVector(n, -.024), z(enPata(.262 + .132), 0).addScaledVector(n, -.028), z(enPata(.262 + .118), leg * .72).addScaledVector(n, -.024), z(enPata(.262), leg)], .0105, M.negro, 48, 12));
      h.add(curva([z(enPata(lar + .01), -leg), z(cor, -.02), z(cor, .02), z(enPata(lar + .01), leg)], .0185, M.negro, 40, 16));
    } else {
      [-1, 1].forEach(s => h.add(curva([z(cor, s * .018), z(enPata(m.hor - .045), s * .05), z(enPata(m.hor * .45), s * .057), z(F, s * .06)], .0115, p, 40, 14)));
      h.add(tubo(z(cor, -.026), z(cor, .026), .016, .016, p));
    }
    h.add(tubo(cor, H0.clone().addScaledVector(u, -.008), .02 * q, .024 * q, M.negro));

    /* manubrio: potencia, manillar, puños, manijas */
    const b = g('manubrio'), S0 = H1.clone().addScaledVector(u, .009), S1 = S0.clone().addScaledVector(u, chica ? .09 : .052), bc = S1.clone().addScaledVector(n, .062 * m.k).addScaledVector(u, .002);
    b.add(tubo(S0, S0.clone().addScaledVector(u, .02), .0192, .0192, M.negro)); b.add(tubo(S0.clone().addScaledVector(u, .02), S1.clone().addScaledVector(u, .016), .0205, .0205, M.negro));
    b.add(tubo(S1.clone().addScaledVector(n, .008), bc, .0165, .0185, M.negro)); const ab = eje(.0235, .044, M.negro); ab.position.copy(bc); b.add(ab);
    b.add(tubo(S1.clone().addScaledVector(u, .016), S1.clone().addScaledVector(u, .02), .0165, .014, M.oscuro));
    const W = m.bar / 2, su = chica ? .06 : .018, at = s => [V(bc.x, bc.y, s * .03), V(bc.x + .002, bc.y + su * .3, s * W * .24), V(bc.x - .006, bc.y + su, s * W * .42), V(bc.x - .022, bc.y + su + .004, s * W * .72), V(bc.x - .045, bc.y + su + .006, s * W)];
    [-1, 1].forEach(s => {
      const pt = at(s), cu = new T.CatmullRomCurve3([V(bc.x, bc.y, 0), ...pt]); b.add(malla(new T.TubeGeometry(cu, 50, .0112, 16), M.negro));
      const a0 = cu.getPointAt(1 - .125 / W * (chica ? .8 : 1)), a1 = cu.getPointAt(1), dir = a1.clone().sub(a0).normalize();
      b.add(tubo(a0, a1.clone().addScaledVector(dir, .004), .0158, .0162, chica ? M.rojo : M.mate, 28)); for (let i = 1; i < 12; i++) { const an = malla(new T.TorusGeometry(.0161, .0014, 8, 28), chica ? M.rojo : M.mate); an.position.lerpVectors(a0, a1, i / 12); an.quaternion.setFromUnitVectors(V(0, 0, 1), dir); b.add(an) }
      b.add(tubo(a0.clone().addScaledVector(dir, -.007), a0, .0178, .0178, M.negro));
      const lv = a0.clone().addScaledVector(dir, -.035), cu2 = caja(.034, .024, .03, M.negro, .005); cu2.position.copy(lv).add(V(.017, -.008, 0)); b.add(cu2);
      if (hidraulico && !chica) { const dep = caja(.03, .018, .052, M.negro, .005); dep.position.copy(lv).add(V(.026, .004, -s * .012)); b.add(dep) }
      b.add(curva([lv.clone().add(V(.034, -.012, 0)), lv.clone().add(V(.058, -.022, s * .026)), lv.clone().add(V(.057, -.03, s * .07)), lv.clone().add(V(.05, -.032, s * .105))], .0048, M.aluminio, 30, 10));
      if (cambios) { const sh = caja(.036, .026, .03, M.mate, .006); sh.position.copy(lv).add(V(-.002, -.026, -s * .032)); b.add(sh); const pa = caja(.03, .007, .014, M.oscuro); pa.position.copy(lv).add(V(-.026, -.034, -s * .03)); b.add(pa) }
      if (!chica) b.add(curva([lv.clone().add(V(.034, -.004, -s * .02)), lv.clone().add(V(.1, .0, -s * .11)), V(bc.x + .085, bc.y - .05, s * .07), s < 0 ? V(H0.x + .06, H0.y + .03, -.05) : V(H1.x + .03, H1.y - .035, .035)], .0024, M.mate, 50, 8));
    });

    /* asiento y caño */
    const a = g('asiento'), top = BB.clone().addScaledVector(sd, m.asi);
    a.add(tubo(ST.clone().addScaledVector(sd, -.09 * m.k), top, .0137, .0137, chica ? M.acero : M.negro)); const cab = caja(.05, .022, .042, M.negro, .005); cab.position.copy(top); a.add(cab);
    const si = asiento(M, chica ? .82 : 1); si.position.copy(top).add(V(-.004, .046 * (chica ? .85 : 1), 0)); a.add(si);

    /* ruedas */
    const rd = g('delantera'), wd = rueda(m.r, m.ancho, M, { disco: !chica, hidraulico, rayos: chica ? 20 : 32, colorAro: aro }); wd.position.copy(F); rd.add(wd);
    const rt = g('trasera'), wt = rueda(m.r, m.ancho, M, { disco: !chica, atras: true, hidraulico, rayos: chica ? 20 : 32, colorAro: aro }); wt.position.copy(R); rt.add(wt);

    /* frenos: van del lado izquierdo */
    const fr = g('frenos');
    if (!chica) [[F, u.clone().multiplyScalar(.074).addScaledVector(n, -.024), leg], [R, V(.012, .077), zo]].forEach(([o, d, zz], i) => {
      const k = new T.Group(), w = hidraulico ? .044 : .052; const cu = caja(w, .036, .032, M.negro, .005); k.add(cu);
      const pi = eje(hidraulico ? .0105 : .0135, .038, hidraulico ? M.oscuro : M.aluminio, -.006); k.add(pi);
      if (!hidraulico) { const br = caja(.044, .011, .006, M.aluminio); br.position.set(.018, .014, -.026); k.add(br) }
      [-1, 1].forEach(s => { const t = eje(.0042, .012, M.acero, -.014, .0042, 6); t.position.x = s * w * .36; t.position.y = -.011; k.add(t) });
      k.position.copy(o).add(d); k.position.z = -.053; k.rotation.z = i ? .25 : m.ang * rad - Math.PI / 2 - 1.45; fr.add(k);
      const m0 = caja(.02, .03, .012, M.mate); m0.position.copy(k.position); m0.position.z = -(zz - .001); m0.position.x -= i ? -.004 : .012; fr.add(m0);
    });
    if (!chica) {
      fr.add(curva([V(H0.x + .06, H0.y + .03, -.05), z(enPata(.4), -.085), z(enPata(.2), -.088), z(enPata(.1), -.07).addScaledVector(n, -.024)], .0024, M.mate, 40, 8));
      const bj = V(dd.y, -dd.x).multiplyScalar(-1); if (bj.y > 0) bj.multiplyScalar(-1);
      fr.add(curva([z(hd, -.012).addScaledVector(bj, .028), hd.clone().lerp(BB, .5).addScaledVector(bj, .027).add(V(0, 0, -.012)), V(BB.x + .005, BB.y - .012, -.04), V(BB.x * .5, (BB.y + R.y) / 2 + .015, -.062), V(.03, R.y + .07, -.06)], .0024, M.mate, 60, 8));
    }

    /* pedales y platos */
    const pe = g('pedales'), gir = movil(new T.Group()); gir.position.copy(BB); pe.add(gir); P.palancas = gir;
    const rp = chica ? .06 : .086, zc = .047, sp = engranaje(rp, chica ? 28 : 42, .0052);
    if (!chica) { agujero(sp, 0, 0, rp * .74); gir.add(plato(sp, .0022, M.negro, zc)); const s2 = engranaje(rp * .8, 34, .005); agujero(s2, 0, 0, rp * .56); gir.add(plato(s2, .002, M.oscuro, zc - .0075)); for (let i = 0; i < 4; i++) { const aa = i / 4 * Math.PI * 2 + .45; gir.add(tubo(V(0, 0, zc + .003), V(Math.cos(aa) * rp * .78, Math.sin(aa) * rp * .78, zc + .001), .011, .0062, M.negro, 14)); const t = eje(.0052, .0075, M.acero, zc + .003, .0052, 12); t.position.x = Math.cos(aa) * rp * .77; t.position.y = Math.sin(aa) * rp * .77; gir.add(t) } }
    else gir.add(plato(sp, .0025, M.oscuro, zc));
    gir.add(eje(.0115, .13, M.oscuro)); const cl = chica ? .1 : .17, zb = chica ? .064 : .07;
    [1, -1].forEach(s => {
      const w = new T.Group(), sh = new T.Shape(), r1 = .0165 * q, r2 = .0125 * q; sh.absarc(0, 0, r1, Math.PI / 2, Math.PI * 1.5); sh.lineTo(cl, -r2); sh.absarc(cl, 0, r2, -Math.PI / 2, Math.PI / 2); sh.closePath();
      const ge = new T.ExtrudeGeometry(sh, { depth: .008, bevelSize: .003, bevelThickness: .003, bevelSegments: 4, curveSegments: 14 }); ge.translate(0, 0, s * zb - .004); w.add(malla(ge, M.negro)); w.add(eje(.0085, .004, M.acero, s * (zb + .008)));
      const pd = movil(new T.Group()); pd.position.set(cl, 0, s * (zb + .062)); pd.add(eje(.0075, .1, M.oscuro));
      const pw = .098 * q, pl = .088 * q; [-1, 1].forEach(k => { const c1 = caja(.011, .015, pw, M.negro, .003); c1.position.x = k * pl / 2; pd.add(c1); const c2 = caja(pl, .013, .011, M.negro, .003); c2.position.z = k * pw / 2; pd.add(c2); for (let i = -1; i < 2; i++) { const pin = tubo(V(k * pl / 2, -.011, i * .034 * q), V(k * pl / 2, .011, i * .034 * q), .0017, .0017, M.acero, 6); pd.add(pin) } });
      const ce = caja(.03, .014, pw, M.negro, .004); pd.add(ce); w.add(pd); w.userData.pedal = pd; (P.pedalitos = P.pedalitos || []).push(pd);
      w.rotation.z = s > 0 ? 0 : Math.PI; gir.add(w);
    });
    gir.rotation.z = -.32; P.pedalitos[0].rotation.z = .32; P.pedalitos[1].rotation.z = .32 - Math.PI;

    /* cambios y cadena */
    const ca = g('cambios'), rc = chica ? .03 : .05;
    if (cambios) {
      const rr = [.068, .059, .051, .044, .038, .033, .028], nn = [34, 28, 24, 21, 18, 16, 14], pi = movil(new T.Group()); pi.position.copy(R); ca.add(pi); P.pinon = pi;
      rr.forEach((x, i) => { const s = engranaje(x, nn[i], .0048); if (i < 4) { for (let j = 0; j < 7; j++) agujero(s, Math.cos(j / 7 * 6.283 + i) * x * .68, Math.sin(j / 7 * 6.283 + i) * x * .68, x * .15) } pi.add(plato(s, .0018, i % 2 ? M.oscuro : M.acero, .0325 + i * .0042)) }); pi.add(eje(.019, .034, M.negro, .045));
      const c1 = V(.028, R.y - .082, .05), c2 = V(.052, R.y - .142, .05), mo = V(.006, R.y - .03, .07);
      ca.add(tubo(mo, V(.03, R.y - .058, .078), .0105, .0125, M.negro)); const cu = caja(.05, .024, .024, M.oscuro, .006); cu.position.set(.026, R.y - .064, .07); cu.rotation.z = -.7; ca.add(cu); ca.add(bola(mo, .0125, M.negro));
      [c1, c2].forEach(k => { const e = engranaje(.0175, 11, .004), o = plato(e, .003, M.mate, 0); o.position.copy(k); ca.add(o); const t = eje(.0055, .02, M.acero); t.position.copy(k); ca.add(t) });
      [-1, 1].forEach(s => ca.add(tubo(z(c1, .05 + s * .0072), z(c2, .05 + s * .0072), .0085, .0075, M.oscuro, 4)));
      if (texto !== null) { [.041, .056].forEach(k => { const fd = caja(.062, .02, .0016, M.negro, .0006); fd.position.copy(BB).add(V(.006, rp + .004, k)); fd.rotation.z = .1; ca.add(fd) }); const f2 = caja(.026, .034, .02, M.negro, .005); f2.position.copy(BB).add(V(-.022, rp + .03, .026)); ca.add(f2) }
    } else { const s = engranaje(rc, 16, .005), o = plato(s, .0025, M.oscuro, zc); o.position.x = R.x; o.position.y = R.y; ca.add(o) }
    const pts = [], arco = (o, r, a0, a1, k) => { for (let i = 0; i <= k; i++) { const x = (a0 + (a1 - a0) * i / k) * rad; pts.push(V(o.x + Math.cos(x) * r, o.y + Math.sin(x) * r, zc)) } };
    const linea = () => { const x = pts[pts.length - 1]; return y => { for (let i = 1; i < 8; i++) pts.push(x.clone().lerp(y, i / 8)) } };
    const vp = (o, r, x) => V(o.x + Math.cos(x * rad) * r, o.y + Math.sin(x * rad) * r, zc), rk = rp - .003;
    arco(R, rc, 262, 92, 12); linea()(vp(BB, rk, 94)); arco(BB, rk, 94, -86, 18);
    if (cambios) { const c1 = V(.028, R.y - .082), c2 = V(.052, R.y - .142); linea()(vp(c2, .0165, -80)); arco(c2, .0165, -80, -190, 5); linea()(vp(c1, .0165, -20)); arco(c1, .0165, -20, 70, 4) } else linea()(vp(R, rc, 270));
    const cc = new T.CatmullRomCurve3(pts, true, 'centripetal'), nL = Math.round(cc.getLength() / .0127 / 2) * 2, largo = cc.getLength(), m4 = new T.Matrix4(), qx = new T.Quaternion().setFromAxisAngle(V(1, 0, 0), Math.PI / 2), qz = new T.Quaternion(), ejeZ = V(0, 0, 1), uno = V(1, 1, 1);
    const placas = new T.InstancedMesh(new T.BoxGeometry(.0148, .0078, .0011), M.cadena, nL * 2), pernos = new T.InstancedMesh(new T.CylinderGeometry(.0036, .0036, .0066, 8), M.oscuro, nL); let corr = 0;
    const MU = 512, tabla = []; for (let i = 0; i < MU; i++) { const x = cc.getPointAt(i / MU), t = cc.getTangentAt(i / MU); tabla.push([x.x, x.y, Math.atan2(t.y, t.x)]) }
    const px = V(0, 0, 0);
    const cadena = d => {
      corr = (corr + d / largo) % 1; if (corr < 0) corr += 1;
      for (let i = 0; i < nL; i++) {
        const [x, y, a] = tabla[Math.floor(((i / nL + corr) % 1) * MU)]; qz.setFromAxisAngle(ejeZ, a);
        for (let j = 0; j < 2; j++) { m4.compose(px.set(x, y, zc + (j * 2 - 1) * (i % 2 ? .0036 : .0025)), qz, uno); placas.setMatrixAt(i * 2 + j, m4) }
        m4.compose(px.set(x, y, zc), qx, uno); pernos.setMatrixAt(i, m4);
      }
      placas.instanceMatrix.needsUpdate = pernos.instanceMatrix.needsUpdate = true;
    };
    cadena(0); ca.add(placas, pernos);

    /* rueditas para aprender */
    if (rueditas) { const w = g('rueditas'); [-1, 1].forEach(s => { w.add(curva([V(0, R.y, s * .082), V(-.01, R.y - .01, s * .12), V(-.02, .062, s * .15)], .0055, M.acero, 24, 10)); const o = malla(new T.TorusGeometry(.042, .0135, 14, 40), M.mate); o.position.set(-.02, .0565, s * .168); w.add(o); const d = eje(.034, .02, M.rojo, 0); d.position.set(-.02, .0565, s * .168); w.add(d) }) }

    fundir(bici);
    const giro0 = gir.rotation.z, pds = P.pedalitos.map(k => k.rotation.z);
    bici.userData = { P, m, reposo() { gir.rotation.z = giro0; P.pedalitos.forEach((k, i) => { k.rotation.z = pds[i] }) }, centro: V(m.dx / 2, 0), girar(d) { [wd, wt].forEach(w => w.userData.giro.rotation.z -= d / m.r); if (P.pinon) P.pinon.rotation.z -= d / m.r }, cadena, rp, rc, delantera: wd, trasera: wt, asi: top, pedalear(x) { cadena(-x * rp); gir.rotation.z -= x; P.pedalitos.forEach(k => k.rotation.z += x) } };
    return bici;
  }

  /* ---------- Luces de estudio ---------- */
  function estudio(renderer, piso = '#e4512f') {
    renderer.outputEncoding = T.sRGBEncoding; renderer.toneMapping = T.LinearToneMapping; renderer.toneMappingExposure = .74;
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = T.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
    const s = new T.Scene(), pan = (w, h, x, y, zz, k, c = '#ffffff') => { const o = new T.Mesh(new T.PlaneGeometry(w, h), new T.MeshBasicMaterial({ color: col(c).multiplyScalar(k), side: T.DoubleSide })); o.position.set(x, y, zz); o.lookAt(0, 0, 0); s.add(o) };
    const cu = new T.Mesh(new T.BoxGeometry(20, 20, 20), new T.MeshBasicMaterial({ color: col('#6d6a69').multiplyScalar(.55), side: T.BackSide })); s.add(cu);
    pan(9, 5, 0, 8, 2, 7); pan(2.2, 7, -7, 2.5, 5, 6); pan(1.4, 8, 7.5, 2, 3, 7); pan(6, 1.2, 1, 3, 8, 4); pan(9, 3, 0, 3, -8, 3); pan(16, 16, 0, -6, 0, .55, piso);
    const pm = new T.PMREMGenerator(renderer), e = pm.fromScene(s, .025).texture; pm.dispose(); return e;
  }
  function luces(escena) {
    const k = new T.DirectionalLight(0xffffff, 1.5); k.position.set(-1.2, 4, 2.4); k.castShadow = true; k.shadow.mapSize.set(1024, 1024); k.shadow.radius = 2; k.shadow.bias = -.0004; k.shadow.normalBias = .004;
    Object.assign(k.shadow.camera, { left: -1.8, right: 1.8, top: 1.8, bottom: -1.8, near: .5, far: 9 }); escena.add(k, k.target);
    const r = new T.DirectionalLight(0xfff0dd, .8); r.position.set(3, 2, -3); escena.add(r); return k;
  }
  return { crear, estudio, luces, col };
})();
