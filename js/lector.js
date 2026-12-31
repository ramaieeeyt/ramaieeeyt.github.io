/* Lector de la revista: pasa las páginas como en un libro.
   Lee window.REVISTA (js/revista-vol2.js). Sin librerías, sin cookies y sin
   pedir nada a otros sitios. */
(function () {
  'use strict';

  var R = window.REVISTA;
  if (!R) return;

  var $ = function (id) { return document.getElementById(id); };
  var mesa = $('mesa'), libro = $('libro'), hIzq = $('h-izq'), hDer = $('h-der');
  var salto = $('salto'), contador = $('contador');
  var indice = $('indice'), bIndice = $('b-indice');
  var lupa = $('lupa'), lupaHojas = $('lupa-hojas');

  var TOTAL = R.textos.length;
  var RAZON = R.ancho / R.alto;
  var sinMovimiento = window.matchMedia('(prefers-reduced-motion: reduce)');

  var actual = 1;      // primera página de lo que se ve
  var doble = false;   // ¿dos páginas a la vez?
  var pendiente = null, animaciones = [];

  salto.max = TOTAL;

  /* ------------------------------------------------------------ páginas */
  function ruta(n) { return R.carpeta + 'p' + (n < 10 ? '0' : '') + n + '.avif?v=' + R.v; }

  function crear(tag, cls) {
    var e = document.createElement(tag);
    if (cls) e.className = cls;
    return e;
  }

  function pagina(n) {
    var caja = crear('div', 'pag');
    if (!n) { caja.classList.add('pag--vacia'); return caja; }

    var img = new Image();
    img.draggable = false;
    img.alt = 'Página ' + n + '. ' + R.textos[n - 1];
    img.onerror = function () { $('aviso').hidden = false; };
    img.src = ruta(n);
    caja.appendChild(img);

    var grano = crear('div', 'pag__grano');
    grano.style.backgroundImage = 'url("' + R.carpeta + 'grano.png?v=' + R.v + '")';
    caja.appendChild(grano);

    R.enlaces.forEach(function (l) {
      if (l[0] !== n) return;
      var a = crear('a', 'pag__enlace');
      a.href = l[5];
      a.draggable = false;
      if (l[5].charAt(0) === '#') a.setAttribute('aria-label', 'Ir a la página ' + l[5].slice(2));
      else {
        if (l[5].indexOf('mailto:') !== 0) { a.target = '_blank'; a.rel = 'noopener noreferrer'; }
        a.setAttribute('aria-label', 'Abrir ' + l[5].replace(/^mailto:|^https?:\/\/(www\.)?/, ''));
      }
      a.style.left = l[1] + '%'; a.style.top = l[2] + '%';
      a.style.width = l[3] + '%'; a.style.height = l[4] + '%';
      caja.appendChild(a);
    });
    return caja;
  }

  function poner(hueco, n) {
    hueco.textContent = '';
    hueco.appendChild(pagina(n));
  }

  var cargadas = {};
  function precargar(n) {
    for (var k = n - 2; k <= n + 4; k++) {
      if (k >= 1 && k <= TOTAL && !cargadas[k]) {
        // pedida y decodificada antes de voltear, para que la hoja no pase en blanco
        cargadas[k] = new Image();
        cargadas[k].src = ruta(k);
        if (cargadas[k].decode) cargadas[k].decode().catch(function () {});
      }
    }
  }

  /* -------------------------------------------------------------- vistas
     En dos páginas: la portada va sola a la derecha, luego 2–3, 4–5… y la
     contraportada sola a la izquierda. */
  function normal(n) {
    n = Math.max(1, Math.min(TOTAL, n | 0 || 1));
    return doble && n > 1 ? n - (n % 2) : n;
  }
  function orden(n) { return doble ? Math.floor(n / 2) : n; }
  function vista(n) {
    if (!doble) return [0, n];
    if (n === 1) return [0, 1];
    return [n, n + 1 <= TOTAL ? n + 1 : 0];
  }
  function visibles() {
    return vista(actual).filter(function (n) { return n; });
  }

  function corrimiento(v) {
    var dx = 0;
    if (doble && !v[0]) dx = -0.25;        // portada: centrada
    else if (doble && !v[1]) dx = 0.25;    // contraportada: centrada
    libro.style.transform = dx ? 'translateX(' + dx * 100 + '%)' : '';
  }

  function pintar() {
    var v = vista(actual);
    poner(hIzq, v[0]);
    poner(hDer, v[1]);
    corrimiento(v);
  }

  function interfaz() {
    var v = visibles();
    contador.textContent = v.join('–') + ' de ' + TOTAL;
    salto.value = actual;
    var enInicio = actual === 1, enFin = orden(actual) === orden(TOTAL);
    Array.prototype.forEach.call(document.querySelectorAll('[data-paso]'), function (b) {
      b.disabled = +b.getAttribute('data-paso') < 0 ? enInicio : enFin;
    });
    var ultimo = v[v.length - 1], marcado = null;
    Array.prototype.forEach.call(indice.querySelectorAll('button[data-pagina]'), function (b) {
      b.removeAttribute('aria-current');
      if (+b.getAttribute('data-pagina') <= ultimo) marcado = b;
    });
    if (marcado) marcado.setAttribute('aria-current', 'true');
    try { history.replaceState(null, '', actual > 1 ? '#p' + actual : location.pathname + location.search); } catch (e) { /* abierto desde el disco */ }
  }

  /* -------------------------------------------------------------- pasar */
  function asentar() {
    animaciones.forEach(function (a) { a.onfinish = null; a.cancel(); });
    animaciones = [];
    if (pendiente) { var f = pendiente; pendiente = null; f(); }
  }

  function cara(n, dorso) {
    var c = crear('div', 'cara' + (dorso ? ' cara--dorso' : ''));
    var p = pagina(n);
    if (!n) p.classList.replace('pag--vacia', 'pag--papel');
    c.appendChild(p);
    c.appendChild(crear('div', 'cara__sombra'));
    return c;
  }

  function voltear(antes, despues, dir) {
    var hoja, desde = 0, hasta, alFinal;

    if (doble && dir > 0) {
      poner(hDer, despues[1]);
      hoja = crear('div', 'hoja hoja--der');
      hoja.appendChild(cara(antes[1]));
      hoja.appendChild(cara(despues[0], true));
      hasta = -180;
      alFinal = function () { poner(hIzq, despues[0]); };
    } else if (doble) {
      poner(hIzq, despues[0]);
      hoja = crear('div', 'hoja hoja--izq');
      hoja.appendChild(cara(antes[0]));
      hoja.appendChild(cara(despues[1], true));
      hasta = 180;
      alFinal = function () { poner(hDer, despues[1]); };
    } else {
      hoja = crear('div', 'hoja hoja--der');
      hoja.appendChild(cara(dir > 0 ? antes[1] : despues[1]));
      hoja.appendChild(cara(0, true));
      if (dir > 0) { poner(hDer, despues[1]); hasta = -180; alFinal = function () {}; }
      else { desde = -180; hasta = 0; alFinal = function () { poner(hDer, despues[1]); }; }
    }

    libro.appendChild(hoja);
    corrimiento(despues);
    pendiente = function () { alFinal(); hoja.remove(); };

    var opciones = { duration: doble ? 720 : 560, easing: 'cubic-bezier(.45,.05,.25,1)', fill: 'forwards' };
    var giro = hoja.animate(
      [{ transform: 'rotateY(' + desde + 'deg)' }, { transform: 'rotateY(' + hasta + 'deg)' }], opciones);
    animaciones = [giro];
    if (!doble) Array.prototype.forEach.call(hoja.querySelectorAll('.cara'), function (c) {
      animaciones.push(c.animate(dir > 0
        ? [{ opacity: 1 }, { opacity: 1, offset: 0.5 }, { opacity: 0 }]
        : [{ opacity: 0 }, { opacity: 1, offset: 0.5 }, { opacity: 1 }], opciones));
    });
    Array.prototype.forEach.call(hoja.querySelectorAll('.cara__sombra'), function (s) {
      animaciones.push(s.animate([{ opacity: 0 }, { opacity: 0.75, offset: 0.5 }, { opacity: 0 }], opciones));
    });
    giro.onfinish = asentar;
  }

  function ir(n, conGiro) {
    asentar();
    var destino = normal(n);
    if (destino === actual) { interfaz(); return; }
    var antes = vista(actual), dir = destino > actual ? 1 : -1;
    var vecina = Math.abs(orden(destino) - orden(actual)) === 1;
    actual = destino;
    precargar(actual);
    if (conGiro !== false && vecina && !sinMovimiento.matches && hDer.animate) voltear(antes, vista(actual), dir);
    else pintar();
    interfaz();
  }

  function paso(dir) {
    var v = visibles();
    ir(dir > 0 ? v[v.length - 1] + 1 : actual - 1);
  }

  /* ------------------------------------------------------------- medidas */
  function medir() {
    var W = mesa.clientWidth, H = mesa.clientHeight;
    var ancha = W > 760 && W / H > 1.05;
    var margenX = W > 760 ? 130 : 16, margenY = W > 760 ? 36 : 14;
    var pw = Math.floor(Math.min((W - margenX) / (ancha ? 2 : 1), (H - margenY) * RAZON));
    document.documentElement.style.setProperty('--pw', pw + 'px');
    document.documentElement.style.setProperty('--ph', Math.round(pw / RAZON) + 'px');
    if (ancha !== doble || !hDer.firstChild) {
      asentar();
      doble = ancha;
      libro.classList.toggle('libro--simple', !doble);
      actual = normal(actual);
      pintar();
      interfaz();
    }
  }

  /* -------------------------------------------------------------- índice */
  function abrirIndice(si) {
    indice.hidden = !si;
    bIndice.setAttribute('aria-expanded', String(si));
    if (si) {
      var b = indice.querySelector('[aria-current="true"]') || indice.querySelector('button');
      b.focus({ preventScroll: true });
      b.scrollIntoView({ block: 'center' });
    }
  }

  (function () {
    var cerrar = crear('button', 'boton indice__cerrar');
    cerrar.type = 'button';
    cerrar.textContent = 'Cerrar';
    cerrar.onclick = function () { abrirIndice(false); bIndice.focus(); };
    indice.appendChild(cerrar);
    R.indice.forEach(function (grupo) {
      var h = crear('h2');
      h.textContent = grupo[0];
      indice.appendChild(h);
      grupo[1].forEach(function (e) {
        var b = crear('button'), num = crear('b'), t = crear('span');
        b.type = 'button';
        b.setAttribute('data-pagina', e[0]);
        num.textContent = e[0];
        t.textContent = e[1];
        b.appendChild(num); b.appendChild(t);
        b.onclick = function () { abrirIndice(false); ir(e[0], false); };
        indice.appendChild(b);
      });
    });
  })();
  bIndice.onclick = function () { abrirIndice(indice.hidden); };

  /* ---------------------------------------------------------------- lupa */
  var antesDeLupa = null;
  function abrirLupa() {
    asentar();
    antesDeLupa = document.activeElement;
    lupaHojas.textContent = '';
    visibles().forEach(function (n) { lupaHojas.appendChild(pagina(n)); });
    lupa.hidden = false;
    lupa.scrollTop = 0;
    lupa.scrollLeft = 0;
    $('lupa-cerrar').focus();
  }
  function cerrarLupa() {
    lupa.hidden = true;
    if (antesDeLupa && antesDeLupa.focus) antesDeLupa.focus();
  }
  $('b-ampliar').onclick = abrirLupa;
  $('lupa-cerrar').onclick = cerrarLupa;

  // con el ratón, la página ampliada se arrastra
  var arrastre = null;
  lupa.addEventListener('pointerdown', function (e) {
    if (e.pointerType !== 'mouse' || e.button !== 0 || e.target.closest('a,button')) return;
    arrastre = { x: e.clientX, y: e.clientY, l: lupa.scrollLeft, t: lupa.scrollTop };
    lupa.classList.add('arrastrando');
    e.preventDefault();
  });
  window.addEventListener('pointermove', function (e) {
    if (!arrastre) return;
    lupa.scrollLeft = arrastre.l - (e.clientX - arrastre.x);
    lupa.scrollTop = arrastre.t - (e.clientY - arrastre.y);
  });
  window.addEventListener('pointerup', function () {
    arrastre = null;
    lupa.classList.remove('arrastrando');
  });

  /* ------------------------------------------------ clic, dedo y rueda */
  Array.prototype.forEach.call(document.querySelectorAll('[data-paso]'), function (b) {
    b.addEventListener('click', function () { paso(+b.getAttribute('data-paso')); });
  });

  function conZoom() {
    return window.visualViewport && window.visualViewport.scale > 1.05;
  }

  var toque = null, deslizo = false;
  mesa.addEventListener('pointerdown', function (e) {
    deslizo = false;
    if (e.button !== 0 || !e.isPrimary) { toque = null; return; }
    toque = { x: e.clientX, y: e.clientY, sobre: e.target };
  });
  mesa.addEventListener('pointercancel', function () { toque = null; });
  mesa.addEventListener('pointerup', function (e) {
    if (!toque || !e.isPrimary) return;
    var dx = e.clientX - toque.x, dy = e.clientY - toque.y, sobre = toque.sobre;
    toque = null;
    if (conZoom() || sobre.closest('button')) return;
    if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy) * 1.2) { deslizo = true; paso(dx < 0 ? 1 : -1); return; }
    if (sobre.closest('a')) return;
    if (Math.abs(dx) > 8 || Math.abs(dy) > 8 || !sobre.closest('.pag:not(.pag--vacia)')) return;
    // un clic: la página derecha avanza y la izquierda retrocede
    if (doble) paso(sobre.closest('.hueco--izq') ? -1 : 1);
    else {
      var r = libro.getBoundingClientRect();
      paso(e.clientX < r.left + r.width * 0.35 ? -1 : 1);
    }
  });

  mesa.addEventListener('click', function (e) {
    if (!deslizo) return;
    deslizo = false;
    e.preventDefault();
  }, true);

  // con la pantalla ampliada con dos dedos, el dedo mueve la vista y no pasa páginas
  if (window.visualViewport) window.visualViewport.addEventListener('resize', function () {
    mesa.classList.toggle('mesa--zoom', !!conZoom());
  });

  // una vuelta por gesto de rueda o trackpad
  var acumulado = 0, frenado = false, reposo;
  mesa.addEventListener('wheel', function (e) {
    if (e.ctrlKey || conZoom()) return;
    e.preventDefault();
    var d = Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    if (e.deltaMode === 1) d *= 32;
    clearTimeout(reposo);
    reposo = setTimeout(function () { acumulado = 0; frenado = false; }, 180);
    if (frenado) return;
    acumulado += d;
    if (Math.abs(acumulado) > 40) {
      paso(acumulado > 0 ? 1 : -1);
      acumulado = 0;
      frenado = true;
    }
  }, { passive: false });

  /* -------------------------------------------------------------- teclas */
  document.addEventListener('keydown', function (e) {
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    if (e.key === 'Escape') {
      if (!lupa.hidden) cerrarLupa();
      else if (!indice.hidden) { abrirIndice(false); bIndice.focus(); }
      return;
    }
    if (!lupa.hidden) return;
    var t = e.target;
    if (t === salto) return;                           // el control ya usa las flechas
    if ((e.key === ' ' || e.key === 'Enter') && t.closest && t.closest('button,a')) return;
    var k = e.key;
    if (k === 'ArrowRight' || k === 'PageDown' || k === ' ') { e.preventDefault(); paso(1); }
    else if (k === 'ArrowLeft' || k === 'PageUp') { e.preventDefault(); paso(-1); }
    else if (k === 'Home') { e.preventDefault(); ir(1, false); }
    else if (k === 'End') { e.preventDefault(); ir(TOTAL, false); }
    else if (k === '+' || k === 'z') { e.preventDefault(); abrirLupa(); }
  });

  salto.addEventListener('input', function () { contador.textContent = salto.value + ' de ' + TOTAL; });
  salto.addEventListener('change', function () { ir(+salto.value, false); });

  /* --------------------------------------------------- pantalla completa */
  var completa = $('b-completa');
  if (document.documentElement.requestFullscreen) {
    completa.hidden = false;
    completa.onclick = function () {
      if (document.fullscreenElement) document.exitFullscreen();
      else document.documentElement.requestFullscreen();
    };
  }

  /* -------------------------------------------------------------- arranque */
  function deLaDireccion() {
    var m = /^#p(\d+)$/.exec(location.hash);
    return m ? +m[1] : 1;
  }
  window.addEventListener('hashchange', function () {
    if (!lupa.hidden) cerrarLupa();
    ir(deLaDireccion(), false);
  });

  var espera;
  window.addEventListener('resize', function () {
    clearTimeout(espera);
    espera = setTimeout(medir, 120);
  });

  actual = deLaDireccion();
  medir();
  precargar(actual);
})();
