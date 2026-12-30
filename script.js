/* ============================================================
   DATOS PARA EDITAR: WhatsApp y mensajes del taller
   ============================================================ */
const WHATSAPP = '5491133542908';
const DIRECCION = 'Rodados Dany, Leandro N. Alem 590, Monte Grande';

const FALLAS = {
  cambios: { foto: 'img/t-cambios.webp', alt: 'Detalle de piñones y cadena', consejo: 'Puede ser la regulación de los cambios o una cadena gastada. Conviene no forzarla hasta que la veamos.', mensaje: 'a mi bici le salta la cadena' },
  frenos: { foto: 'img/t-frenos.webp', alt: 'Detalle de un freno a disco', consejo: 'Suelen ser las pastillas gastadas o el disco sucio. Mejor no la uses hasta revisarla.', mensaje: 'mi bici frena poco' },
  ruedas: { foto: 'img/t-ruedas.webp', alt: 'Detalle de una rueda con sus rayos', consejo: 'Muchas veces se centra ajustando los rayos. Si además pierde aire, revisamos cámara y cubierta.', mensaje: 'mi bici tiene una rueda torcida' },
  service: { foto: 'img/t-service.webp', alt: 'Bicicleta completa', consejo: 'Dejamos la bici a punto. Contanos qué bici es y hace cuánto no la revisás.', mensaje: 'quiero hacerle un service completo a mi bici' }
};

/* ============================================================
   De acá para abajo es el funcionamiento de la página
   ============================================================ */
{
  const $ = s => document.querySelector(s), $$ = s => [...document.querySelectorAll(s)];
  const quieto = matchMedia('(prefers-reduced-motion:reduce)').matches;
  const wa = t => `https://wa.me/${WHATSAPP}?text=${encodeURIComponent(t)}`;
  const enlazar = a => { a.href = wa(a.dataset.wa) };
  $$('[data-wa]').forEach(enlazar);

  /* Menú del celular: se cierra al elegir */
  $$('.menu a').forEach(a => a.addEventListener('click', () => { $('.menu').open = false }));

  /* Taller: cambia el consejo, el mensaje y la animación */
  let falla = 'cambios', avisar = () => {};
  $$('[data-falla]').forEach(b => b.addEventListener('click', () => {
    $$('[data-falla]').forEach(x => x.setAttribute('aria-pressed', x === b));
    falla = b.dataset.falla;
    const f = FALLAS[falla], i = $('#fotoTaller'), a = $('#pedirTaller'); i.src = f.foto; i.alt = f.alt; $('#consejo').textContent = f.consejo;
    a.dataset.wa = `Hola Rodados Dany, ${f.mensaje}. ¿Cuándo la puedo llevar al taller?`; enlazar(a); avisar();
  }));

  /* Mapa: en el dominio propio se carga el de Google, que se puede mover. En la vista previa de Claude queda la imagen. */
  if (/^http/.test(location.protocol) && !/claude/.test(location.hostname)) {
    const f = document.createElement('iframe'); f.loading = 'lazy'; f.title = 'Mapa de ' + DIRECCION; f.referrerPolicy = 'no-referrer-when-downgrade';
    f.src = 'https://www.google.com/maps?output=embed&z=16&q=' + encodeURIComponent(DIRECCION); $('#mapa').append(f);
  }

  /* El logo rueda al bajar y al subir, y se endereza cuando parás */
  if (!quieto) {
    const logo = $('#logo'); let ang = 0, vel = 0, y0 = scrollY, ult = 0, anda = false;
    const girar = t => {
      if (t - ult > 130) { const m = Math.round(ang / 360) * 360; vel = vel * .86 + (m - ang) * .022; ang += vel; if (Math.abs(m - ang) < .2 && Math.abs(vel) < .2) { ang = 0; vel = 0; anda = false } }
      logo.style.transform = `rotate(${ang}deg)`; if (anda) requestAnimationFrame(girar);
    };
    addEventListener('scroll', () => { const d = Math.max(-160, Math.min(160, scrollY - y0)); y0 = scrollY; ang += d * .55; vel = d * .1; ult = performance.now(); if (!anda) { anda = true; requestAnimationFrame(girar) } }, { passive: true });
  }

  /* Los bloques entran desde abajo al bajar y desde arriba al subir */
  if (!quieto && 'IntersectionObserver' in window) {
    const io = new IntersectionObserver(es => es.forEach(e => {
      if (!e.isIntersecting) e.target.classList.toggle('arriba', e.boundingClientRect.top < 0);
      e.target.classList.toggle('ver', e.isIntersecting);
    }), { rootMargin: '-5% 0px -7% 0px' });
    $$('.bicis .cab,.grilla article,.historia>img,.historia>div,.preguntas h2,.preguntas details,.datos,.lugar,.redes').forEach(el => {
      el.classList.add('anima');
      if (el.matches('article')) { const i = [...el.parentNode.children].indexOf(el) % 3; el.style.setProperty('--dx', (i - 1) * 50 + 'px'); el.style.setProperty('--d', i * .08 + 's') }
      if (el.matches('.historia>img')) el.style.setProperty('--dx', '-90px');
      io.observe(el);
    });
  }

  /* ---------- Bici en 3D ----------
     Hay una sola bici: se usa en la portada y se muda al taller cuando llegás ahí.
     Solo se dibuja cuando algo se mueve, y si el equipo es lento baja la calidad sola. */
  const raiz = document.documentElement.classList;
  const mez = (a, b, t) => a + (b - a) * t, suave = (a, b, x) => { x = Math.min(1, Math.max(0, (x - a) / (b - a))); return x * x * (3 - 2 * x) };

  function motor() {
    const T = THREE, V = (x, y, z = 0) => new T.Vector3(x, y, z);
    const cv = $('#tresd'), zona = $('.armado'), esc = $('.escena'), vista = $('.vista'), sec = $('#taller'), cielo = $('.cielo'), pasos = $$('.paso');
    const ren = new T.WebGLRenderer({ canvas: cv, antialias: true, alpha: true, powerPreference: 'high-performance' });
    const escena = new T.Scene(), cam = new T.PerspectiveCamera(27, 1, .1, 30), giro = new T.Group(), bici = Bici.crear({ hidraulico: true }), U = bici.userData, P = U.P;
    escena.environment = Bici.estudio(ren); Bici.luces(escena); bici.position.x = -U.centro.x; giro.add(bici); escena.add(giro);
    const piso = new T.Mesh(new T.PlaneGeometry(14, 14), new T.ShadowMaterial({ opacity: .3 })); piso.rotation.x = -Math.PI / 2; piso.receiveShadow = true; escena.add(piso);

    /* soporte del taller: se ve solo en esa sección */
    const alza = .24, A = U.asi, gris = new T.MeshStandardMaterial({ color: Bici.col('#2a2c30'), roughness: .4, metalness: .4 }), sop = new T.Group();
    const cil = (r, l, x, y, z, rx = 0, rz = 0) => { const o = new T.Mesh(new T.CylinderGeometry(r, r, l, 20), gris); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); o.castShadow = true; sop.add(o) };
    const cx = A.x + .035, cy = A.y - .13;
    cil(.022, cy + alza + .1, cx, (cy + alza + .1) / 2, -.4); cil(.017, .4, cx, cy + alza, -.2, Math.PI / 2); cil(.034, .07, cx, cy + alza, 0, 0, .28); cil(.014, .62, cx, .015, -.28, Math.PI / 2, .5); cil(.014, .62, cx, .015, -.28, Math.PI / 2, -.5);
    sop.position.x = -U.centro.x; sop.visible = false; giro.add(sop);

    let W = 1, H = 1, cel = false, modo = 'portada', calidad = 1, dx = 0, agarre = null, corre = false, antes = 0, nCuadro = 0, suma = 0, cuenta = 0, liviano = false, dibujado = '';
    let arriba = 0, largo = 1, s = -1, act = 0, conCielo = false;
    let q = null, angF = 0, vF = 0, t0 = 0, previa = '';

    const medir = () => {
      const c = modo === 'portada' ? esc : vista; W = c.clientWidth || 1; H = c.clientHeight || 1; cel = innerWidth < 861;
      arriba = zona.offsetTop - (parseFloat(getComputedStyle(esc).top) || 0); largo = Math.max(1, zona.offsetHeight - esc.clientHeight);
      ren.setPixelRatio(Math.min(devicePixelRatio || 1, 1.5) * calidad); ren.setSize(W, H, false); cam.aspect = W / H; dibujado = ''; despertar();
    };
    const despertar = () => { if (!corre && modo) { corre = true; antes = 0; requestAnimationFrame(cuadro) } };

    function cuadro(t) {
      if (!modo) { corre = false; return }
      const ms = antes ? t - antes : 16, dt = Math.min(.05, ms / 1000); antes = t; nCuadro++;
      if (agarre === null) dx = Math.abs(dx) < .002 ? 0 : dx * Math.exp(-dt * 2.2);
      const sigue = modo === 'portada' ? portada(t, dt) : taller(t, dt);
      /* modo liviano: en equipos muy lentos se dibuja una sola vez por paso, sin animación continua */
      if (liviano) { const clave = modo + (modo === 'portada' ? s : falla) + dx; if (clave !== dibujado) { dibujado = clave; ren.shadowMap.needsUpdate = true; ren.render(escena, cam) } if (dx || agarre !== null) requestAnimationFrame(cuadro); else corre = false; return }
      ren.shadowMap.needsUpdate = calidad > .7 || nCuadro % 3 === 0; ren.render(escena, cam);
      if (nCuadro === 1) raiz.add('lista');
      /* control de fluidez: si los cuadros tardan, baja la resolución de a poco */
      if (nCuadro > 12 && ms < 250) { suma += ms; if (++cuenta === 24) { const prom = suma / cuenta; suma = cuenta = 0; if (prom > 23 && calidad > .5) { calidad = Math.max(.5, calidad * (prom > 45 ? .6 : .8)); medir() } else if (prom > 50) { liviano = true; calidad = 1; medir() } } }
      if (sigue || dx || agarre !== null) requestAnimationFrame(cuadro); else corre = false;
    }

    /* ---- portada: la bici que se arma ----
       pieza: hacia dónde se separa, cuánto se inclina y en qué paso encaja */
    const piezas = [
      ['horquilla', V(.2, -.1, 0), 0, .35, .85], ['manubrio', V(.05, .3, 0), -.1, .5, 1], ['asiento', V(-.1, .27, 0), .1, .6, 1.1],
      ['delantera', V(.44, 0, .12), 0, 1.25, 1.9], ['trasera', V(-.44, 0, .1), 0, 1.35, 2],
      ['frenos', V(.02, .1, -.42), 0, 2.25, 2.95], ['cambios', V(-.12, -.05, .34), 0, 3.2, 3.8], ['pedales', V(.08, -.05, .42), 0, 3.35, 3.95]
    ];
    /* cámara en cada paso: [giro de la bici, altura a la que mira, ancho que entra en pantalla] */
    const tomas = [[.42, .52, 2.5], [.62, .56, 2.3], [.3, .48, 2.35], [2.5, .5, 1.85], [.62, .5, 1.85], [.3, .5, 2.05], [0, .5, 2.05]];
    function portada(t, dt) {
      const m = Math.min(1, Math.max(0, (scrollY - arriba) / largo)) * 5.75;
      s = liviano ? Math.min(5, Math.round(m)) : s < 0 ? m : s + (m - s) * (1 - Math.exp(-dt * 11)); if (!liviano && Math.abs(m - s) < .001) s = m;
      const flota = !liviano && s < .8 ? 1 - suave(.2, .8, s) : 0;
      piezas.forEach(([n, d, inc, a, b], i) => {
        const k = Math.pow(1 - suave(a, b, s), 3), o = P[n]; o.position.copy(d).multiplyScalar(k); o.rotation.z = inc * k;
        if (flota) o.position.y += Math.sin(t * .0011 + i * 1.7) * .012 * k * flota;
      });
      U.delantera.userData.giro.rotation.z = U.trasera.userData.giro.rotation.z = -s * 1.6;
      const i = Math.min(5, Math.floor(s)), f = suave(.12, .88, s - i), z = tomas[i].map((v, j) => mez(v, tomas[i + 1][j], f)), sale = suave(5.05, 6.05, s) * 2.6;
      U.reposo(); if (sale) { U.girar(sale); U.P.palancas.rotation.z -= sale * .9; U.P.pedalitos.forEach(k => { k.rotation.z += sale * .9 }) }
      giro.rotation.y = z[0] + dx; giro.position.x = sale;
      /* lugar libre: a la derecha del texto en computadora, arriba en celular */
      const p = suave(.1, .9, s), ox = cel ? 0 : mez(.205, .185, p), oy = cel ? mez(.225, .1, suave(.3, .9, s)) : 0, util = cel ? .98 : mez(.55, .62, p), alto = cel ? .5 : .93;
      const vis = Math.max(z[2] / util / (W / H), z[2] * mez(.8, .62, p) / alto), dist = vis / 2 / Math.tan(cam.fov * Math.PI / 360);
      cam.setViewOffset(W, H, -ox * W, oy * H, W, H); cam.position.set(0, z[1] + dist * .11, dist); cam.lookAt(0, z[1], 0);
      const v = liviano ? m : s, c = v > 4.7; if (c !== conCielo) { conCielo = c; cielo.style.visibility = c ? 'visible' : 'hidden' } if (c) cielo.style.transform = `translate3d(0,${-38 * suave(4.75, 5.7, v)}%,0)`;
      const n = s < .45 ? 0 : Math.min(5, Math.round(s)); if (n !== act) { pasos[act].classList.remove('on'); pasos[n].classList.add('on'); act = n }
      return s !== m || flota > 0;
    }

    /* ---- taller: la cámara viaja a la pieza y la muestra andando ----
       [giro, mira x, mira y, ancho que entra] en cada opción */
    const planos = { cambios: [.42, -.41, .62, 1.2], frenos: [2.72, .5, .68, 1.0], ruedas: [4.02, .5, .66, 1.05], service: [.5, 0, .76, 2.0] };
    function taller(t, dt) {
      if (falla !== previa) { previa = falla; t0 = t } if (!q) q = [...planos[falla]];
      const m = planos[falla], k = liviano ? 1 : 1 - Math.exp(-dt * 3.6), x = liviano ? 1 : (t - t0) / 1000; q = q.map((v, i) => mez(v, m[i], k));
      const ped = falla === 'cambios' ? 3.4 : falla === 'service' ? 2 : 0; if (ped) { U.pedalear(ped * dt); const g = ped * dt * U.rp / U.rc; U.trasera.userData.giro.rotation.z -= g; P.pinon.rotation.z -= g }
      /* freno: la rueda gira y se clava. Rueda torcida: bambolea hasta quedar derecha */
      const c = x % 3.6, vm = falla === 'frenos' ? (c < 2.1 ? 9 : 0) : falla === 'ruedas' ? 6 : falla === 'service' ? 2.4 : 0; vF += (vm - vF) * (1 - Math.exp(-dt * (falla === 'frenos' && c > 2.1 ? 7 : 3))); angF -= vF * dt;
      U.delantera.userData.giro.rotation.z = angF;
      const b = falla === 'ruedas' ? .085 * (1 - suave(1.6, 4.2, x % 6.4)) * suave(0, .5, x % 6.4) : 0; U.delantera.rotation.x = Math.cos(angF) * b; U.delantera.rotation.y = Math.sin(angF) * b;
      giro.rotation.y = q[0] + dx + (falla === 'service' ? Math.sin(t * .0006) * .35 : 0);
      const vis = Math.max(q[3] / (cel ? .94 : .56) / (W / H), q[3] * .72 / (cel ? .94 : .8)), dist = vis / 2 / Math.tan(cam.fov * Math.PI / 360), lx = q[1] * Math.cos(q[0]), lz = -q[1] * Math.sin(q[0]);
      cam.position.set(lx, q[2] + dist * .13, lz + dist); cam.lookAt(lx, q[2], lz); cam.setViewOffset(W, H, cel ? 0 : -.2 * W, 0, W, H);
      return true;
    }

    /* la bici pasa de una sección a la otra */
    const pasar = n => {
      if (n === modo) return; const venia = cv.parentNode; modo = n; if (!n) return;
      U.reposo(); dx = 0; giro.position.x = 0; suma = cuenta = 0; const enTaller = n === 'taller'; sop.visible = enTaller; bici.position.y = enTaller ? alza : 0; U.delantera.rotation.set(0, 0, 0);
      if (enTaller) { piezas.forEach(([k]) => { P[k].position.set(0, 0, 0); P[k].rotation.z = 0 }); q = null; previa = '' } else s = -1;
      const casa = enTaller ? vista : esc; if (venia !== casa) { enTaller ? vista.append(cv) : cielo.after(cv) } sec.classList.toggle('lista', enTaller); medir();
    };
    const ve = { portada: true, taller: false };
    const mirar = (el, n, margen) => new IntersectionObserver(e => { ve[n] = e[e.length - 1].isIntersecting; pasar(ve.taller ? 'taller' : ve.portada ? 'portada' : '') }, { rootMargin: margen }).observe(el);
    mirar(zona, 'portada', '0px'); mirar(sec, 'taller', '120px 0px');

    avisar = despertar; addEventListener('scroll', despertar, { passive: true });
    cv.addEventListener('pointerdown', e => { agarre = e.clientX; cv.setPointerCapture(e.pointerId); despertar() });
    cv.addEventListener('pointermove', e => { if (agarre === null) return; dx += (e.clientX - agarre) * .008; agarre = e.clientX });
    ['pointerup', 'pointercancel'].forEach(n => cv.addEventListener(n, () => { agarre = null }));
    const ro = new ResizeObserver(() => medir()); ro.observe(esc); ro.observe(vista); medir();
  }

  if (raiz.contains('vivo')) {
    const fuente = document.fonts && document.fonts.load ? Promise.race([document.fonts.load('italic 900 40px Archivo'), new Promise(r => setTimeout(r, 1200))]).catch(() => 0) : Promise.resolve();
    fuente.then(() => { try { motor() } catch (e) { raiz.remove('vivo', 'lista'); console.warn(e) } });
  }
}
