/* ===========================================================================
   LA MINI-PÁGINA DE UN CAPÍTULO
   ---------------------------------------------------------------------------
   Un solo renderizador para las diez. Lee `data-cap` del <body>, busca esa
   entrada en CAPS (js/capitulos-data.js) y construye la página.

   Cada sección se dibuja SOLO si tiene contenido. Un capítulo sin trayectoria
   no enseña una trayectoria vacía: enseña una página más corta. Es
   deliberado — ver la nota de arriba de capitulos-data.js.
   =========================================================================== */
(function () {
  'use strict';

  /* LA VERSION DE LAS IMAGENES.
     El CSS y los scripts ya se renuevan solos porque el HTML los pide con
     `?v=`. Las fotos no: `wie/1.jpg` se llama igual antes y despues de
     cambiarla, asi que un movil que la tenga en cache sigue enseñando la cara
     vieja hasta que caduque -GitHub Pages da diez minutos-. Eso fue justo lo
     que le paso a Andres al renovar la directiva de WIE.

     La version se lee de la etiqueta <script> de este mismo fichero, no se
     escribe a mano: asi no hay un segundo numero que acordarse de subir. Si
     el fichero se abre sin `?v=` -desde el disco, por ejemplo- queda vacia y
     las rutas salen como siempre. */
  var V = (function () {
    var yo = document.currentScript ||
             document.querySelector('script[src*="capitulo.js"]');
    var m = yo && yo.src.match(/[?&]v=([^&]+)/);
    return m ? '?v=' + m[1] : '';
  })();

  var $ = function (s, r) { return (r || document).querySelector(s); };

  function el(tag, cls, html) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (html != null) n.innerHTML = html;
    return n;
  }

  function esc(s) {
    return String(s == null ? '' : s)
      .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;');
  }

  /* La última palabra en Caslon itálica, como en «Qué es la *Rama*» de la
     portada. Con dos palabras o menos no se parte: «IEEE EMBS» e «IEEE SIGHT»
     son siglas y en cursiva quedan raras. */
  function caslon(txt) {
    var w = String(txt).trim().split(/\s+/);
    if (w.length < 3) return esc(txt);
    var ultima = w.pop();
    return esc(w.join(' ')) + ' <span class="caslon">' + esc(ultima) + '</span>';
  }

  /* ¿hay algo que dibujar? un array con elementos, o un texto no vacío */
  function hay(x) {
    return Array.isArray(x) ? x.length > 0 : !!(x && String(x).trim());
  }

  /* Añade una sección solo si `contenido` da algo. Devuelve true si la puso. */
  function seccion(destino, id, kicker, titulo, contenido) {
    if (!hay(contenido)) return false;
    var s = el('section', 'capsec');
    s.id = id;
    s.innerHTML =
      '<div class="shell">' +
        '<header class="capsec__head">' +
          '<span class="capsec__k">' + esc(kicker) + '</span>' +
          '<h2 class="capsec__t">' + caslon(titulo) + '</h2>' +
        '</header>' +
        '<div class="capsec__body"></div>' +
      '</div>';
    destino.appendChild(s);
    return $('.capsec__body', s);
  }

  /* Los logotipos de capítulo van de casi cuadrados (WIE, 0,96) a muy
     apaisados (MTT-S, 2,21). Dimensionarlos por ancho fijo —como estaban—
     deja los apaisados con menos de la mitad de presencia: MTT-S salía a
     136×62 frente a los 136×120 de CAS.

     Se igualan por **área**: alto = objetivo / √proporción. Así el cuadrado se
     queda como estaba y el apaisado crece a lo ancho y a lo alto sin pasarse.
     El objetivo vive en el CSS (`--logo-area`) para que siga siendo
     responsivo; aquí solo se hace la raíz, que CSS no lleva de forma fiable. */
  function medirLogo(img) {
    if (!img.naturalWidth || !img.naturalHeight) return;
    var caja = img.closest('.caphero__logo');
    if (!caja) return;
    /* El objetivo se lee de la altura que el CSS ya calculó, no de la variable:
       `getPropertyValue` devuelve el `clamp(...)` **sin resolver** y
       `parseFloat` sobre eso da NaN, así que el tamaño dejaba de ser
       responsivo. Se limpia el estilo en línea primero para no leer el valor
       que pusimos nosotros en la pasada anterior. */
    /* El objetivo se mide con un testigo invisible, no sobre la propia imagen.
       Medir la imagen no funciona: sus propios topes —`max-width`, la relación
       natural— alteran la altura que devuelve el navegador, así que la escala
       se aplicaba sobre un número que ya venía recortado. El testigo solo
       lleva `height: var(--logo-area)` y no tiene nada que lo perturbe. */
    var testigo = caja.querySelector('.caphero__medida');
    if (!testigo) {
      testigo = document.createElement('i');
      testigo.className = 'caphero__medida';
      testigo.setAttribute('aria-hidden', 'true');
      caja.appendChild(testigo);
    }
    var objetivo = testigo.getBoundingClientRect().height || 136;
    /* `--logo-escala` deja corregir un capítulo suelto sin tocar la regla de
       los demás. Igualar por área funciona para casi todos, pero un logotipo
       muy **denso** —EPS lleva cuatro líneas de nombre más la de Yachay— queda
       con el texto ilegible al mismo área que uno de dos líneas. */
    var escala = parseFloat(
      getComputedStyle(caja).getPropertyValue('--logo-escala')) || 1;
    var r = img.naturalWidth / img.naturalHeight;
    var alto = Math.min(objetivo * escala / Math.sqrt(r), objetivo * 1.15);
    img.style.height = Math.round(alto) + 'px';
    img.style.width = 'auto';
  }

  function initLogo() {
    var img = $('.caphero__logo img');
    if (!img) return;
    var medir = function () { medirLogo(img); };
    if (img.complete) medir(); else img.addEventListener('load', medir);
    window.addEventListener('resize', medir, { passive: true });
  }

  function boot() {
    var slug = document.body.getAttribute('data-cap');
    var c = (typeof CAPS !== 'undefined') && CAPS[slug];

    if (!c) {
      console.error('No hay datos para el capítulo "' + slug + '" en CAPS.');
      return;
    }

    /* El acento va en el <body>, no en :root. `.cappage` declara `--cap` y
       esa clase vive en el body: si lo escribiéramos más arriba, la del body
       lo taparía y todo saldría azul IEEE. Con estilo en línea, gana este. */
    document.body.style.setProperty('--cap', c.color || 'var(--ieee-blue)');

    document.title = c.t + ' · IEEE Yachay Tech';

    /* ------------------------------------------------------------- PORTADA */
    var hero = $('.caphero');
    if (hero) {
      /* De fondo, la foto de su directiva con el banderín del capítulo,
         recortada de la portada que publicaron. El campo ASCII se queda
         debajo, apagándose bajo la foto. */
      /* Solo si la hay: `grad` sale de esa misma portada, así que su ausencia
         significa que ese capítulo aún no ha pasado la pieza. Sin ella el hero
         se queda en el campo oscuro, como estaba antes — nunca roto. */
      if (c.grad) {
        hero.style.setProperty('--foto',
          'url("../assets/img/capitulos/hero/' + slug + '.jpg' + V + '")');
        if (hay(c.foco)) hero.style.setProperty('--foco', c.foco);
        hero.classList.add('caphero--foto');
      }
      hero.innerHTML =
        '<div class="ascii-field" aria-hidden="true">' +
          '<pre class="ascii" id="ascii-caps"></pre></div>' +
        '<div class="shell caphero__in"><div class="caphero__col">' +
          '<a class="volver" href="../capitulos.html">' +
            '<span aria-hidden="true">←</span> Capítulos y grupos</a>' +
          /* El logotipo al costado del titular, con un filete entre medias:
             es el mismo montaje del lockup de la portada —marca, filete,
             texto— aplicado al capítulo.

             Con la versión blanca va suelto sobre el campo oscuro, sin plancha
             de papel. Computer Society no tiene blanca, así que ese conserva
             la plancha con su versión en color: es lo que se ve bien, y una
             excepción de una línea vale más que forzar las catorce. */
          '<div class="caphero__ident">' +
            '<span class="caphero__logo' + (c.blanco ? ' is-blanco' : '') +
              '" data-nav-umbral' +
              (c.logoEscala ? ' style="--logo-escala:' + (+c.logoEscala) + '"' : '') +
              '><img src="../assets/img/capitulos/' +
              (c.blanco ? 'blanco/' + esc(slug) + '.png' : esc(c.img)) + V +
              '" alt="Logotipo de ' + esc(c.t) + '"></span>' +
            '<span class="caphero__filete" aria-hidden="true"></span>' +
            '<div class="caphero__titulos">' +
              '<span class="caphero__k">' + esc(c.k) + '</span>' +
              /* Los nombres largos disparan el alto del hero: a partir de 32
                 caracteres el titular baja un peldaño. El umbral bajó de 36 a
                 32 al agrandar el logotipo de EPS —«IEEE Electronics Packaging
                 Society» son 34 y con el logo más ancho caía en cuatro
                 líneas. */
              '<h1 class="caphero__t' + (c.t.length > 32 ? ' is-largo' : '') +
                '">' + caslon(c.t) + '</h1>' +
            '</div>' +
          '</div>' +
        '</div>' +
          /* La fila ocupa el ancho entero del shell: la frase se queda a la
             izquierda y el enlace se va al margen derecho del todo, centrado
             con ella. Por eso sale de la columna estrecha. */
          '<div class="caphero__pie">' +
            (hay(c.lede) ? '<p class="caphero__lede">' + esc(c.lede) + '</p>' : '') +
            '<a class="btn btn--ghost caphero__btn" href="' + esc(c.u) + '" ' +
              'target="_blank" rel="noopener noreferrer">Míralo en IEEE oficial ' +
              '<span class="btn__arrow" aria-hidden="true">↗</span></a>' +
          '</div>' +
        '</div>';
    }

    initLogo();

    var main = $('#cap-main');
    if (!main) return;

    /* --------------------------------------------------- DIRECTIVA, PRIMERO
       Lo pidió Andrés: antes que el resumen. Tiene sentido — a quien entra le
       importa más quién está que la definición del campo, y son las caras las
       que hacen que un capítulo parezca vivo. */
    b = seccion(main, 'directiva', 'Quiénes', 'Quiénes la dirigen', c.board);
    if (b) {
      var g = el('div', 'capboard');
      c.board.forEach(function (m) {
        var foto = hay(m.f)
          ? '<img src="../assets/img/capitulos/' + esc(slug) + '/' + esc(m.f) + V +
            '" alt="' + esc(m.name) + ' — ' + esc(m.role) + '" loading="lazy">'
          : '<span class="capboard__ini" aria-hidden="true">' +
            esc((m.name || '?').trim().charAt(0)) + '</span>';
        var ig = hay(m.ig)
          ? '<a class="capboard__ig" href="https://www.instagram.com/' + esc(m.ig) +
            '/" target="_blank" rel="noopener noreferrer">@' + esc(m.ig) + '</a>'
          : '';
        g.appendChild(el('article', 'capboard__i',
          '<span class="capboard__foto">' + foto + '</span>' +
          '<h3>' + esc(m.name) + '</h3>' +
          '<span class="capboard__rol">' + esc(m.role) + '</span>' +
          (hay(m.curso) ? '<span class="capboard__curso">' + esc(m.curso) +
                          '</span>' : '') + ig));
      });
      b.appendChild(g);
      if (hay(c.advisor)) {
        b.appendChild(el('p', 'capboard__advisor',
          'Advisor: <strong>' + esc(c.advisor) + '</strong>'));
      }
    }

    /* ----------------------------------------------------------- QUÉ SOMOS */
    var b = seccion(main, 'somos', 'Qué es', c.corto || c.t, c.resumen);
    if (b) {
      c.resumen.forEach(function (p) {
        b.appendChild(el('p', 'capsec__p', esc(p)));
      });
    }

    /* --------------------------------------------------------- QUÉ HACEMOS */
    b = seccion(main, 'hacemos', 'Actividad', 'Qué es lo que hacemos', c.hacemos);
    if (b) {
      var rej = el('div', 'caphace');
      c.hacemos.forEach(function (h) {
        rej.appendChild(el('article', 'caphace__i',
          '<h3>' + esc(h.t) + '</h3><p>' + esc(h.d) + '</p>'));
      });
      b.appendChild(rej);
    }

    /* ------------------------------------------------------------- QUÉ ABRE
       Separada de `hacemos` a propósito: aquí van hechos de la sociedad —sus
       revistas, sus congresos, sus programas—, que se pueden afirmar sin
       preguntarle a nadie. `hacemos` queda para las actividades que el
       capítulo haya hecho de verdad, y hasta entonces no se dibuja. */
    b = seccion(main, 'abre', 'Qué abre', 'Lo que se abre al entrar', c.abre);
    if (b) {
      var ra = el('div', 'caphace');
      c.abre.forEach(function (h) {
        ra.appendChild(el('article', 'caphace__i',
          '<h3>' + esc(h.t) + '</h3><p>' + esc(h.d) + '</p>'));
      });
      b.appendChild(ra);
    }

    /* --------------------------------------------------------- TRAYECTORIA */
    b = seccion(main, 'trayectoria', 'Historia', 'Nuestra trayectoria', c.timeline);
    if (b) {
      var ol = el('ol', 'captime');
      c.timeline.forEach(function (h) {
        ol.appendChild(el('li', 'captime__i',
          '<span class="captime__y">' + esc(h.y) + '</span>' +
          '<div class="captime__c">' +
            '<h3>' + esc(h.t) + '</h3>' +
            (hay(h.d) ? '<p>' + esc(h.d) + '</p>' : '') +
            (hay(h.tag) ? '<span class="captime__tag">' + esc(h.tag) + '</span>' : '') +
          '</div>'));
      });
      b.appendChild(ol);
    }

    /* --------------------------------------------------------------- FOTOS */
    b = seccion(main, 'fotos', 'Archivo', 'El archivo del capítulo', c.fotos);
    if (b) {
      var m2 = el('div', 'capfotos');
      c.fotos.forEach(function (f) {
        m2.appendChild(el('figure', 'capfotos__i',
          '<img src="../assets/img/capitulos/' + esc(slug) + '/' + esc(f.f) + V +
          '" alt="' + esc(f.c || '') + '" loading="lazy">' +
          (hay(f.c) ? '<figcaption>' + esc(f.c) + '</figcaption>' : '')));
      });
      b.appendChild(m2);
    }

    /* ---------------------------------------------------------------- PIE
       Este siempre va: es la salida hacia la sociedad y hacia la Rama. */
    var cierre = el('section', 'capcierre');
    cierre.id = 'unete';
    cierre.innerHTML =
      '<div class="shell">' +
        '<h2 class="capsec__t">¿Te interesa ' + esc(c.corto || c.t) + '?</h2>' +
        '<p class="capsec__p">Escríbenos y te contamos cómo entrar. Para ser ' +
        'parte de un capítulo hace falta ser miembro de IEEE.</p>' +
        '<div class="capcierre__btns">' +
          /* Azul, no blanco: el cierre va sobre papel y un botón blanco ahí
             desaparece. */
          '<a class="btn btn--blue" href="../index.html#unete">Únete a la Rama ' +
            '<span class="btn__arrow" aria-hidden="true">↗</span></a>' +
        '</div>' +
      '</div>';
    main.appendChild(cierre);
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', boot);
  } else {
    boot();
  }
})();
