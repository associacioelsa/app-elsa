/*
 * ELSA — app dels conductors i de l'oficina, DISSENY NOU (direcció A «Nit d'Elsa», validada per l'Albert el 28/12/2026).
 * Les dades les guarda i les llegeix Google (full "Elsa · Assistència"). Aquí només hi ha el dibuix i el funcionament
 * de la pantalla: cap dada de ningú.
 *
 * Tot el que fa l'app antiga (app.js) hi és igual: fitxar, desfer, ajustos de 8 h, canviar l'hora, marcar i anul·lar
 * faltes (tots els trajectes, motius, dies i baixes), «torna a venir», el missatge per al WhatsApp, Mapa i trucar, i a
 * l'oficina, corregir fitxatges, afegir un dia oblidat i validar jornades obertes. Només canvia com es veu:
 * - pantalla d'entrada amb el logo; mode fosc, clar o automàtic;
 * - anell de la jornada (de 7 a 19 h, una volta de rellotge) amb trossos de feina i de pausa;
 * - menú flotant de baix (Ruta, El temps, Incidències, Jo / Equip), amb la peça blava elàstica;
 * - les pestanyes del temps i de les incidències només surten si Google n'envia (camps temps i incidencies).
 *
 * Des del 29/12/2026 el fan servir l'oficina i els conductors. L'app antiga (app.js, estil.css) queda només com a recanvi.
 *
 * Rutes del Consorci Gironès-Salt (des del gener de 2027): si Google envia consorci = true, la ruta té només MATÍ i TARDA
 * (camp blocs) i, a més de les persones, targetes de PARADA i de CENTRE d'un altre color. Tocant-les surten els botons
 * Mapa i WhatsApp («Ja sortim de…»: el conductor tria el grup). Les faltes es marquen igual (a Google van a part:
 * només són per a estadística).
 */
(function () {
  'use strict';

  window.ELSA_NOU = true;
  var API = window.ELSA_API;
  var BLOCS = ['MATÍ', 'MIGDIA', 'TARDA'];
  var NOMS_BLOC = { 'MATÍ': 'Matí', 'MIGDIA': 'Migdia', 'TARDA': 'Tarda' };
  var DIES = ['Diumenge', 'Dilluns', 'Dimarts', 'Dimecres', 'Dijous', 'Divendres', 'Dissabte'];
  var DIES_C = ['DG', 'DL', 'DT', 'DC', 'DJ', 'DV', 'DS'];
  var MESOS_C = ['GEN', 'FEB', 'MAR', 'ABR', 'MAI', 'JUN', 'JUL', 'AGO', 'SET', 'OCT', 'NOV', 'DES'];

  var E = null;              // estat confirmat per Google
  // tab: ruta | temps | incid | jo (conductor) | equip (oficina). pagina: 'fitxatges' quan l'oficina és a Equip.
  var vista = { data: '', conductor: '', bloc: '', pagina: '', previa: false, tab: 'ruta', incObert: '' };
  var enviant = false;       // hi ha un fitxatge viatjant cap a Google
  var rellotge = null, darreraCarrega = 0;
  var animar = true;         // les animacions d'entrada (files, anell) només quan canvia la pantalla, no en refrescar
  var blocVell = null;       // per moure la peça de MATÍ / MIGDIA / TARDA des d'on era
  var app = document.getElementById('app');

  // ───────── Aparença: automàtic (com el mòbil), fosc o clar ─────────
  var fosc = window.matchMedia ? window.matchMedia('(prefers-color-scheme: dark)') : null;
  function aparenca() { try { return localStorage.getItem('elsa_aparenca') || 'auto'; } catch (e) { return 'auto'; } }
  function aplicaAparenca() {
    var a = aparenca();
    var mode = a === 'auto' ? (fosc && !fosc.matches ? 'clar' : 'fosc') : a;
    document.documentElement.setAttribute('data-mode', mode);
    var tc = document.querySelector('meta[name=theme-color]');
    if (tc) tc.setAttribute('content', mode === 'fosc' ? '#000046' : '#dfe2fb');
  }
  aplicaAparenca();
  if (fosc && fosc.addEventListener) fosc.addEventListener('change', aplicaAparenca);

  // ───────── Pantalla d'entrada: logo blanc sobre el blau d'Elsa mentre es carrega ─────────
  var entrada = el('div', 'entrada');
  var logo = el('img'); logo.src = 'logo-elsa.png'; logo.alt = 'Associació Elsa';
  var barra = el('div', 'carrega'); barra.appendChild(el('i'));
  entrada.appendChild(logo); entrada.appendChild(barra);
  document.body.appendChild(entrada);
  var entradaDes = Date.now();
  function treuEntrada() {
    if (!entrada) return;
    var e = entrada; entrada = null;
    setTimeout(function () { e.classList.add('fora'); setTimeout(function () { e.remove(); }, 700); }, Math.max(0, 1000 - (Date.now() - entradaDes)));
  }

  // ───────── La clau ─────────
  // L'enllaç és https://app.elsa.cat/#k=CLAU: el que va després de # no s'envia mai a cap servidor.
  function clauDe(text) { var m = String(text || '').match(/[#?&]k=([0-9a-f]{32})/); return m ? m[1] : ''; }
  function desaClau(k) { try { localStorage.setItem('elsa_clau', k); } catch (e) { /* sense memòria */ } }
  // Banc de proves (prototip.html): no fa servir cap clau ni parla amb Google.
  var PROTOTIP = window.ELSA_PROTOTIP || null;
  var clau = PROTOTIP ? 'prototip' : clauDe(location.hash) || clauDe(location.search);
  if (PROTOTIP) { /* res */ }
  else if (clau) { desaClau(clau); history.replaceState(null, '', location.pathname); }
  else { try { clau = localStorage.getItem('elsa_clau') || ''; } catch (e) { clau = ''; } }

  if ('serviceWorker' in navigator) { try { navigator.serviceWorker.register('sw.js'); } catch (e) { /* res */ } }

  // ───────── Eines ─────────
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function boto(cls, fn, text) { var b = el('button', cls, text); b.addEventListener('click', fn); return b; }
  function vibra(p) { try { if (navigator.vibrate) navigator.vibrate(p || 40); } catch (e) { /* iPhone: no vibra */ } }
  function dosX(n) { return (n < 10 ? '0' : '') + n; }
  function minuts(h) { var p = String(h).split(':'); return +p[0] * 60 + +p[1]; }
  function hhmm(m) { return dosX(Math.floor(m / 60)) + ':' + dosX(m % 60); }
  function araMin() { var d = new Date(); return d.getHours() * 60 + d.getMinutes(); }
  function avuiMobil() { var d = new Date(); return d.getFullYear() + '-' + dosX(d.getMonth() + 1) + '-' + dosX(d.getDate()); }
  function curta(iso) { return iso ? iso.slice(8, 10) + '/' + iso.slice(5, 7) : ''; }
  function dataDe(iso) { var p = iso.split('-'); return new Date(+p[0], +p[1] - 1, +p[2], 12); }
  function diaSetmana(iso) { return DIES[dataDe(iso).getDay()] + ' ' + curta(iso); }
  function nomBonic(n) { n = String(n || '').toLowerCase(); return n.charAt(0).toUpperCase() + n.slice(1); }
  function durada(m) { return Math.floor(m / 60) + 'h ' + dosX(m % 60) + 'm'; }
  function copia(o) { return JSON.parse(JSON.stringify(o)); }
  // Un dibuix SVG fet de text (només amb dibuixos nostres: mai amb dades que arriben de fora).
  function svg(text) { var t = document.createElement('template'); t.innerHTML = text.trim(); return t.content.firstChild; }
  function obert() {
    return document.getElementById('capa').classList.contains('oberta') || document.getElementById('dialeg').classList.contains('obert');
  }

  function mostraAvis(text, bo) {
    var a = document.getElementById('avis');
    a.textContent = text; a.classList.toggle('bo', !!bo); a.classList.add('vist');
    clearTimeout(mostraAvis.t); mostraAvis.t = setTimeout(function () { a.classList.remove('vist'); }, bo ? 2600 : 6000);
  }

  // Pregunta amb dos botons (substitueix el confirm() del navegador). Torna una promesa amb true/false.
  function pregunta(text, si, no) {
    return new Promise(function (resol) {
      var d = document.getElementById('dialeg'), c = document.getElementById('caixa');
      c.innerHTML = '';
      c.appendChild(el('p', null, text));
      var bs = el('div', 'botons2');
      bs.appendChild(boto('no', function () { d.classList.remove('obert'); resol(false); }, no || 'No'));
      bs.appendChild(boto('si', function () { d.classList.remove('obert'); resol(true); }, si || 'Sí'));
      c.appendChild(bs);
      d.classList.add('obert');
    });
  }

  // ───────── Icones (línia, del color del text) ─────────
  function ic(d, m) {
    return '<svg viewBox="0 0 24 24" width="' + (m || 24) + '" height="' + (m || 24) + '" fill="none" stroke="currentColor" stroke-width="2" ' +
      'stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + d + '</svg>';
  }
  var IC = {
    ruta: '<circle cx="6" cy="19" r="2.5"/><circle cx="18" cy="5" r="2.5"/><path d="M8.5 19H15a3.5 3.5 0 0 0 0-7H9a3.5 3.5 0 0 1 0-7h6.5"/>',
    incid: '<path d="M10.3 3.9L2.4 18a2 2 0 0 0 1.7 3h15.8a2 2 0 0 0 1.7-3L13.7 3.9a2 2 0 0 0-3.4 0z"/><path d="M12 9v4M12 17h.01"/>',
    jo: '<circle cx="12" cy="8" r="4"/><path d="M4 21a8 8 0 0 1 16 0"/>',
    equip: '<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20a6.5 6.5 0 0 1 13 0"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18.5 20a6.5 6.5 0 0 0-3-5.5"/>',
    mapa: '<path d="M12 21s-7-6.2-7-11.5a7 7 0 0 1 14 0C19 14.8 12 21 12 21z"/><circle cx="12" cy="9.5" r="2.5"/>',
    wa: '<path d="M3.5 20.5l1.3-4A8.5 8.5 0 1 1 8 19.6z"/><path d="M9 9.5c0 3 2.5 5.5 5.5 5.5l1.2-1.4-2-1-1 .8a4 4 0 0 1-2.1-2.1l.8-1-1-2z"/>',
    tel: '<path d="M22 16.9v3a2 2 0 0 1-2.2 2A19.8 19.8 0 0 1 2.1 4.2 2 2 0 0 1 4.1 2h3a2 2 0 0 1 2 1.7c.1.9.4 1.8.7 2.7a2 2 0 0 1-.5 2.1L8 9.8a16 16 0 0 0 6 6l1.3-1.3a2 2 0 0 1 2.1-.4c.9.3 1.8.6 2.7.7a2 2 0 0 1 1.7 2z"/>',
  };
  // El cel en línia, per al menú de baix (sense colors, com va demanar l'Albert).
  var CEL_LINIA = {
    sol: '<circle cx="12" cy="12" r="4"/><path d="M12 2.5v2M12 19.5v2M2.5 12h2M19.5 12h2M5.3 5.3l1.4 1.4M17.3 17.3l1.4 1.4M5.3 18.7l1.4-1.4M17.3 6.7l1.4-1.4"/>',
    lluna: '<path d="M20 14.5A8 8 0 1 1 9.5 4a6.5 6.5 0 0 0 10.5 10.5z"/>',
    'sol-nuvol': '<circle cx="8" cy="8" r="3"/><path d="M8 2.5v1M3.3 4.3l.7.7M2.5 8h1M12.7 4.3l-.7.7"/><path d="M9 20h8.5a3.5 3.5 0 0 0 .4-6.98A5 5 0 0 0 8.4 12.3 3.9 3.9 0 0 0 9 20z"/>',
    nuvol: '<path d="M7 18h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.6 9.2 4.4 4.4 0 0 0 7 18z"/>',
    pluja: '<path d="M7 15h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.6 6.2 4.4 4.4 0 0 0 7 15z"/><path d="M8 18.5l-.8 2M12 18.5l-.8 2M16 18.5l-.8 2"/>',
    tempesta: '<path d="M7 14h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.6 5.2 4.4 4.4 0 0 0 7 14z"/><path d="M12.5 15l-2 3.5h3l-2 3.5"/>',
    neu: '<path d="M7 14h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.6 5.2 4.4 4.4 0 0 0 7 14z"/><path d="M8 18h.01M12 20h.01M16 18h.01M10 22h.01M14 22h.01"/>',
    boira: '<path d="M7 12h10a4 4 0 0 0 .5-7.97A5.5 5.5 0 0 0 6.6 3.2"/><path d="M3 16h18M5 20h14"/>',
  };
  function celLinia(icona, nit) {
    if (icona === 'pluja-sol') icona = 'pluja';
    if (nit && (icona === 'sol' || icona === 'sol-nuvol')) icona = icona === 'sol' ? 'lluna' : 'nuvol';
    return ic(CEL_LINIA[icona] || CEL_LINIA.nuvol, 24);
  }
  // El cel en color, per a la pantalla del temps.
  function celColor(t, nit, m) {
    var NUV = '<path style="fill:var(--nuvol)" d="M7.5 19.5h9.2a4.1 4.1 0 0 0 .6-8.15A5.6 5.6 0 0 0 6.8 10.4 4.6 4.6 0 0 0 7.5 19.5z"/>';
    var raigs = '';
    for (var k = 0; k < 8; k++) {
      var a = k * Math.PI / 4;
      raigs += '<line x1="' + (8.5 + Math.cos(a) * 5.6).toFixed(1) + '" y1="' + (8 + Math.sin(a) * 5.6).toFixed(1) + '" x2="' + (8.5 + Math.cos(a) * 7.6).toFixed(1) +
        '" y2="' + (8 + Math.sin(a) * 7.6).toFixed(1) + '" stroke="#FFC93C" stroke-width="1.5" stroke-linecap="round"/>';
    }
    var SOL = nit ? '<path fill="#e9e3a6" d="M12.5 10.8A5 5 0 1 1 6.7 3.6a4 4 0 0 0 5.8 7.2z"/>' : '<g class="sol-r" style="transform-origin:8.5px 8px"><circle cx="8.5" cy="8" r="3.6" fill="#FFC93C"/>' + raigs + '</g>';
    var GOTES = '<g class="gotes" stroke="#4EA8FF" stroke-width="1.7" stroke-linecap="round"><line x1="9" y1="21" x2="8.3" y2="23"/><line x1="12.5" y1="21" x2="11.8" y2="23"/><line x1="16" y1="21" x2="15.3" y2="23"/></g>';
    var LLAMP = '<path d="M13 19.5l-2 3h2.4l-1.6 2.5" fill="none" stroke="#FFC93C" stroke-width="1.6" stroke-linecap="round" stroke-linejoin="round"/>';
    var NEU = '<g fill="#cfe6ff"><circle cx="9" cy="22" r="1"/><circle cx="12.5" cy="23.2" r="1"/><circle cx="16" cy="22" r="1"/></g>';
    var BOIRA = '<g stroke="var(--nuvol)" stroke-width="1.6" stroke-linecap="round"><line x1="4" y1="21.5" x2="20" y2="21.5"/><line x1="6" y1="24" x2="18" y2="24"/></g>';
    var cos = t === 'sol' ? (nit ? SOL.replace('d="M12.5', 'transform="translate(3 3)" d="M12.5') : SOL.replace(/8\.5/g, '12').replace('cy="8"', 'cy="12"').replace('8px', '12px'))
      : t === 'sol-nuvol' ? SOL + NUV : t === 'pluja' ? NUV + GOTES : t === 'pluja-sol' ? SOL + NUV + GOTES : t === 'tempesta' ? NUV + LLAMP
        : t === 'neu' ? NUV + NEU : t === 'boira' ? NUV + BOIRA : NUV;
    return '<svg class="ic-temps" viewBox="0 0 24 25" width="' + m + '" height="' + m + '" aria-hidden="true">' + cos + '</svg>';
  }

  // ───────── Parlar amb Google ─────────
  function api(op, args) {
    if (PROTOTIP) return PROTOTIP.api(op, args, { data: vista.data, conductor: vista.conductor });   // banc de proves: no surt res del mòbil
    var ctrl = window.AbortController ? new AbortController() : null;
    var t = setTimeout(function () { if (ctrl) ctrl.abort(); }, 40000);
    return fetch(API, {
      method: 'POST', redirect: 'follow', signal: ctrl ? ctrl.signal : undefined,
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({ k: clau, op: op, args: args || [], data: vista.data, conductor: vista.conductor }),
    }).then(function (r) { return r.json(); }).then(function (r) {
      clearTimeout(t);
      if (!r.ok) throw new Error(r.error || 'Error');
      return r;
    }, function (e) {
      clearTimeout(t);
      var err = new Error(e && e.name === 'AbortError' ? 'Sense resposta' : 'Sense connexió');
      err.xarxa = true;   // no sabem si Google ho ha arribat a desar
      throw err;
    });
  }

  // Dia i conductor triats (oficina). Si canvien mentre arriba una resposta, aquella resposta ja no val.
  function triat() { return vista.data + '|' + vista.conductor; }

  function carrega(primer) {
    if (primer) { pintaCarregant(); animar = true; }
    var demanat = triat();
    return api('estat').then(function (r) {
      if (demanat !== triat()) return;
      var y = window.scrollY; E = r.estat; darreraCarrega = Date.now(); pinta(); if (!primer) window.scrollTo(0, y);
      treuEntrada();
    }, function (e) {
      treuEntrada();
      if (/Enllaç no vàlid/.test(e.message)) return pintaSenseClau(true);
      if (primer || !E) { pintaError(e.message); } else mostraAvis('No s\'ha pogut actualitzar. ' + e.message + '.');
    });
  }

  // Fa una acció a Google. Abans, la pantalla ja s'ha canviat (resposta instantània).
  // Si falla: torna a l'estat confirmat, vibra i avisa.
  var ocupat = false;   // una acció cada vegada (si no, una resposta vella podria trepitjar-ne una de nova)
  function fes(nom, args, abans) {
    if (ocupat) { mostraAvis('Espera un moment: s\'està desant l\'anterior.'); return Promise.reject(new Error('ocupat')); }
    ocupat = true;
    var confirmat = copia(E), demanat = triat();
    if (abans) { abans(); pinta(); }
    return api(nom, args).then(function (r) {
      ocupat = false;
      var res = r.resultat;
      if (res.estat && demanat === triat()) { E = res.estat; darreraCarrega = Date.now(); pinta(); } else carrega();
      return res.res;
    }, function (e) {
      ocupat = false;
      E = confirmat; pinta();
      vibra([90, 60, 90]);
      if (e.xarxa) {
        // Pot ser que Google sí que ho hagi desat: es torna a demanar com està tot.
        mostraAvis('Connexió dolenta. Comprovant si s\'ha desat… Si no surt a la pantalla, torna-ho a provar.');
        carrega();
      } else {
        mostraAvis('NO S\'HA GUARDAT. ' + e.message.replace(/\.?$/, '.'));
      }
      throw e;
    });
  }

  // ───────── Càlculs de la jornada (els mateixos que fa Google, per poder respondre a l'instant) ─────────
  function calculaJornada(fets) {
    var tancat = 0, obert = null, iniciPausa = null, ultim = fets.length ? fets[fets.length - 1].tipus : '';
    var noTreballa = fets.some(function (f) { return f.tipus === 'No treballa'; });
    var trams = [];   // per a l'anell
    fets.forEach(function (f) {
      if (!/^\d\d:\d\d$/.test(f.hora)) return;
      var m = minuts(f.hora);
      if (f.tipus === 'Entrada' || (f.tipus === 'Fi pausa' && obert === null)) {
        if (iniciPausa !== null) { trams.push({ de: iniciPausa, a: m, pausa: true }); iniciPausa = null; }
        obert = m;
      } else if ((f.tipus === 'Inici pausa' || f.tipus === 'Sortida') && obert !== null) {
        tancat += m - obert; trams.push({ de: obert, a: m }); obert = null;
        if (f.tipus === 'Inici pausa') iniciPausa = m;
      }
    });
    var ara = araMin();
    var mins = tancat + (obert !== null ? Math.max(0, ara - obert) : 0);
    if (obert !== null) trams.push({ de: obert, a: ara });
    if (iniciPausa !== null && ultim === 'Inici pausa') trams.push({ de: iniciPausa, a: ara, pausa: true });
    var possibles = noTreballa ? [] : !ultim ? ['Entrada'] : (ultim === 'Entrada' || ultim === 'Fi pausa') ? ['Inici pausa', 'Sortida'] : ultim === 'Inici pausa' ? ['Fi pausa'] : [];
    var hora8h = '';
    if (obert !== null && !noTreballa && tancat < E.minutsJornada) {
      var m8 = obert + E.minutsJornada - tancat;
      if (m8 <= 23 * 60 + 59) hora8h = hhmm(m8);
    }
    return { minuts: mins, treballant: obert !== null && !noTreballa, enPausa: ultim === 'Inici pausa', pausaDes: iniciPausa,
      acabada: noTreballa || ultim === 'Sortida', possibles: possibles, trams: trams, hora8h: hora8h };
  }

  // ───────── Pantalles ─────────
  var despres = [];   // coses que s'han de fer quan la pantalla ja és dibuixada (mesures per a les peces que llisquen)
  function pinta() {
    if (rellotge) { clearInterval(rellotge); rellotge = null; }
    app.innerHTML = '';
    despres = [];
    if (!E) return;
    var oficina = E.qui.rol === 'Oficina';
    // Si el temps o les incidències no arriben (encara no instal·lat, o ha fallat), la pestanya no hi és.
    if ((vista.tab === 'temps' && !E.temps) || (vista.tab === 'incid' && !E.incidencies) ||
      (vista.tab === 'jo' && oficina) || (vista.tab === 'equip' && !oficina)) {
      vista.tab = 'ruta';
      if (oficina && vista.pagina) return vesAOficina('');   // ve d'Equip: torna a un dia i conductor amb ruta
    }
    app.className = animar ? 'entra' : '';
    if (vista.tab === 'temps') pintaTemps();
    else if (vista.tab === 'incid') pintaIncidencies();
    else if (vista.tab === 'jo') pintaJo();
    else if (oficina) { if (vista.tab === 'equip') pintaEquip(); else pintaOficina(); }
    else if (!E.jornada.fets.length) pintaInici();
    else { vista.previa = false; pintaJornada(); }
    posaMenu();
    var fer = despres; animar = false;
    requestAnimationFrame(function () { fer.forEach(function (f) { f(); }); });
  }

  function capcalera(petit, gran) {
    var t = el('div', 'top');
    var s = el('div', 'salut');
    s.appendChild(el('small', null, petit));
    s.appendChild(el('b', null, gran));
    if (PROTOTIP) s.addEventListener('click', tresTocs);
    t.appendChild(s);
    if (PROTOTIP) t.appendChild(el('span', 'marca-proto', 'PROTOTIP'));
    return t;
  }

  // Banc de proves: tres tocs seguits a la salutació tornen a començar (ruta nova, sense fitxatges).
  var tocs = [];
  function tresTocs() {
    var ara = Date.now();
    tocs = tocs.filter(function (t) { return ara - t < 1200; }).concat(ara);
    if (tocs.length < 3 || ocupat) return;
    tocs = [];
    reiniciaPrototip();
  }
  function reiniciaPrototip(rol) {
    PROTOTIP.reinicia(rol); vista = { data: '', conductor: '', bloc: '', pagina: '', previa: false, tab: 'ruta', incObert: '' };
    enviant = false; tanca(); vibra(60); window.scrollTo(0, 0); carrega(true);
  }

  // Pantalla de càrrega: formes grises que brillen.
  function pintaCarregant() {
    app.innerHTML = '';
    var w = el('div');
    var a = el('div', 'sk'); a.style.cssText = 'width:120px;height:16px;margin:16px 20px 8px'; w.appendChild(a);
    var b = el('div', 'sk'); b.style.cssText = 'width:220px;height:28px;margin:0 20px'; w.appendChild(b);
    var c = el('div', 'sk'); c.style.cssText = 'width:236px;height:236px;margin:22px auto 0;border-radius:50%'; w.appendChild(c);
    for (var i = 0; i < 4; i++) { var s = el('div', 'sk'); s.style.cssText = 'height:58px;margin:12px 14px 0'; w.appendChild(s); }
    app.appendChild(w);
  }

  function pintaSenseClau(invalida) {
    app.innerHTML = ''; posaMenu(true);
    var c = el('div', 'sense-clau');
    c.appendChild(el('div', null, invalida
      ? 'Aquest enllaç ja no és vàlid. Demana\'n un de nou a l\'oficina d\'Elsa i enganxa\'l aquí:'
      : 'Enganxa aquí l\'enllaç que t\'ha enviat l\'oficina d\'Elsa:'));
    var i = el('input', 'camp'); i.placeholder = 'https://app.elsa.cat/#k=…'; i.autocomplete = 'off';
    c.appendChild(i);
    c.appendChild(boto('comenca', function () {
      var k = clauDe(i.value);
      if (!k) return mostraAvis('Aquest enllaç no és correcte. Copia\'l sencer del WhatsApp.');
      clau = k; desaClau(k); carrega(true);
    }, 'Entra'));
    app.appendChild(c);
  }

  function pintaError(msg) {
    app.innerHTML = ''; posaMenu(true);
    var c = el('div', 'sense-clau');
    c.appendChild(el('div', null, 'No s\'ha pogut connectar (' + msg + ').'));
    c.appendChild(boto('comenca', function () { carrega(true); }, 'Torna-ho a provar'));
    app.appendChild(c);
  }

  // La ruta es pot mirar abans de fitxar fins a les 7:45 (al banc de proves, sempre, per poder-ho veure).
  function potMirar() {
    return !!(E.rutaPrevia && E.rutaPrevia.length) && (!!PROTOTIP || (E.avui === avuiMobil() && araMin() < minuts(E.previaFins)));
  }

  function salutacio() { return (araMin() < 14 * 60 ? 'Bon dia, ' : 'Bona tarda, ') + nomBonic(E.qui.nom); }

  // Abans de fitxar: el botó blau i, si cal, «Mira la ruta d'avui». La ruta no es veu si no es toca.
  function pintaInici() {
    app.appendChild(capcalera(diaSetmana(E.data), salutacio()));
    var b = boto('comenca', comenca);
    b.appendChild(el('span', 'i-play')); b.appendChild(el('span', null, 'Comença la jornada'));
    b.disabled = enviant;
    app.appendChild(b);
    var mirar = potMirar();
    if (!mirar) vista.previa = false;
    if (mirar) {
      app.appendChild(boto('mira', function () { vista.previa = !vista.previa; vista.bloc = ''; animar = true; pinta(); },
        vista.previa ? 'Amaga la ruta' : 'Mira la ruta d\'avui'));
      app.appendChild(el('div', 'nota', 'Només per mirar, fins a les ' + E.previaFins.replace(/^0/, '') + '. No compta com a feina.'));
      // A les 7:45 la ruta s'amaga sola, encara que l'app es quedi oberta.
      rellotge = setInterval(function () {
        if (potMirar() || ocupat || obert()) return;
        pinta();
      }, 15000);
    }
    if (vista.previa) app.appendChild(fullRuta(E.rutaPrevia, true));
  }

  // L'anell: un rellotge de 12 hores on una volta va de les 7 a les 19. Cada tros de feina (blau) o de pausa (taronja)
  // és una línia a part, amb les puntes rodones i un espai net entre trossos.
  function punt(min, r, c) { var a = (min / 60 % 12) * 30 * Math.PI / 180; return [c + r * Math.sin(a), c - r * Math.cos(a)]; }
  function arc(de, a, r, c) {
    if (a - de >= 720) a = de + 719.5;
    var p1 = punt(de, r, c), p2 = punt(a, r, c), gran = (a - de) > 360 ? 1 : 0;
    return 'M' + p1[0].toFixed(2) + ' ' + p1[1].toFixed(2) + ' A' + r + ' ' + r + ' 0 ' + gran + ' 1 ' + p2[0].toFixed(2) + ' ' + p2[1].toFixed(2);
  }
  function anell(j) {
    var C = 118, R = 96, GRUIX = 14, ESPAI = 5;
    var retall = ((GRUIX / 2 + ESPAI / 2) / R) * 180 / Math.PI * 2;   // en minuts (mig grau per minut)
    var s = '<svg viewBox="0 0 236 236"><circle class="pista" cx="' + C + '" cy="' + C + '" r="' + R + '"/>';
    j.trams.filter(function (t) { return t.a > t.de; }).sort(function (x, y) { return x.de - y.de; }).forEach(function (t, i) {
      var de = t.de + retall, a = t.a - retall;
      if (a <= de) { var m = (t.de + t.a) / 2; de = m - 0.3; a = m + 0.3; }   // un tros molt curt queda com un punt
      s += '<path class="' + (t.pausa ? 'pau' : 'treb') + '" pathLength="1" style="animation-delay:' + (i * 0.3) + 's" d="' + arc(de, a, R, C) + '"/>';
    });
    s += '</svg>';
    var w = el('div', 'anell' + (animar ? ' dibuixa' : ''));
    w.appendChild(svg(s));
    var tx = el('div', 'anell-tx');
    var ep = el('span', 'estat-p' + (j.enPausa ? ' pausa' : j.acabada ? ' fi' : ''));
    ep.appendChild(el('i')); ep.appendChild(document.createTextNode(j.enPausa ? 'En pausa' : j.acabada ? 'Jornada acabada' : 'Treballant'));
    tx.appendChild(ep);
    var t = el('b', 't', durada(j.minuts));
    tx.appendChild(t);
    if (j.enPausa) tx.appendChild(el('small', null, 'Pausa: ' + durada(Math.max(0, araMin() - j.pausaDes))));
    w.appendChild(tx);
    w.temps = t;
    return w;
  }

  function pintaJornada() {
    var j = calculaJornada(E.jornada.fets);
    app.appendChild(capcalera(diaSetmana(E.data), salutacio()));
    var an = anell(j);
    app.appendChild(an);
    var ctrl = el('div', 'ctrl');
    if (j.possibles.indexOf('Inici pausa') >= 0) {
      var bp = boto('bc', function () { fitxa('Inici pausa'); }); bp.disabled = enviant;
      bp.appendChild(el('span', 'i-pausa')); bp.appendChild(el('span', null, 'Pausa')); ctrl.appendChild(bp);
    }
    if (j.possibles.indexOf('Fi pausa') >= 0) {
      var bt = boto('bc torna', function () { fitxa('Fi pausa'); }); bt.disabled = enviant;
      bt.appendChild(el('span', 'i-play')); bt.appendChild(el('span', null, 'Torna')); ctrl.appendChild(bt);
    }
    if (j.possibles.indexOf('Sortida') >= 0 || j.possibles.indexOf('Fi pausa') >= 0) {
      var bs = boto('bc stop', function () { acaba(calculaJornada(E.jornada.fets)); });
      bs.disabled = enviant || j.possibles.indexOf('Sortida') < 0;
      bs.appendChild(el('span', 'i-stop')); bs.appendChild(el('span', null, 'Acaba')); ctrl.appendChild(bs);
    }
    if (ctrl.children.length) app.appendChild(ctrl);
    var ultim = E.jornada.fets[E.jornada.fets.length - 1];
    if (j.acabada) {
      app.appendChild(el('div', 'acabada', 'Jornada acabada. Gràcies!'));
      if (ultim && ultim.tipus === 'Sortida' && ultim.potDesfer && !enviant) {
        // Botó gran per si ha tocat "acabar" per error (durant els primers 10 minuts).
        app.appendChild(boto('repren', function () {
          pregunta('Vols desfer el final de la jornada i continuar treballant?', 'Sí, continuo', 'No').then(function (si) {
            if (si) fes('desfesFitxatge', []).catch(function () { /* ja avisat */ });
          });
        }, '↶ M\'he equivocat: continuo treballant'));
      } else if (ultim && ultim.tipus === 'Sortida') {
        app.appendChild(el('div', 'acabada', 'Si t\'has equivocat, avisa l\'oficina perquè ho corregeixi.'));
      }
    } else if (ultim && ultim.potDesfer && !enviant) {
      app.appendChild(boto('desfes', function () {
        pregunta('Vols desfer «' + ultim.tipus + ' ' + ultim.hora + '»?', 'Desfés', 'No').then(function (si) {
          if (si) fes('desfesFitxatge', []).catch(function () { /* ja avisat */ });
        });
      }, '↶ M\'he equivocat: desfés «' + ultim.tipus + '»'));
    }
    app.appendChild(fullRuta());
    if (j.treballant || j.enPausa) rellotge = setInterval(function () {
      if (!obert() && !ocupat) { var y = window.scrollY; pinta(); window.scrollTo(0, y); }
      else an.temps.textContent = durada(calculaJornada(E.jornada.fets).minuts);
    }, 30000);
  }

  // ───────── Jo: aparença i fitxatges (avui i l'últim dia de feina, amb «Canvia») ─────────
  function selectorAparenca(on) {
    var t = el('div', 'targeta');
    var h = el('h5'); h.appendChild(el('span', null, 'Aparença')); t.appendChild(h);
    var seg = el('div', 'seg'), peca = el('i', 'peca'); seg.appendChild(peca);
    var opc = [['auto', 'Auto'], ['fosc', 'Fosc'], ['clar', 'Clar']];
    opc.forEach(function (o) {
      var b = boto(o[0] === aparenca() ? 'si' : '', function () {
        var vell = seg.querySelector('button.si');
        try { localStorage.setItem('elsa_aparenca', o[0]); } catch (e) { /* res */ }
        seg.querySelectorAll('button').forEach(function (x) { x.className = x === b ? 'si' : ''; });
        elastic(peca, vell ? vell.offsetLeft : b.offsetLeft, b.offsetLeft, b.offsetWidth);
        aplicaAparenca();
      }, o[1]);
      seg.appendChild(b);
    });
    t.appendChild(seg);
    on.appendChild(t);
    despres.push(function () { var b = seg.querySelector('button.si'); if (b) { peca.style.left = b.offsetLeft + 'px'; peca.style.width = b.offsetWidth + 'px'; } });
  }

  function pintaJo() {
    app.appendChild(el('div', 'titol', nomBonic(E.qui.nom)));
    app.appendChild(el('div', 'intro', 'Conductor'));
    selectorAparenca(app);
    var dies = [{ data: E.avui, fets: E.jornada.fets.filter(function (f) { return f.id !== 'provisional'; }) }].concat(E.recents || []);
    var algun = false;
    dies.forEach(function (d) {
      var fets = d.fets.filter(function (f) { return f.tipus !== 'No treballa'; });
      if (!fets.length) return;
      algun = true;
      var t = el('div', 'targeta');
      var h = el('h5');
      h.appendChild(el('span', null, d.data === E.avui ? 'Avui · ' + diaSetmana(d.data) : diaSetmana(d.data)));
      E_minuts(d, h);
      t.appendChild(h);
      fets.forEach(function (f) {
        var fila = el('div', 'fx');
        fila.appendChild(el('span', 'pt' + (/pausa/.test(f.tipus) ? ' pausa' : '')));
        fila.appendChild(el('span', 'hh', f.hora));
        var tp = el('span', 'tp', f.tipus + (f.modificat ? ' · modificat' : ''));
        if (f.comentari) tp.appendChild(el('small', null, f.comentari));
        fila.appendChild(tp);
        if (/oficina/i.test(f.origen || '')) fila.appendChild(el('small', null, 'Corregit per l\'oficina'));
        else fila.appendChild(boto('', function () { canviaHora(d.data, f); }, 'Canvia'));
        t.appendChild(fila);
      });
      app.appendChild(t);
    });
    var n = el('div', 'targeta');
    n.appendChild(el('div', 'nota', algun
      ? 'Si t\'has equivocat, toca «Canvia». Pots corregir avui i l\'últim dia de feina; per a dies anteriors, truca a l\'oficina.'
      : 'Encara no hi ha cap fitxatge. Quan comencis la jornada, els veuràs aquí.'));
    app.appendChild(n);
    app.appendChild(el('div', 'font-t', 'Aviat hi trobaràs la Zona del treballador.'));
    if (PROTOTIP) botonsPrototip();
  }
  // El total treballat d'un dia, a la dreta del títol de la targeta.
  function E_minuts(d, h) {
    if (d.data !== E.avui && !d.fets.some(function (f) { return f.tipus === 'Sortida'; })) return;
    var m = calculaJornadaDe(d.fets, d.data === E.avui);
    h.appendChild(el('span', null, durada(m)));
  }
  function calculaJornadaDe(fets, avui) {
    if (avui) return calculaJornada(fets).minuts;
    var t = 0, o = null;
    fets.forEach(function (f) {
      if (!/^\d\d:\d\d$/.test(f.hora)) return;
      if (f.tipus === 'Entrada' || f.tipus === 'Fi pausa') o = minuts(f.hora);
      else if (o !== null) { t += minuts(f.hora) - o; o = null; }
    });
    return Math.max(0, t);
  }
  function botonsPrototip() {
    var t = el('div', 'targeta');
    var h = el('h5'); h.appendChild(el('span', null, 'Banc de proves')); t.appendChild(h);
    var f = el('div', 'fila-botons');
    var ofi = E.qui.rol === 'Oficina';
    var cons = !ofi && !!E.consorci;
    if (ofi || cons) f.appendChild(boto('petit', function () { reiniciaPrototip('Conductor'); }, 'Prova l\'app del conductor'));
    if (!ofi) f.appendChild(boto('petit', function () { reiniciaPrototip('Oficina'); }, 'Prova l\'app de l\'oficina'));
    if (!cons) f.appendChild(boto('petit', function () { reiniciaPrototip('Consorci'); }, 'Prova una ruta del Consorci'));
    f.appendChild(boto('petit', function () { reiniciaPrototip(cons ? 'Consorci' : E.qui.rol); }, 'Torna a començar'));
    t.appendChild(f);
    app.appendChild(t);
  }

  function canviaHora(data, f) {
    var d = document.getElementById('dialeg'), c = document.getElementById('caixa');
    c.innerHTML = '';
    c.appendChild(el('p', null, '«' + f.tipus + '» del ' + diaSetmana(data).toLowerCase() + '.\nQuina és l\'hora correcta?'));
    var i = el('input', 'camp'); i.type = 'time'; i.value = f.hora; c.appendChild(i);
    var com = el('input', 'camp'); com.placeholder = 'Comentari (opcional, res de salut)'; com.maxLength = 160; c.appendChild(com);
    var bs = el('div', 'botons2');
    bs.appendChild(boto('no', function () { d.classList.remove('obert'); }, 'Cancel·la'));
    bs.appendChild(boto('si', function () {
      if (!i.value) return mostraAvis('Posa l\'hora.');
      d.classList.remove('obert'); tanca();
      fes('corregeixFitxatge', ['', data, f.id, i.value, com.value]).then(function () { mostraAvis('Fet. Hora canviada.', true); }, function () {});
    }, 'Desa'));
    c.appendChild(bs);
    d.classList.add('obert');
  }

  // ───────── Menú flotant de baix ─────────
  var menu = null, firmaMenu = '', pecaL = null, pecaW = null;
  function itemsMenu() {
    var oficina = E.qui.rol === 'Oficina';
    var it = ['ruta'];
    if (E.temps) it.push('temps');
    if (E.incidencies) it.push('incid');
    it.push(oficina ? 'equip' : 'jo');
    return it;
  }
  var senseMenu = false;   // pantalles sense menú (enllaç no vàlid, error)
  function posaMenu(amaga) {
    senseMenu = !!amaga;
    if (amaga || !E) { if (menu) menu.style.display = 'none'; return; }
    if (!menu) { menu = el('nav', 'nav'); menu.setAttribute('aria-label', 'Menú'); document.body.appendChild(menu); }
    menu.style.display = '';
    var items = itemsMenu();
    var oficina = E.qui.rol === 'Oficina';
    var avuiInc = E.incidencies ? (E.incidencies.llista || []).filter(function (x) { return x.avui; }).length : 0;
    var tempsTx = E.temps ? (E.temps.ara && E.temps.ara.temp != null ? E.temps.ara.temp : E.temps.avui ? E.temps.avui.max : '') : '';
    var icTemps = E.temps ? (E.temps.ara && E.temps.ara.icona ? [E.temps.ara.icona, E.temps.ara.nit] : [E.temps.avui && E.temps.avui.icona, false]) : null;
    var firma = items.join() + '|' + avuiInc + '|' + tempsTx + '|' + (icTemps || []).join() + '|' + (oficina ? E.incompletes.length : '');
    if (firma !== firmaMenu) {
      firmaMenu = firma;
      menu.innerHTML = '';
      menu.appendChild(el('i', 'peca'));
      var noms = { ruta: oficina ? 'Rutes' : 'Ruta', temps: 'El temps', incid: 'Incidències', jo: 'Jo', equip: 'Equip i fitxatges' };
      items.forEach(function (t) {
        var b = boto('', function () { triaPestanya(t); });
        b.setAttribute('aria-label', noms[t]); b.dataset.t = t;
        var ico = el('span', 'ico');
        ico.appendChild(svg(t === 'temps' ? celLinia(icTemps[0], icTemps[1]) : ic(IC[t])));
        var compte = t === 'incid' ? avuiInc : t === 'equip' ? E.incompletes.length : 0;
        if (compte) ico.appendChild(el('span', 'badge', compte));
        b.appendChild(ico);
        if (t === 'temps' && tempsTx !== '' && tempsTx != null) b.appendChild(el('span', 'temps-t', tempsTx + '°'));
        menu.appendChild(b);
      });
    }
    var peca = menu.querySelector('.peca'), triatB = null;
    menu.querySelectorAll('button').forEach(function (b) { var si = b.dataset.t === vista.tab; b.className = si ? 'si' : ''; if (si) triatB = b; });
    requestAnimationFrame(function () {
      if (!triatB) return;
      var l = triatB.offsetLeft, w = triatB.offsetWidth;
      if (pecaL === null || (pecaL === l && pecaW === w)) { peca.style.transition = 'none'; peca.style.left = l + 'px'; peca.style.width = w + 'px'; }
      else { peca.style.transition = 'none'; peca.style.left = pecaL + 'px'; peca.style.width = pecaW + 'px'; peca.getBoundingClientRect(); elastic(peca, pecaL, l, w); }
      pecaL = l; pecaW = w;
    });
  }
  window.addEventListener('resize', function () { pecaL = null; if (E && menu && !senseMenu) posaMenu(); });

  function triaPestanya(t) {
    if (t === vista.tab) { window.scrollTo({ top: 0, behavior: 'smooth' }); return; }
    vibra(15);
    var oficina = E.qui.rol === 'Oficina';
    vista.tab = t; animar = true; window.scrollTo(0, 0);
    // L'oficina: a Equip es pot triar qualsevol dia o ell mateix; en tornar a les rutes, si no n'hi ha, es posa el d'avui.
    if (oficina && (t === 'equip' || t === 'ruta')) return vesAOficina(t === 'equip' ? 'fitxatges' : '');
    pinta();
  }

  // Elàstic: la peça primer s'estira fins a cobrir el botó nou i després s'arronsa cap a ell.
  function elastic(peca, vellL, l, w) {
    var esq = Math.min(l, vellL), dre = Math.max(l, vellL) + w;
    if (window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches) { peca.style.left = l + 'px'; peca.style.width = w + 'px'; return; }
    peca.style.transition = 'left .22s ease-in, width .22s ease-in';
    peca.style.left = esq + 'px'; peca.style.width = (dre - esq) + 'px';
    clearTimeout(peca._t);
    peca._t = setTimeout(function () {
      peca.style.transition = 'left .32s cubic-bezier(.3,1.4,.5,1), width .32s cubic-bezier(.3,1.4,.5,1)';
      peca.style.left = l + 'px'; peca.style.width = w + 'px';
    }, 200);
  }

  // ───────── Ruta (pestanyes MATÍ / MIGDIA / TARDA) ─────────
  // Els trams de la ruta: MATÍ, MIGDIA i TARDA (Elsa) o només MATÍ i TARDA (Consorci, si Google ho diu).
  function blocsRuta() { return E.blocs && E.blocs.length ? E.blocs : BLOCS; }
  function blocPerDefecte(compte) {
    var m = araMin(), blocs = blocsRuta();
    var b = m < 12 * 60 ? 'MATÍ' : m < 15 * 60 + 30 ? 'MIGDIA' : 'TARDA';
    if (blocs.indexOf(b) < 0) b = m < 13 * 60 ? blocs[0] : blocs[blocs.length - 1];   // Consorci: sense migdia
    if (E.data !== E.avui) b = blocs[0];
    if (compte[b]) return b;
    return blocs.filter(function (x) { return compte[x]; })[0] || b;
  }
  // Una persona de la ruta (no un centre ni una parada).
  function esPersona(p) { return p.tipus !== 'Centre' && p.tipus !== 'Parada'; }
  // Parada o centre del Consorci: targeta de color amb Mapa i WhatsApp. Els centres d'Elsa continuen com abans (una ratlla).
  function esPunt(p) { return p.tipus === 'Parada' || (p.tipus === 'Centre' && !!(p.missatge || p.adreca)); }

  // ruta: la del dia (E.ruta) o la de consulta d'abans de fitxar. nomesMirar: tocar una persona no fa res.
  function fullRuta(ruta, nomesMirar) {
    ruta = ruta || E.ruta;
    var f = el('div', 'full');
    if (!ruta.length && enviant) {   // just després de començar: la ruta arriba amb la resposta de Google
      for (var i = 0; i < 6; i++) { var s = el('div', 'sk'); s.style.cssText = 'height:58px;margin:12px 14px 0'; f.appendChild(s); }
      return f;
    }
    if (!ruta.length) { f.appendChild(el('div', 'buit', 'No hi ha cap ruta publicada per a aquest dia. Avisa l\'oficina.')); return f; }
    var compte = {}, blocs = blocsRuta();
    blocs.forEach(function (b) { compte[b] = 0; });
    ruta.forEach(function (p) { if (esPersona(p) && compte[p.bloc] != null) compte[p.bloc]++; });
    // Quantes persones pugen (matí) o baixen (tarda) a cada parada: les que van després, fins a la parada següent.
    var punt = null;
    ruta.forEach(function (p) {
      if (esPunt(p)) { punt = p; p.persones = 0; }
      else if (p.tipus === 'Centre') punt = null;
      else if (punt && punt.bloc === p.bloc) punt.persones++;
    });
    if (!vista.bloc || vista.dataBloc !== E.data || blocs.indexOf(vista.bloc) < 0) { vista.bloc = blocPerDefecte(compte); vista.dataBloc = E.data; }
    var pt = el('div', 'tabs'), peca = el('i', 'peca');
    pt.appendChild(peca);
    blocs.forEach(function (b) {
      var t = boto(b === vista.bloc ? 'si' : '', function () {
        if (b === vista.bloc) return;
        blocVell = vista.bloc; vista.bloc = b; animar = true; vibra(15);
        var y = window.scrollY; pinta(); window.scrollTo(0, y);
      });
      t.dataset.b = b;
      t.appendChild(el('span', null, b));
      t.appendChild(el('small', null, compte[b] ? compte[b] + ' u' : '-'));
      pt.appendChild(t);
    });
    f.appendChild(pt);
    var vell = blocVell; blocVell = null;
    despres.push(function () {
      var nou = pt.querySelector('button.si'), ant = vell && pt.querySelector('[data-b="' + vell + '"]');
      if (!nou) return;
      peca.style.transition = 'none';
      if (ant) { peca.style.left = ant.offsetLeft + 'px'; peca.style.width = ant.offsetWidth + 'px'; peca.getBoundingClientRect(); elastic(peca, ant.offsetLeft, nou.offsetLeft, nou.offsetWidth); }
      else { peca.style.left = nou.offsetLeft + 'px'; peca.style.width = nou.offsetWidth + 'px'; }
    });
    var llista = el('div', 'llista' + (animar ? ' anima' : ''));
    var k = 0;
    ruta.filter(function (p) { return p.bloc === vista.bloc; }).forEach(function (p) {
      var fila = filaParada(p, nomesMirar);
      fila.style.animationDelay = Math.min(k++ * 40, 600) + 'ms';
      llista.appendChild(fila);
    });
    if (!llista.children.length) llista.appendChild(el('div', 'buit', 'Cap parada en aquest tram.'));
    // Una còpia amagada de les persones de TOTS els trams: serveix per triar una sola mida de lletra i una sola
    // alçada de targeta per a tot el dia, i que no canviïn en passar de MATÍ a MIGDIA o a TARDA.
    var mides = el('div', 'mides');
    mides.setAttribute('aria-hidden', 'true');
    ruta.forEach(function (p) { if (esPersona(p)) mides.appendChild(filaParada(p, true)); });
    llista.appendChild(mides);
    f.appendChild(llista);
    despres.push(ajustaNoms);
    return f;
  }

  // Les faltes que afecten aquesta fila (a l'anada, les de l'anada; a la tornada, les de la tornada).
  function faltesFila(p) {
    return p.faltes.filter(function (x) { return !p.trajecte || x.trajecte === 'Tot el dia' || x.trajecte === p.trajecte; });
  }

  function filaParada(p, nomesMirar) {
    if (esPunt(p)) return filaPunt(p, nomesMirar);
    if (p.tipus === 'Centre') {
      var c = el('div', 'p centre');
      c.appendChild(el('span', 'h', p.hora));
      c.appendChild(el('span', 'fl'));
      var ci = el('span', 'info'); ci.appendChild(el('b', 'n', p.nom)); c.appendChild(ci);
      return c;
    }
    var meves = faltesFila(p);
    var cls = 'p' + (meves.length ? ' no' : p.nou ? ' nou' : p.cadira ? ' cadira' : '') + (meves.some(function (x) { return x.provisional; }) ? ' guardant' : '');
    var d = el(nomesMirar ? 'div' : 'button', cls);
    d.appendChild(el('span', 'h', p.hora));
    var info = el('span', 'info');
    // El nom té tota l'amplada (mai tallat, condició de la primera versió). Les etiquetes van a la línia de sota, a la dreta.
    info.appendChild(el('b', 'n', p.nom));
    var sota = el('span', 'sota');
    sota.appendChild(el('small', 'd', [p.centre, p.trajecte].filter(Boolean).join(' · ')));
    var et = el('span', 'etqs');
    if (meves.length) et.appendChild(el('i', 'e no', textFaltaCurt(meves[0])));
    if (p.nou) et.appendChild(el('i', 'e nou', 'NOU'));
    if (p.cadira) et.appendChild(el('i', 'e cadira', 'CADIRA'));
    if (p.aniversari) et.appendChild(el('i', 'e pastis', '🎂'));
    if (et.children.length) sota.appendChild(et);
    info.appendChild(sota);
    d.appendChild(info);
    if (!nomesMirar) d.addEventListener('click', function () { obrePanell(p); });
    return d;
  }

  // Targeta d'una parada o d'un centre del Consorci: un altre color, i tocant-la, Mapa i WhatsApp.
  function filaPunt(p, nomesMirar) {
    var centre = p.tipus === 'Centre';
    var d = el(nomesMirar ? 'div' : 'button', 'p punt' + (centre ? ' es-centre' : ''));
    d.appendChild(el('span', 'h', p.hora));
    var info = el('span', 'info');
    info.appendChild(el('b', 'n', p.nom));
    var sota = el('span', 'sota');
    var n = p.persones || 0, puja = p.bloc === 'MATÍ';
    sota.appendChild(el('small', 'd', centre ? 'Centre' : 'Parada' + (n ? ' · ' + (puja ? (n === 1 ? 'puja 1' : 'pugen ' + n) : (n === 1 ? 'baixa 1' : 'baixen ' + n)) : '')));
    info.appendChild(sota);
    d.appendChild(info);
    var ics = el('span', 'ics');
    if (p.adreca) ics.appendChild(svg(ic(IC.mapa, 18)));
    if (p.missatge) ics.appendChild(svg(ic(IC.wa, 18)));
    d.appendChild(ics);
    if (!nomesMirar) d.addEventListener('click', function () { obrePunt(p); });
    return d;
  }

  function textFaltaCurt(f) {
    if (f.tipus === 'Fins a una data') return 'BAIXA ' + curta(f.finsAl);
    if (f.tipus === 'Fins a nou avís') return 'BAIXA';
    return f.trajecte === 'Tot el dia' ? 'NO' : 'NO ' + f.trajecte.toUpperCase();
  }

  // Noms en una sola línia: si algun no hi cap, se li fa la lletra una mica més petita.
  // Tots els noms de la llista amb la mateixa mida de lletra: la més gran on hi càpiguen TOTS sencers (mai amb «…»).
  // Si un nom no hi cabés ni amb la lletra més petita, aquell passa a dues línies.
  var MIDA_NOM = 17.5, MIDA_MIN = 13;
  function ajustaNoms() {
    var noms = [].slice.call(document.querySelectorAll('.p:not(.centre):not(.punt) .n'));
    if (!noms.length) return;
    var mida = MIDA_NOM;
    function posa(m) { noms.forEach(function (n) { n.style.fontSize = m + 'px'; n.classList.remove('dues'); }); }
    function algunNoCap() { return noms.some(function (n) { return n.scrollWidth > n.clientWidth + 0.5; }); }
    posa(mida);
    while (algunNoCap() && mida > MIDA_MIN) { mida -= 0.5; posa(mida); }
    noms.forEach(function (n) { if (n.scrollWidth > n.clientWidth + 0.5) n.classList.add('dues'); });
    // Totes les targetes de la llista, sigui com sigui, amb la mateixa alçada (la de la més alta).
    var files = [].slice.call(document.querySelectorAll('.p:not(.centre):not(.punt)'));
    files.forEach(function (f) { f.style.minHeight = ''; });
    var alt = files.reduce(function (m, f) { return Math.max(m, f.offsetHeight); }, 0);
    files.forEach(function (f) { f.style.minHeight = Math.ceil(alt) + 'px'; });
  }

  // ───────── Fitxar ─────────
  function afegeixFetLocal(tipus, hora) {
    E.jornada.fets.push({ id: 'provisional', tipus: tipus, hora: hora || hhmm(araMin()), potDesfer: false });
  }

  function fitxa(tipus, opcions) {
    if (enviant) return;
    enviant = true;
    vibra(40);
    animar = tipus === 'Entrada';
    fes('fitxa', [tipus, opcions || {}], function () { afegeixFetLocal(tipus, opcions && opcions.ajust8h ? opcions.hora : null); })
      .then(function () { enviant = false; pinta(); }, function () { enviant = false; pinta(); });
  }

  // Començar: si algun dia anterior es va oblidar de fitxar la sortida, es proposa tancar-lo a la jornada del conveni (7 h 39 min).
  function comenca() {
    var ajusta = [];
    var llista = (E.ajustables || []).slice();
    (function seguent() {
      if (!llista.length) return fitxa('Entrada', { ajusta: ajusta });
      var a = llista.shift();
      var ahir = a.data === isoMes(E.avui, -1);
      pregunta((ahir ? 'Ahir' : 'El ' + diaSetmana(a.data).toLowerCase()) + ' no vas fitxar la sortida.\n\nSi vols, t\'ho deixem fet amb la jornada habitual del conveni (sortida a les ' +
        a.sortida + ').', 'Sí, gràcies', 'No, ja ho miraré').then(function (si) {
        if (si) ajusta.push(a.data);
        seguent();
      });
    })();
  }

  function isoMes(iso, n) {
    var p = iso.split('-'); var d = new Date(+p[0], +p[1] - 1, +p[2] + n, 12);
    return d.getFullYear() + '-' + dosX(d.getMonth() + 1) + '-' + dosX(d.getDate());
  }

  function acaba(j) {
    if (j.minuts >= E.minutsAvis && j.hora8h) {
      return pregunta('Sembla que avui no has pogut fitxar la pausa.\n\nSi vols, t\'ajustem la jornada a l\'horari habitual del conveni (sortida a les ' +
        j.hora8h + ').', 'Sí, gràcies', 'No, està bé així').then(function (si) {
        if (si) return fitxa('Sortida', { ajust8h: true, hora: j.hora8h });
        preguntaAcabar();
      });
    }
    preguntaAcabar();
  }
  function preguntaAcabar() {
    pregunta('Vols acabar la jornada ara?', 'Acaba', 'No').then(function (si) { if (si) fitxa('Sortida'); });
  }

  // ───────── Panell d'una persona: marcar o anul·lar una falta (igual que a l'app antiga) ─────────
  function obrePanell(p) {
    var pa = document.getElementById('panell'); pa.innerHTML = ''; pa.scrollTop = 0;
    var titol = el('h3', 'nom-panell', p.nom);
    pa.appendChild(titol);
    pa.appendChild(el('div', 'sub', [p.centre, NOMS_BLOC[p.bloc], p.trajecte, p.hora].filter(Boolean).join(' · ')));
    // L'oficina marca faltes de la ruta d'un altre: es recorda de quin dia i de qui.
    if (E.qui.rol === 'Oficina') pa.appendChild(el('div', 'sub', (E.data === E.avui ? 'Avui' : diaSetmana(E.data)) + ' · ruta de ' + nomBonic(E.conductor) + ' · la marques tu'));
    var accions = botonsContacte(p);
    if (accions) pa.appendChild(accions);
    p.faltes.forEach(function (f) {
      var c = el('div', 'falta-ja', textFaltaLlarg(f));
      c.appendChild(el('small', null, 'Motiu: ' + f.motiu + (f.marcatPer ? ' · Marcat per ' + nomBonic(f.marcatPer) : '')));
      pa.appendChild(c);
      if (f.provisional) return;
      // «Anul·la» i «Torna a venir» de costat (Albert, 29/12/2026). «Torna a venir» surt a les baixes de més d'un dia:
      // a «Fins a nou avís» posa la data de tornada; a «Fins a una data» escurça la baixa fins al dia abans.
      var potTornar = f.tipus === 'Fins a nou avís' || f.tipus === 'Fins a una data';
      var d = null;
      if (potTornar) {
        d = el('input', 'camp'); d.type = 'date';
        if (f.inici) d.min = isoMes(f.inici, 1);
        if (f.tipus === 'Fins a una data' && f.finsAl) d.max = f.finsAl;
        d.value = d.max && E.data > d.max ? d.max : d.min && E.data < d.min ? d.min : E.data;
      }
      var fila = el('div', 'peu dos');
      var bAnulla = boto('gran vora', function () {
        var avis = f.tipus === 'Només aquest dia' ? 'Vols anul·lar aquesta falta?'
          : 'Anul·lar vol dir que aquesta baixa NO ha existit mai (tampoc els dies passats).\n\nSi la persona ja torna a venir, fes servir «Torna a venir».';
        pregunta(avis, 'Anul·la', 'No').then(function (si) {
          if (!si) return;
          tanca();
          fes('anullaFalta', [f.id], function () { p.faltes = p.faltes.filter(function (x) { return x !== f; }); }).catch(function () {});
        });
      });
      bAnulla.appendChild(el('span', null, 'Anul·la'));
      bAnulla.appendChild(el('small', null, 'm\'he equivocat'));
      fila.appendChild(bAnulla);
      if (potTornar) fila.appendChild(boto('gran blau', function () {
        if (!d.value) return;
        tanca();
        fes('tornaAVenir', [f.id, d.value]).catch(function () {});
      }, 'Torna a venir'));
      pa.appendChild(fila);
      if (potTornar) {
        var q = el('label', 'quan-torna');
        q.appendChild(el('span', null, 'Torna a venir des del dia'));
        q.appendChild(d);
        pa.appendChild(q);
      }
    });
    // Faltes ja marcades per als pròxims dies (es poden anul·lar).
    (p.futures || []).forEach(function (f) {
      var c = el('div', 'falta-ja', 'El ' + diaSetmana(f.dia).toLowerCase() + ': ' + (f.trajecte === 'Tot el dia' ? 'no ve' : 'no fa la ' + f.trajecte.toLowerCase()));
      c.appendChild(el('small', null, 'Motiu: ' + f.motiu + (f.marcatPer ? ' · Marcat per ' + nomBonic(f.marcatPer) : '')));
      pa.appendChild(c);
      pa.appendChild(boto('gran vora', function () {
        pregunta('Vols anul·lar aquesta falta del ' + diaSetmana(f.dia).toLowerCase() + '?', 'Anul·la', 'No').then(function (si) {
          if (!si) return;
          tanca();
          fes('anullaFalta', [f.id]).catch(function () {});
        });
      }, 'Anul·la la del ' + curta(f.dia)));
    });
    formulari(pa, p);
    document.getElementById('capa').classList.add('oberta');
    // El nom, sempre en una sola línia.
    for (var mida = 24; titol.scrollWidth > titol.clientWidth && mida > 14; ) { mida -= 0.5; titol.style.fontSize = mida + 'px'; }
  }

  // Panell d'una parada o d'un centre del Consorci: Mapa i el missatge ja escrit per al WhatsApp (el conductor tria el grup).
  function obrePunt(p) {
    var pa = document.getElementById('panell'); pa.innerHTML = ''; pa.scrollTop = 0;
    var titol = el('h3', 'nom-panell', p.nom);
    pa.appendChild(titol);
    pa.appendChild(el('div', 'sub', [p.tipus === 'Centre' ? 'Centre' : 'Parada', NOMS_BLOC[p.bloc], p.hora].filter(Boolean).join(' · ')));
    if (p.adreca) {
      var g = el('div', 'contacte');
      var m = el('a'); m.href = 'https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.adreca);
      m.target = '_blank'; m.rel = 'noopener noreferrer'; m.setAttribute('aria-label', 'Obre Google Maps');
      m.appendChild(svg(ic(IC.mapa, 19))); m.appendChild(el('span', null, 'Mapa'));
      g.appendChild(m);
      pa.appendChild(g);
    }
    if (p.missatge) {
      pa.appendChild(el('h4', null, 'Missatge per al grup'));
      pa.appendChild(el('div', 'missatge', p.missatge));
      var a = el('a', 'gran verd wa');
      a.appendChild(svg(ic(IC.wa, 20))); a.appendChild(el('span', null, 'Envia-ho al WhatsApp'));
      a.href = 'https://wa.me/?text=' + encodeURIComponent(p.missatge); a.target = '_blank'; a.rel = 'noopener noreferrer';
      a.addEventListener('click', function () { vibra(30); });
      pa.appendChild(a);
      pa.appendChild(el('div', 'sub peu-wa', 'S\'obre el WhatsApp: tria el grup i envia.'));
    }
    pa.appendChild(boto('gran gris', tanca, 'Tanca'));
    document.getElementById('capa').classList.add('oberta');
    for (var mida = 24; titol.scrollWidth > titol.clientWidth && mida > 14; ) { mida -= 0.5; titol.style.fontSize = mida + 'px'; }
  }

  // Botons "Mapa" i telèfons (sense escriure l'adreça ni el número). Només surten si la parada porta aquestes dades
  // (vistiplau de protecció de dades confirmat per l'Albert, 19/12/2026).
  function botonsContacte(p) {
    if (!p.adreca && !(p.telefons || []).length) return null;
    var g = el('div', 'contacte');
    function enllac(href, icona, text, descripcio) {
      var a = el('a'); a.href = href; a.setAttribute('aria-label', descripcio);
      a.appendChild(svg(ic(icona, 19))); a.appendChild(el('span', null, text));
      g.appendChild(a);
      return a;
    }
    if (p.adreca) {
      var m = enllac('https://www.google.com/maps/dir/?api=1&destination=' + encodeURIComponent(p.adreca), IC.mapa, 'Mapa', 'Obre Google Maps');
      m.target = '_blank'; m.rel = 'noopener noreferrer';
    }
    (p.telefons || []).slice(0, 2).forEach(function (t) {
      var a = enllac('tel:' + t.tel, IC.tel, t.qui, 'Truca: ' + t.qui);
      if (PROTOTIP) a.addEventListener('click', function (e) { e.preventDefault(); mostraAvis('Prototip: aquí trucaria a «' + t.qui + '».', true); });
    });
    return g;
  }

  function textFaltaLlarg(f) {
    if (f.tipus === 'Fins a una data') return 'De baixa fins al ' + curta(f.finsAl);
    if (f.tipus === 'Fins a nou avís') return 'De baixa fins a nou avís';
    return f.trajecte === 'Tot el dia' ? 'No ve' : 'No fa la ' + f.trajecte.toLowerCase();
  }

  // Com es mostren a la pantalla els valors que es guarden al full.
  var TEXT_TRAJECTE = { 'Tot el dia': 'Cap', 'Anada': 'Anada', 'Tornada': 'Tornada' };

  // El pròxim dia feiner (de dilluns a divendres) després d'una data. Es pot canviar a mà.
  function proximFeiner(iso) {
    var d = isoMes(iso, 1);
    while ([0, 6].indexOf(dataDe(d).getDay()) >= 0) d = isoMes(d, 1);
    return d;
  }

  function formulari(pa, p) {
    var trajectes = E.trajectes;
    var esAvui = E.data === E.avui;
    // "Quin dia?": aquest dia, el pròxim dia (un sol dia més endavant), fins a una data o fins a nou avís.
    var DIES_OPC = [
      { valor: 'avui', text: esAvui ? 'Avui' : 'Aquest dia' },
      { valor: 'proxim', text: 'El pròxim dia' },
      { valor: 'Fins a una data', text: 'Fins a una data' },
      { valor: 'Fins a nou avís', text: 'Fins a nou avís' },
    ];
    var tria = { trajecte: trajectes[0], motiu: '', quan: 'avui' };
    function xips(titol, opcions, camp, despresTria) {
      pa.appendChild(el('h4', null, titol));
      var g = el('div', 'xips');
      opcions.forEach(function (o) {
        var valor = typeof o === 'string' ? o : o.valor, text = typeof o === 'string' ? o : o.text;
        var b = boto('xip' + (tria[camp] === valor ? ' si' : ''), function () {
          tria[camp] = valor; vibra(10);
          g.querySelectorAll('.xip').forEach(function (x) { x.className = 'xip' + (x === b ? ' si' : ''); });
          if (despresTria) despresTria();
        }, text);
        g.appendChild(b);
      });
      pa.appendChild(g);
    }
    xips('Quin trajecte no fa?', trajectes.map(function (t) { return { valor: t, text: TEXT_TRAJECTE[t] || t }; }), 'trajecte');
    var altresCaixa = el('div'); altresCaixa.style.display = 'none';
    xips('Motiu', E.motius, 'motiu', function () { altresCaixa.style.display = tria.motiu === E.motiuAmbText ? 'block' : 'none'; });
    altresCaixa.appendChild(el('div', 'avis-salut', 'Escriu-ho molt breu. NO hi escriguis res de salut.'));
    var altres = el('input', 'camp'); altres.maxLength = E.maxText; altres.placeholder = 'Motiu (curt)';
    altresCaixa.appendChild(altres);
    pa.appendChild(altresCaixa);

    var proximCaixa = el('div'); proximCaixa.style.display = 'none';
    proximCaixa.appendChild(el('h4', null, 'Quin dia no vindrà'));
    var proxim = el('input', 'camp'); proxim.type = 'date'; proxim.value = proximFeiner(E.data); proxim.min = isoMes(E.data, 1); proxim.max = isoMes(E.data, 60);
    proximCaixa.appendChild(proxim);
    var dataCaixa = el('div'); dataCaixa.style.display = 'none';
    dataCaixa.appendChild(el('h4', null, 'Últim dia que no vindrà'));
    var fins = el('input', 'camp'); fins.type = 'date'; fins.value = E.data;
    dataCaixa.appendChild(fins);
    xips('Quin dia?', DIES_OPC, 'quan', function () {
      proximCaixa.style.display = tria.quan === 'proxim' ? 'block' : 'none';
      dataCaixa.style.display = tria.quan === 'Fins a una data' ? 'block' : 'none';
    });
    pa.appendChild(proximCaixa);
    pa.appendChild(dataCaixa);

    var peu = el('div', 'peu');   // Tanca i Desa, de costat: així tot hi cap sense baixar
    peu.appendChild(boto('gran gris', tanca, 'Tanca'));
    pa.appendChild(peu);
    peu.appendChild(boto('gran blau', function () {
      if (!tria.motiu) return mostraAvis('Tria un motiu.');
      if (tria.motiu === E.motiuAmbText && !altres.value.trim()) return mostraAvis('Escriu breument el motiu.');
      if (tria.quan === 'proxim' && !(proxim.value > E.data)) return mostraAvis('Tria un dia posterior.');
      var unDia = tria.quan === 'avui' || tria.quan === 'proxim';
      var f = { data: E.data, dia: tria.quan === 'proxim' ? proxim.value : '', soci: p.soci, nom: p.nom,
        trajecte: tria.trajecte, tipus: unDia ? 'Només aquest dia' : tria.quan,
        finsAl: fins.value, motiu: tria.motiu, altres: altres.value };
      vibra(40);
      pintaGuardant(p);
      fes('marcaFalta', [f, E.conductor], function () {
        // Si és per a un altre dia, avui no canvia res a la ruta: no es pinta cap "NO" provisional.
        if (!f.dia) p.faltes.push({ id: 'provisional', provisional: true, trajecte: f.trajecte, tipus: f.tipus, finsAl: f.finsAl, motiu: f.motiu });
      }).then(function (res) { pintaDesat(p, res.whatsapp); }, function () { tanca(); });
    }, 'Desa la falta'));
  }

  function pintaGuardant(p) {
    var pa = document.getElementById('panell'); pa.innerHTML = '';
    pa.appendChild(el('h3', null, p.nom));
    pa.appendChild(el('div', 'sub', 'Guardant…'));
    var s = el('div', 'sk'); s.style.cssText = 'height:46px;margin-top:14px'; pa.appendChild(s);
  }

  function pintaDesat(p, text) {
    var pa = document.getElementById('panell'); pa.innerHTML = '';
    var ok = el('div', 'ok-gran');
    var r = el('span', 'rodona');
    r.appendChild(svg('<svg viewBox="0 0 24 24" width="26" height="26"><path d="M5 12.5l4.5 4.5L19 7.5" fill="none" stroke="#fff" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/></svg>'));
    ok.appendChild(r); ok.appendChild(el('span', null, 'Falta desada'));
    pa.appendChild(ok);
    pa.appendChild(el('h4', null, E.consorci ? 'Missatge per al grup' : 'Missatge per al grup d\'Elsa'));
    pa.appendChild(el('div', 'missatge', text));
    var a = el('a', 'gran verd', 'Envia-ho al WhatsApp');
    a.href = 'https://wa.me/?text=' + encodeURIComponent(text); a.target = '_blank'; a.rel = 'noopener noreferrer';
    pa.appendChild(a);
    pa.appendChild(boto('gran gris', tanca, 'Tanca'));
  }

  function tanca() { document.getElementById('capa').classList.remove('oberta'); }
  document.getElementById('capa').addEventListener('click', function (e) { if (e.target.id === 'capa') tanca(); });

  // ───────── El temps (AEMET) ─────────
  function nomDiaCurt(iso) { return !/^\d{4}-\d\d-\d\d/.test(iso || '') ? '' : iso === E.avui ? 'Avui' : nomBonic(DIES_C[dataDe(iso).getDay()]); }
  function pintaTemps() {
    var T = E.temps, ara = T.ara, av = T.avui || {};
    var h = el('div', 't-hero');
    var ico = el('div', 't-ico'); ico.appendChild(svg(celColor(ara ? ara.icona : av.icona, ara && ara.nit, 80))); h.appendChild(ico);
    h.appendChild(el('small', null, (T.municipi || 'Girona').toUpperCase()));
    var temp = ara && ara.temp != null ? ara.temp : av.max;
    if (temp != null) h.appendChild(el('div', 't-gran', temp + '°'));
    var cel = ara ? ara.celText : av.celText;
    if (cel) h.appendChild(el('div', 'cel-t', cel));
    var mm = [];
    if (av.max != null) mm.push('Màx. ' + av.max + '°');
    if (av.min != null) mm.push('Mín. ' + av.min + '°');
    if (ara && ara.sensacio != null) mm.push('Sensació ' + ara.sensacio + '°');
    if (mm.length) h.appendChild(el('div', 'mm', mm.join(' · ')));
    app.appendChild(h);

    (T.avisos || []).forEach(function (a) {
      var c = el('div', 'tc avis-t ' + (a.nivell === 'vermell' ? 'vermell' : a.nivell === 'taronja' ? 'taronja' : ''));
      c.appendChild(svg(ic(IC.incid, 26)));
      var t = el('div'); t.appendChild(el('b', null, a.text || ('Avís ' + a.nivell)));
      var fins = a.fins ? ' · fins ' + (a.fins.slice(0, 10) === E.avui ? 'a les ' : 'al ' + curta(a.fins.slice(0, 10)) + ' a les ') + a.fins.slice(11, 16) : '';
      t.appendChild(el('small', null, (a.zona || '') + fins));
      c.appendChild(t);
      app.appendChild(c);
    });

    if (T.hores && T.hores.length) app.appendChild(targeta24h(T));

    if (T.dies && T.dies.length) {
      var dc = el('div', 'tc'); dc.appendChild(el('h5', null, 'Els propers ' + T.dies.length + ' dies'));
      var mins = T.dies.map(function (d) { return d.min; }).filter(function (x) { return x != null; });
      var maxs = T.dies.map(function (d) { return d.max; }).filter(function (x) { return x != null; });
      var baix = Math.min.apply(null, mins.length ? mins : [0]), dalt = Math.max.apply(null, maxs.length ? maxs : [1]), rang = Math.max(1, dalt - baix);
      T.dies.forEach(function (d, i) {
        var f = el('div', 'dia7');
        f.appendChild(el('span', null, nomDiaCurt(d.data)));
        f.appendChild(svg(celColor(d.icona, false, 28)));
        f.appendChild(el('span', 'pp', d.pluja != null && d.pluja >= 30 ? d.pluja + '%' : ''));
        f.appendChild(el('span', 'mn', d.min != null ? d.min + '°' : ''));
        var r = el('span', 'rang');
        if (d.min != null && d.max != null) {
          var ri = el('i'); ri.style.left = ((d.min - baix) / rang * 100) + '%'; ri.style.width = Math.max(4, (d.max - d.min) / rang * 100) + '%';
          ri.style.animationDelay = (i * 70) + 'ms'; r.appendChild(ri);
        }
        f.appendChild(r);
        f.appendChild(el('span', null, d.max != null ? d.max + '°' : ''));
        dc.appendChild(f);
      });
      app.appendChild(dc);
    }

    var g = el('div', 'graella');
    function targeta(titol, valor, unitat, text) {
      var c = el('div', 'tc'); c.appendChild(el('h5', null, titol));
      var v = el('div', 'v', valor); if (unitat) v.appendChild(el('small', null, ' ' + unitat)); c.appendChild(v);
      if (text) c.appendChild(el('p', null, text));
      g.appendChild(c);
    }
    var vent = ara && ara.vent != null ? ara : av;
    if (vent.vent != null) targeta('Vent', String(vent.vent), 'km/h', [vent.ventDir ? 'Del ' + vent.ventDir : '', vent.ratxa != null ? 'Ràfegues de ' + vent.ratxa + ' km/h' : ''].filter(Boolean).join(' · '));
    if (av.mm != null) targeta('Pluja', String(av.mm).replace('.', ','), 'l/m²', 'Previstos avui');
    if (av.uv != null) targeta('Índex UV', String(av.uv), '', av.uv <= 2 ? 'Baix' : av.uv <= 5 ? 'Moderat' : av.uv <= 7 ? 'Alt' : 'Molt alt');
    if (av.sortida || av.posta) targeta('Sol', av.sortida || '', '', av.posta ? 'Posta a les ' + av.posta : '');
    if (g.children.length) app.appendChild(g);

    var act = T.actualitzat ? new Date(T.actualitzat) : null;
    app.appendChild(el('div', 'font-t', (T.font || '© AEMET') + (act && !isNaN(act) ? ' · actualitzat a les ' + dosX(act.getHours()) + ':' + dosX(act.getMinutes()) : '')));
  }

  // «Properes 24 hores» (versió B triada per l'Albert, 28/12/2026): a cada hora, el cel, la temperatura i una barra
  // amb els litres previstos; el % de pluja (franges de 6 h de l'AEMET) en petit a dalt, només on canvia i a partir del 30 %.
  // El fons més clar són les hores de feina (de 7 a 19 h). Sense llegenda (decisió de l'Albert).
  var MM_PLE = 2;   // litres en una hora que omplen tota la barra
  function iconaSol(posta) {
    return '<svg viewBox="0 0 24 24" width="26" height="26" aria-hidden="true"><path d="M4 18h16" stroke="#FFC93C" stroke-width="2" stroke-linecap="round"/>' +
      '<path d="M7 15a5 5 0 0 1 10 0" fill="#FFC93C"/><path d="' + (posta ? 'M12 6v3M9 9.5l1.5 1.5M15 9.5l-1.5 1.5' : 'M12 9V6M9 7.5l1.5-1.5M15 7.5l-1.5-1.5') +
      '" stroke="#FFC93C" stroke-width="1.6" stroke-linecap="round"/></svg>';
  }
  function litres(mm) { return String(Math.round(mm * 10) / 10).replace('.', ','); }
  function targeta24h(T) {
    var c = el('div', 'tc t24');
    c.appendChild(el('h5', null, 'Properes 24 hores'));
    // Resum: quan plou (la primera tongada) i a quina hora més.
    var plou = T.hores.filter(function (x) { return x.mm >= 0.1; });
    var resum = el('p', 'resum');
    if (!plou.length) resum.textContent = 'No es preveu pluja';
    else {
      var i0 = T.hores.indexOf(plou[0]), i1 = i0;
      while (T.hores[i1 + 1] && T.hores[i1 + 1].mm >= 0.1) i1++;
      var tongada = T.hores.slice(i0, i1 + 1);   // l'hora de més pluja, dins d'aquesta mateixa tongada
      var mes = tongada.reduce(function (m, x) { return x.mm > m.mm ? x : m; }, tongada[0]);
      resum.appendChild(document.createTextNode('Pluja '));
      var fi = (+T.hores[i1].hora + 1) % 24;
      resum.appendChild(el('b', null, i0 === i1 ? 'cap a les ' + +T.hores[i0].hora + ' h' : 'de ' + +T.hores[i0].hora + ' a ' + fi + ' h'));
      if (i1 > i0) resum.appendChild(document.createTextNode(' · més forta cap a les ' + +mes.hora + ' h'));
    }
    c.appendChild(resum);
    var sols = T.sols || (T.posta ? [{ data: T.diaHores || E.avui, posta: T.posta, sortida: '' }] : []);
    function solDe(data) { return sols.filter(function (y) { return y.data === data; })[0] || {}; }
    var tira = el('div', 'tira'), pctAnt = null;
    function col(feina, cls) { var d = el('div', 'col' + (feina ? ' feina' : '') + (cls ? ' ' + cls : '')); tira.appendChild(d); return d; }
    function colSol(hora, feina, posta) {
      var d = col(feina);
      d.appendChild(el('span', 'h', hora.replace(/^0/, '')));
      d.appendChild(svg(iconaSol(posta)));
      d.appendChild(el('span', 'nom-sol', posta ? 'Posta' : 'Sortida'));
    }
    T.hores.forEach(function (x, i) {
      var h = +x.hora, feina = h >= 7 && h < 19;
      if (i > 0 && h === 0) { var dm = col(false, 'dia'); dm.appendChild(el('span', null, 'DEMÀ')); }
      var d = col(feina, x.ara ? 'ara' : '');
      d.appendChild(el('span', 'h', x.ara ? 'Ara' : h + ' h'));
      d.appendChild(svg(celColor(x.icona, x.nit, 28)));
      d.appendChild(el('span', 't', x.temp != null ? x.temp + '°' : ''));
      var p = x.pluja;
      d.appendChild(el('span', 'pc', p != null && p >= 30 && p !== pctAnt ? p + '%' : ''));
      pctAnt = p;
      var bs = el('div', 'barres'), bi = el('i', x.mm ? '' : 'zero');
      bi.style.height = Math.max(3, Math.round(Math.min(1, (x.mm || 0) / MM_PLE) * 64)) + 'px';
      if (animar) bi.style.animationDelay = (i * 30) + 'ms'; else bi.style.animation = 'none';
      bs.appendChild(bi); d.appendChild(bs);
      d.appendChild(el('span', 'v', x.mm ? litres(x.mm) + ' l' : ''));
      // La sortida i la posta del sol, just després de l'hora en què passen.
      var sol = solDe(x.data || T.diaHores || E.avui);
      if (sol.sortida && +sol.sortida.slice(0, 2) === h && !x.ara) colSol(sol.sortida, feina, false);
      if (sol.posta && +sol.posta.slice(0, 2) === h) colSol(sol.posta, feina, true);
    });
    // Arrodonir les puntes de cada tros de fons de feina.
    var cols = [].slice.call(tira.children);
    cols.forEach(function (d, k) {
      if (!d.classList.contains('feina')) return;
      if (!cols[k - 1] || !cols[k - 1].classList.contains('feina')) d.classList.add('primera');
      if (!cols[k + 1] || !cols[k + 1].classList.contains('feina')) d.classList.add('ultima');
    });
    c.appendChild(tira);
    return c;
  }

  // ───────── Incidències de trànsit (Ajuntament de Girona) ─────────
  function pintaIncidencies() {
    var I = E.incidencies;
    app.appendChild(el('div', 'titol', 'Incidències'));
    app.appendChild(el('div', 'intro', 'Trànsit a Girona · avui i els 7 dies vinents'));
    var llista = I.llista || [];
    if (!llista.length) app.appendChild(el('div', 'buit', 'Cap incidència de trànsit prevista.'));
    llista.forEach(function (x, i) {
      var dia = /^\d{4}-\d\d-\d\d/.test(x.proper || x.des || '') ? (x.proper || x.des) : '';
      var clauInc = (x.titol || '') + '|' + (x.des || '');
      var b = el('button', 'inc' + (x.avui ? ' avui' : '') + (vista.incObert === clauInc ? ' obert' : ''));
      if (animar) b.style.animationDelay = (i * 70) + 'ms'; else b.style.animation = 'none';
      var d = el('span', 'inc-data');
      if (dia) {
        var dt = dataDe(dia);
        d.appendChild(el('small', null, x.avui ? 'AVUI' : DIES_C[dt.getDay()]));
        d.appendChild(el('b', null, String(dt.getDate())));
        d.appendChild(el('small', null, MESOS_C[dt.getMonth()]));
      }
      b.appendChild(d);
      var t = el('span', 'inc-txt');
      t.appendChild(el('b', null, x.titol || ''));
      if (x.hores) { var hs = String(x.hores); t.appendChild(el('span', 'hh', hs.charAt(0).toUpperCase() + hs.slice(1))); }
      else if (x.quan) t.appendChild(el('span', 'hh', x.quan));
      var det = el('span', 'inc-det'), dd = el('div');
      if (x.text) dd.appendChild(el('p', null, x.text));
      det.appendChild(dd); t.appendChild(det);
      b.appendChild(t);
      if (x.text) b.appendChild(el('span', 'chev'));
      b.addEventListener('click', function () {
        if (!x.text) return;
        vista.incObert = vista.incObert === clauInc ? '' : clauInc;
        app.querySelectorAll('.inc').forEach(function (c) { c.classList.toggle('obert', c === b && vista.incObert === clauInc); });
      });
      app.appendChild(b);
    });
    app.appendChild(el('div', 'font-t', 'Font: ' + (I.font || 'Ajuntament de Girona')));
    if (I.enllac && /^https:\/\//.test(I.enllac)) {
      var a = el('a', 'enllac-font', 'Obre la web de l\'Ajuntament ›'); a.href = I.enllac; a.target = '_blank'; a.rel = 'noopener noreferrer';
      app.appendChild(a);
    }
  }

  // ───────── Oficina ─────────
  var COLORS = ['#4d66f7', '#8d4fd0', '#0ea5a4', '#e0762b', '#d6336c', '#2f9e44'];
  function estatTreballador(nom) {
    var x = (E.fitxatgesAvui || []).filter(function (y) { return y.conductor === nom; })[0];
    if (!x || !x.fets.length) return { color: '#9a9ac4', text: 'No ha fitxat' };
    var u = x.fets[x.fets.length - 1];
    if (u.tipus === 'Inici pausa') return { color: '#f5a623', text: 'En pausa' };
    if (u.tipus === 'Sortida' || u.tipus === 'No treballa') return { color: '#9a9ac4', text: 'Ha acabat' };
    return { color: '#22c55e', text: 'Treballant' };
  }

  // El fitxatge de l'Albert: el temps i els botons (desfés / play / pausa / stop), sense línia del dia.
  function filaFitxatgeOficina() {
    var j = calculaJornada(E.jornada.fets);
    var f = el('div', 'of-jo');
    var q = el('div', 'q');
    var temps = el('span', 't', durada(j.minuts));
    q.appendChild(temps);
    q.appendChild(el('small', null, !E.jornada.fets.length ? 'El teu fitxatge' : j.enPausa ? 'En pausa' : j.acabada ? 'Jornada acabada' : 'Treballant'));
    if (E.jornada.fets.length) { var ep = el('span', 'estat-p' + (j.enPausa ? ' pausa' : j.acabada ? ' fi' : '')); ep.appendChild(el('i')); f.appendChild(ep); }
    f.appendChild(q);
    function b(cls, icona, nom, fn) {
      var x = boto('mini' + cls, fn); x.setAttribute('aria-label', nom); x.disabled = enviant;
      x.appendChild(typeof icona === 'string' ? el('span', icona) : icona); f.appendChild(x);
      return x;
    }
    var ultim = E.jornada.fets[E.jornada.fets.length - 1];
    if (ultim && ultim.potDesfer) b('', el('span', 'desf', '↶'), 'Desfés ' + ultim.tipus, function () {
      pregunta('Vols desfer «' + ultim.tipus + ' ' + ultim.hora + '»?', 'Desfés', 'No').then(function (si) {
        if (si) fes('desfesFitxatge', []).catch(function () { /* ja avisat */ });
      });
    });
    if (j.possibles.indexOf('Entrada') >= 0) b(' blau', 'i-play', 'Comença la jornada', comenca);
    if (j.possibles.indexOf('Fi pausa') >= 0) b(' blau', 'i-play', 'Torna de la pausa', function () { fitxa('Fi pausa'); });
    if (j.possibles.indexOf('Inici pausa') >= 0) b('', 'i-pausa', 'Pausa', function () { fitxa('Inici pausa'); });
    if (j.possibles.indexOf('Sortida') >= 0) b('', 'i-stop', 'Acaba la jornada', function () { acaba(calculaJornada(E.jornada.fets)); });
    if (j.treballant) rellotge = setInterval(function () { temps.textContent = durada(calculaJornada(E.jornada.fets).minuts); }, 15000);
    return f;
  }

  // La tira de dies amb ruta publicada (i avui). Tocar-ne un carrega la ruta d'aquell dia.
  function tiraDies() {
    var dates = E.dates.slice();
    if (dates.indexOf(E.data) < 0) dates.push(E.data);
    dates.sort();
    var t = el('div', 'dies');
    dates.forEach(function (d) {
      var dt = dataDe(d);
      var b = boto('dia' + (d === E.data ? ' si' : ''), function () {
        if (d === E.data) return;
        t.querySelectorAll('.dia').forEach(function (x) { x.classList.toggle('si', x === b); });
        vista.data = d; vista.bloc = ''; animar = true; carrega();
      });
      b.appendChild(el('small', null, d === E.avui ? 'AVUI' : DIES_C[dt.getDay()]));
      b.appendChild(el('b', null, String(dt.getDate())));
      b.appendChild(el('span', 'mes', MESOS_C[dt.getMonth()]));
      t.appendChild(b);
    });
    despres.push(function () { var s = t.querySelector('.si'); if (s) t.scrollLeft = s.offsetLeft - t.clientWidth / 2 + s.offsetWidth / 2; });
    return t;
  }

  function xipsConductors() {
    var c = el('div', 'conds');
    E.conductors.forEach(function (nom, i) {
      var b = boto('cnd' + (nom === E.conductor ? ' si' : ''), function () {
        if (nom === E.conductor) return;
        c.querySelectorAll('.cnd').forEach(function (x) { x.classList.toggle('si', x === b); });
        vista.conductor = nom; vista.bloc = ''; animar = true; carrega();
      });
      var av = el('span', 'av', nomBonic(nom).charAt(0)); av.style.background = COLORS[i % COLORS.length];
      var es = E.data === E.avui ? estatTreballador(nom) : null;
      if (es) { var pt = el('i'); pt.style.background = es.color; av.appendChild(pt); }
      b.appendChild(av);
      var tx = el('span'); tx.appendChild(el('b', null, nomBonic(nom))); tx.appendChild(el('small', null, es ? es.text : 'Ruta'));
      b.appendChild(tx);
      c.appendChild(b);
    });
    return c;
  }

  function pintaOficina() {
    app.appendChild(capcalera(diaSetmana(E.avui), salutacio()));
    if (E.jornada) app.appendChild(filaFitxatgeOficina());
    app.appendChild(tiraDies());
    app.appendChild(xipsConductors());
    var usuaris = 0, faltes = 0;
    E.ruta.forEach(function (p) { if (esPersona(p)) { usuaris++; if (faltesFila(p).length) faltes++; } });
    if (E.ruta.length) app.appendChild(el('div', 'resum-of', faltes + (faltes === 1 ? ' falta' : ' faltes') + ' · ' + usuaris + (E.consorci ? ' persones' : ' parades') + ' · toca una persona per marcar una falta'));
    app.appendChild(fullRuta());
  }

  // Equip: els fitxatges d'avui, corregir hores (de qualsevol dia de l'últim mes, també els seus) i revisar jornades obertes.
  function pintaEquip() {
    app.appendChild(el('div', 'titol', 'Equip'));
    app.appendChild(el('div', 'intro', 'Fitxatges d\'avui · ' + diaSetmana(E.avui).toLowerCase()));
    selectorAparenca(app);   // a dalt de tot, com a «Jo» dels conductors

    var fa = el('div', 'targeta');
    E.fitxatgesAvui.forEach(function (x, i) {
      var l = el('div', 'fx');
      var av = el('span', 'pt'); av.style.background = estatTreballador(x.conductor).color; l.appendChild(av);
      var tp = el('span', 'tp');
      tp.appendChild(el('b', null, nomBonic(x.conductor) + ' · ' + estatTreballador(x.conductor).text));
      tp.appendChild(el('small', null, x.fets.length ? x.fets.map(function (y) { return y.tipus + ' ' + y.hora; }).join(' · ') : 'encara no ha fitxat'));
      l.appendChild(tp);
      fa.appendChild(l);
    });
    if (!E.fitxatgesAvui.length) fa.appendChild(el('div', 'nota', 'Cap fitxatge avui.'));
    app.appendChild(fa);

    // Corregir: tria dia i persona.
    var cv = el('div', 'targeta');
    var h = el('h5'); h.appendChild(el('span', null, 'Corregeix fitxatges')); cv.appendChild(h);
    cv.appendChild(triaDiaPersona());
    if (!E.jornadaVista.length) {
      cv.appendChild(el('div', 'nota', 'Cap fitxatge aquest dia.'));
      // Un dia que l'Albert es va oblidar de fitxar del tot: hi posa l'entrada i la sortida.
      if (E.conductor === E.qui.nom && E.data < E.avui) {
        var hi = {};
        ['Entrada', 'Sortida'].forEach(function (tipus) {
          var l = el('div', 'fx'); l.appendChild(el('span', 'tp', tipus));
          hi[tipus] = el('input'); hi[tipus].type = 'time'; l.appendChild(hi[tipus]); cv.appendChild(l);
        });
        var fb = el('div', 'fila-botons');
        fb.appendChild(boto('petit blau', function () {
          if (!hi.Entrada.value || !hi.Sortida.value) return mostraAvis('Posa les dues hores.');
          fes('completaJornada', [E.conductor, E.data, { 'Entrada': hi.Entrada.value, 'Sortida': hi.Sortida.value }]).catch(function () {});
        }, 'Afegeix la jornada'));
        cv.appendChild(fb);
      }
    }
    E.jornadaVista.forEach(function (f) {
      var l = el('div', 'fx');
      l.appendChild(el('span', 'pt' + (/pausa/.test(f.tipus) ? ' pausa' : '')));
      l.appendChild(el('span', 'hh', f.hora));
      l.appendChild(el('span', 'tp', f.tipus));
      l.appendChild(boto('', function () { corregeix(f); }, 'Corregeix'));
      cv.appendChild(l);
    });
    app.appendChild(cv);

    // Jornades obertes (dies amb ruta sense fitxar o sense acabar).
    if (!E.incompletes.length) {
      var be = el('div', 'targeta'), hb = el('h5'); hb.appendChild(el('span', null, 'Jornades obertes')); be.appendChild(hb);
      be.appendChild(el('div', 'nota', 'Cap jornada per revisar.'));
      app.appendChild(be);
    }
    E.incompletes.forEach(function (p) {
      var b = el('div', 'targeta');
      var hh = el('h5'); hh.appendChild(el('span', null, 'Jornada oberta · ' + nomBonic(p.conductor))); hh.appendChild(el('span', null, diaSetmana(p.data))); b.appendChild(hh);
      b.appendChild(el('div', 'nota', p.fets.length ? p.fets.map(function (f) { return f.tipus + ' ' + f.hora; }).join(' · ') : 'Cap fitxatge aquest dia.'));
      var camps = {};
      p.falten.forEach(function (tipus) {
        var lb = el('div', 'fx'); lb.appendChild(el('span', 'tp', tipus));
        var i = el('input'); i.type = 'time'; i.value = p.proposta[tipus] || ''; camps[tipus] = i;
        lb.appendChild(i); b.appendChild(lb);
      });
      var fb = el('div', 'fila-botons');
      fb.appendChild(boto('petit blau', function () {
        var hores = {}; Object.keys(camps).forEach(function (k) { hores[k] = camps[k].value; });
        fes('completaJornada', [p.conductor, p.data, hores]).catch(function () {});
      }, 'Valida'));
      if (!p.fets.length) fb.appendChild(boto('petit', function () { fes('marcaSenseJornada', [p.conductor, p.data]).catch(function () {}); }, 'No va treballar'));
      b.appendChild(fb);
      app.appendChild(b);
    });

    if (PROTOTIP) botonsPrototip();
  }

  // Les dues caselles de Corregeix: dia (tots els de l'últim mes) i persona (els conductors i l'Albert).
  function triaDiaPersona() {
    var t = el('div', 'fila-botons tria');
    var sd = el('select', 'camp');
    var dates = [];
    for (var n = 30; n >= 0; n--) dates.push(isoMes(E.avui, -n));
    dates = dates.filter(function (d) { return d >= (E.fitxatgesDesDel || ''); });
    if (dates.indexOf(E.data) < 0) dates.push(E.data);
    dates.sort().forEach(function (d) { var o = el('option', null, diaSetmana(d)); o.value = d; sd.appendChild(o); });
    sd.value = E.data;
    var sc = el('select', 'camp');
    (E.treballadors || E.conductors).forEach(function (x) { var o = el('option', null, nomBonic(x)); o.value = x; sc.appendChild(o); });
    sc.value = E.conductor;
    sd.onchange = sc.onchange = function () { vista.data = sd.value; vista.conductor = sc.value; vista.bloc = ''; carrega(); };
    t.appendChild(sd); t.appendChild(sc);
    return t;
  }

  // Canvia de pàgina. Si a Equip havia triat ell mateix o un dia sense ruta, en tornar a les rutes es posa el d'avui.
  function vesAOficina(pagina) {
    vista.pagina = pagina;
    var cond = vista.conductor || E.conductor, dia = vista.data || E.data;   // el que ha triat, encara que no hagi arribat
    var senseRuta = E.conductors.indexOf(cond) < 0, senseDia = E.dates.indexOf(dia) < 0 && dia !== E.avui;
    if (pagina || !(senseRuta || senseDia)) return pinta();
    if (senseRuta) vista.conductor = '';
    if (senseDia) vista.data = '';
    vista.bloc = '';
    carrega(true);
  }

  function corregeix(f) {
    var d = document.getElementById('dialeg'), c = document.getElementById('caixa');
    c.innerHTML = '';
    c.appendChild(el('p', null, 'Hora correcta de «' + f.tipus + '».\nDeixa-ho en blanc per anul·lar-lo' +
      (/pausa/.test(f.tipus) ? ' (s\'anul·larà tota la pausa).' : '.')));
    var i = el('input', 'camp'); i.type = 'time'; i.value = f.hora; c.appendChild(i);
    var bs = el('div', 'botons2');
    bs.appendChild(boto('no', function () { d.classList.remove('obert'); }, 'Cancel·la'));
    bs.appendChild(boto('si', function () {
      d.classList.remove('obert');
      fes('corregeixFitxatge', [E.conductor, E.data, f.id, i.value]).catch(function () {});
    }, 'Desa'));
    c.appendChild(bs);
    d.classList.add('obert');
  }

  // ───────── Inici ─────────
  // Si l'app es queda oberta d'un dia per l'altre, en tornar-hi es recarrega.
  document.addEventListener('visibilitychange', function () {
    if (document.hidden || !E || enviant || document.getElementById('capa').classList.contains('oberta')) return;
    if (avuiMobil() !== E.avui || Date.now() - darreraCarrega > 5 * 60000) carrega();
  });
  window.addEventListener('resize', function () { setTimeout(ajustaNoms, 50); });
  // Cada 2 minuts, si l'app és a la vista i no s'està fent res, es demanen les dades noves a Google
  // (així es veuen les faltes que marquen l'oficina o l'altre conductor).
  setInterval(function () {
    if (document.hidden || !E || ocupat || enviant || obert()) return;
    carrega();
  }, 2 * 60000);
  // Si s'obre un enllaç amb clau mentre l'app ja és oberta.
  window.addEventListener('hashchange', function () {
    if (PROTOTIP) return;
    var k = clauDe(location.hash);
    if (!k) return;
    clau = k; desaClau(k); history.replaceState(null, '', location.pathname); carrega(true);
  });

  if (!clau) { treuEntrada(); pintaSenseClau(false); }
  else carrega(true);
})();
