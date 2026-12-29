/*
 * ELSA — BANC DE PROVES (prototip.html). Fa veure que és Google, però tot queda dins del mòbil
 * i s'esborra en tornar a començar. No envia res a cap lloc. Noms i centres inventats.
 *
 * L'app és la del disseny nou (app-nou.js). Hi ha l'app del conductor, la de l'oficina i la d'un conductor d'una ruta
 * del Consorci (a «Jo» o a «Equip»: «Prova l'app…» / «Prova una ruta del Consorci»). Tres tocs seguits a la salutació
 * (a dalt) tornen a començar. Les parades, els centres i les persones del Consorci també són inventats.
 */
(function () {
  'use strict';

  // Usuaris inventats (nom + primer cognom, com a la ruta). N'hi ha de llargs per veure com hi caben.
  var NOMS = ['MARIA PUIG', 'JOAN FERRER', 'MONTSERRAT VILA', 'JOSEP SOLER', 'CARME ROCA', 'PERE CASAS',
    'ROSA FONT', 'ANTONI SERRA', 'TERESA PRAT', 'FRANCESC BOSCH', 'NÚRIA COSTA', 'JAUME RIBAS',
    'DOLORS MAS', 'LLUÍS PONS', 'ENGRÀCIA COMAS', 'RAMON VIDAL', 'PILAR GARCIA', 'MIQUEL TORRES',
    'ANNA SALA', 'ENRIC MOLINA', 'CONXITA BATLLE', 'JORDI PAGÈS', 'MERCÈ RIERA', 'AGUSTÍ ROVIRA',
    'ISABEL MARTÍ', 'XAVIER CODINA', 'GLÒRIA FORNS', 'SALVADOR PLA', 'MARGARIDA COLL', 'VICENÇ GIRALT',
    'LOURDES SABATER', 'ALBERT OLIVA', 'ROSER BALLESTER', 'MANEL ESTEVE', 'EULÀLIA NADAL', 'BLAI ARNAU',
    'FINA CAMPS', 'TOMÀS GASULL'];
  // Tan llargs com el nom real més llarg de la ruta (19–20 lletres), inventats.
  var NOMS_LLARGS = ['MARIA ÀNGELS BOSCHMA', 'MERCEDES ECHEGARAYS', 'PALMIRA ZUBIAURRETA'];
  var CENTRES = ['LES ROSES', 'EL ROURE', 'SANT NARCÍS', 'LA MIMOSA'];
  var MOTIUS = ['Visita mèdica', 'S\'ha dormit', 'Assumptes personals', 'No ha volgut', 'No ho sabem', 'Salut', 'Vacances', 'Altres'];
  var DIES = ['diumenge', 'dilluns', 'dimarts', 'dimecres', 'dijous', 'divendres', 'dissabte'];

  var S = null;   // l'estat inventat
  var seguent = 1;

  function dosX(n) { return (n < 10 ? '0' : '') + n; }
  function iso(d) { return d.getFullYear() + '-' + dosX(d.getMonth() + 1) + '-' + dosX(d.getDate()); }
  function avui() { return iso(new Date()); }
  function araHora() { var d = new Date(); return dosX(d.getHours()) + ':' + dosX(d.getMinutes()); }
  function diaAnterior(isoD) {
    var p = isoD.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2], 12);
    do { d.setDate(d.getDate() - 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return iso(d);
  }
  function remena(a) { a = a.slice(); for (var i = a.length - 1; i > 0; i--) { var j = Math.floor(Math.random() * (i + 1)); var t = a[i]; a[i] = a[j]; a[j] = t; } return a; }
  function atzar(p) { return Math.random() < p; }
  function curta(i) { return i.slice(8, 10) + '/' + i.slice(5, 7); }
  function nouId() { return 'p' + (seguent++); }

  // Una ruta nova a l'atzar, com la real: MATÍ 14–18 usuaris (anades), MIGDIA 4–8 (tornades dels que només
  // fan matí i anades dels que només fan tarda) i TARDA 14–18 (tornades). Els centres van entremig.
  function entre(a, b) { return a + Math.floor(Math.random() * (b - a + 1)); }
  function rutaNova() {
    var persones = remena(NOMS).map(function (n, k) {
      return { soci: String(2001 + k), nom: n, centre: CENTRES[k % CENTRES.length], nou: false, cadira: false, aniversari: false };
    });
    var nMati = entre(14, 18), nMigdia = entre(4, 8), nTarda = entre(14, 18);
    var nTornenMigdia = Math.min(nMigdia - 1, entre(2, 4)), nVenenMigdia = nMigdia - nTornenMigdia;
    var mati = persones.slice(0, nMati);
    var tornenMigdia = mati.slice(0, nTornenMigdia);                         // només fan el matí
    var venenMigdia = persones.slice(nMati, nMati + nVenenMigdia);            // només fan la tarda
    var tarda = mati.slice(nTornenMigdia).concat(venenMigdia).slice(0, nTarda);
    // Si no n'hi ha prou, s'hi afegeixen persones que només tornen a la tarda.
    var extres = persones.slice(nMati + nVenenMigdia, nMati + nVenenMigdia + Math.max(0, nTarda - tarda.length));
    tarda = tarda.concat(extres);
    var surten = mati.concat(venenMigdia, extres);
    // Sempre hi ha aquest nom llarg, el primer del matí i de la tarda, per provar com hi cap tot.
    var llarga = mati[nTornenMigdia];
    llarga.nom = 'CARME FONTANILLES';
    // Botons de mapa i telèfon: adreça d'un lloc públic i telèfons inventats (al prototip no es truca mai).
    surten.forEach(function (p, k) {
      p.adreca = 'Plaça del Vi 1, Girona';
      p.telefons = p === llarga ? [{ qui: 'Cuidadora', tel: '000' }, { qui: 'Casa', tel: '000' }]
        : [[{ qui: 'Filla', tel: '000' }], [{ qui: 'Casa', tel: '000' }, { qui: 'Fill', tel: '000' }], []][k % 3];
    });
    function primer(llista) { return [llarga].concat(remena(llista.filter(function (p) { return p !== llarga; }))); }
    // Sempre hi ha d'haver algun NOU i alguna CADIRA (de vegades més d'un).
    remena(surten).slice(0, entre(1, 2)).forEach(function (p) { p.nou = true; });
    remena(surten).slice(0, entre(2, 4)).forEach(function (p) { p.cadira = true; });
    // Un o dos aniversaris.
    var anys = remena(surten.filter(function (p) { return p !== llarga; })).slice(0, entre(1, 2));
    anys.forEach(function (p) { p.aniversari = true; });
    // Sempre, el cas més difícil: nom llarg + NO + NOU + CADIRA + 🎂 (el nom no es pot tallar mai).
    var dificil = anys[0];
    dificil.nom = NOMS_LLARGS[Math.floor(Math.random() * NOMS_LLARGS.length)];
    dificil.nou = dificil.cadira = true;
    var ruta = [];
    function hh(m) { return dosX(Math.floor(m / 60)) + ':' + dosX(m % 60); }
    function bloc(nomBloc, inici, llista, trajecte) {
      var h = inici;
      llista.forEach(function (p, k) {
        if (k && k % 5 === 0) { ruta.push({ bloc: nomBloc, hora: hh(h), tipus: 'Centre', nom: CENTRES[(k / 5) % CENTRES.length], faltes: [] }); h += 10; }
        ruta.push({ bloc: nomBloc, hora: hh(h), tipus: 'Usuari', soci: p.soci, nom: p.nom, centre: p.centre, trajecte: trajecte,
          faltes: [], futures: [], nou: p.nou, cadira: p.cadira, aniversari: p.aniversari, adreca: p.adreca, telefons: p.telefons });
        h += 8;
      });
      ruta.push({ bloc: nomBloc, hora: hh(h), tipus: 'Centre', nom: CENTRES[entre(0, CENTRES.length - 1)], faltes: [] });
    }
    bloc('MATÍ', 7 * 60 + 40, primer(mati), 'Anada');
    bloc('MIGDIA', 12 * 60 + 45, tornenMigdia.concat(venenMigdia).map(function (p) { return p; }), null);
    bloc('TARDA', 16 * 60 + 40, primer(tarda), 'Tornada');
    ruta.forEach(function (r) {
      if (r.soci === dificil.soci) r.faltes.push({ id: 'p-dificil', soci: r.soci, nom: r.nom, trajecte: 'Tot el dia', tipus: 'Només aquest dia', motiu: 'No ho sabem', finsAl: '', marcatPer: 'OFICINA' });
    });
    // Al migdia, els del matí tornen i els de la tarda van.
    ruta.forEach(function (r) { if (r.bloc === 'MIGDIA' && r.tipus === 'Usuari') r.trajecte = tornenMigdia.some(function (p) { return p.soci === r.soci; }) ? 'Tornada' : 'Anada'; });
    return ruta;
  }

  // ───────── Una ruta del Consorci inventada: parades fixes (llocs públics), centres i persones de mentida ─────────
  // Matí: cada parada i, a sota, qui hi puja; al final, els centres. Tarda: el mateix al revés (qui hi baixa).
  var PARADES_C = [
    { nom: 'VILANOVA · PLAÇA MAJOR', m: '07:20', t: '17:55', adreca: 'Plaça del Vi 1, Girona' },
    { nom: 'VILANOVA · ESTACIÓ', m: '07:28', t: '17:47', adreca: 'Plaça d\'Espanya, Girona' },
    { nom: 'SANT ROC · MARQUESINA DIRECCIÓ GIRONA', m: '07:45', t: '17:30', adreca: '41.9794,2.8214' },
    { nom: 'MASIA EL PI', m: '08:02', t: '17:12', adreca: '' },
  ];
  var CENTRES_C = [{ nom: 'EL ROURE', m: '08:25', t: '16:50', adreca: 'Plaça de la Independència, Girona' }, { nom: 'LES ROSES', m: '08:40', t: '16:35', adreca: 'Parc de la Devesa, Girona' }];
  function rutaConsorci() {
    var gent = remena(NOMS).slice(0, 8).map(function (n, k) {
      return { soci: 'C' + (k + 1), nom: n, centre: CENTRES_C[k % 2].nom, parada: PARADES_C[[0, 0, 1, 2, 2, 2, 3, 1][k]].nom, cadira: false };
    });
    gent[2].nom = NOMS_LLARGS[Math.floor(Math.random() * NOMS_LLARGS.length)];
    gent[entre(0, 7)].cadira = true;
    var ruta = [];
    function punt(bloc, tipus, x) {
      ruta.push({ bloc: bloc, hora: bloc === 'MATÍ' ? x.m : x.t, tipus: tipus, soci: '', nom: x.nom, centre: tipus === 'Centre' ? x.nom : '', trajecte: '',
        ruta: 'A0', adreca: x.adreca, missatge: (tipus === 'Centre' ? 'Ja sortim del centre ' : 'Ja sortim de ') + x.nom, faltes: [] });
    }
    function persones(bloc, x) {
      gent.filter(function (g) { return g.parada === x.nom; }).forEach(function (g) {
        ruta.push({ bloc: bloc, hora: bloc === 'MATÍ' ? x.m : x.t, tipus: 'Usuari', soci: g.soci, nom: g.nom, centre: g.centre, parada: x.nom, ruta: 'A0',
          trajecte: bloc === 'MATÍ' ? 'Anada' : 'Tornada', faltes: [], futures: [], nou: false, cadira: g.cadira, aniversari: false });
      });
    }
    PARADES_C.forEach(function (x) { punt('MATÍ', 'Parada', x); persones('MATÍ', x); });
    CENTRES_C.forEach(function (x) { punt('MATÍ', 'Centre', x); });
    CENTRES_C.slice().reverse().forEach(function (x) { punt('TARDA', 'Centre', x); });
    PARADES_C.slice().reverse().forEach(function (x) { punt('TARDA', 'Parada', x); persones('TARDA', x); });
    return ruta;
  }

  // ───────── L'estat inventat ─────────
  // rol: 'Conductor' (l'app del conductor) o 'Oficina' (l'app de l'oficina, amb tres conductors inventats).
  var CONDUCTORS = ['MARTA', 'PAU', 'JORDI', 'NIL'];
  var CONSORCI = { NIL: true };   // en Nil fa una ruta del Consorci
  var OFICINA = 'OFICINA';

  function diaSeguent(isoD) {
    var p = isoD.split('-'), d = new Date(+p[0], +p[1] - 1, +p[2], 12);
    do { d.setDate(d.getDate() + 1); } while (d.getDay() === 0 || d.getDay() === 6);
    return iso(d);
  }
  function mesDies(isoD, n) { var p = isoD.split('-'); return iso(new Date(+p[0], +p[1] - 1, +p[2] + n, 12)); }
  function f(tipus, hora, origen) { return { id: nouId(), tipus: tipus, hora: hora, potDesfer: false, origen: origen || 'App' }; }
  function jornadaSencera(e, p1, p2, s) { return [f('Entrada', e), f('Inici pausa', p1), f('Fi pausa', p2), f('Sortida', s)]; }

  // Torna a començar: ruta nova, cap fitxatge propi. A vegades, "ahir no va fitxar la sortida".
  function reinicia(rol) {
    var a = avui(), ant = diaAnterior(a);
    var oblit = atzar(1 / 3);
    var fetsAnt = [f('Entrada', '07:32'), f('Inici pausa', '11:05'), f('Fi pausa', '11:35')];
    if (!oblit) fetsAnt.push(f('Sortida', '15:41'));
    // rol 'Consorci': l'app del conductor, amb una ruta del Consorci.
    S = { rol: rol || (S && S.rol) || 'Conductor', avui: a, anterior: ant, fets: [], fetsAnt: fetsAnt,
      ajustables: oblit ? [{ data: ant, sortida: '15:41' }] : [], rutes: {}, fitx: {}, incompletes: [] };
    S.nom = S.rol === 'Oficina' ? OFICINA : 'PROTOTIP';
    // Dies amb ruta publicada: els 5 dies feiners anteriors, avui (si és feiner) i el següent.
    var dates = [], d = a;
    for (var k = 0; k < 5; k++) { d = diaAnterior(d); dates.unshift(d); }
    var dt = new Date(); if (dt.getDay() !== 0 && dt.getDay() !== 6) dates.push(a);
    dates.push(diaSeguent(a));
    S.dates = dates;
    // Fitxatges inventats dels conductors (per a l'oficina).
    dates.filter(function (x) { return x < a; }).forEach(function (x, i) {
      S.fitx['MARTA|' + x] = jornadaSencera('07:0' + (i % 6), '09:30', '09:55', '14:4' + (i % 6));
      S.fitx['JORDI|' + x] = jornadaSencera('11:5' + (i % 6), '15:00', '15:20', '19:3' + (i % 6));
      if (x !== ant) S.fitx['PAU|' + x] = jornadaSencera('07:1' + (i % 6), '11:00', '11:30', '15:0' + (i % 6));
      S.fitx['NIL|' + x] = jornadaSencera('06:5' + (i % 6), '09:20', '15:50', '18:3' + (i % 6));   // jornada partida (Consorci)
    });
    // En Pau es va oblidar de fitxar la sortida el dia anterior: jornada oberta per revisar.
    S.fitx['PAU|' + ant] = [f('Entrada', '07:14'), f('Inici pausa', '11:02'), f('Fi pausa', '11:31')];
    S.incompletes = [{ conductor: 'PAU', data: ant, fets: S.fitx['PAU|' + ant], falten: ['Sortida'], proposta: { Sortida: '15:22' }, ajustable: true }];
    // Avui: la Marta treballa, en Pau és en pausa i en Jordi encara no ha començat.
    var h = new Date().getHours();
    if (h >= 8) {
      S.fitx['MARTA|' + a] = [f('Entrada', '07:06'), f('Inici pausa', '09:30'), f('Fi pausa', '09:52')];
      S.fitx['PAU|' + a] = [f('Entrada', '07:11'), f('Inici pausa', araHora())];
    }
  }

  function jornadaAmbDesfer(fets, totElDia) {
    // Es pot desfer l'últim fitxatge durant 10 minuts (l'oficina, la seva sortida, tot el dia).
    return fets.map(function (x, k) {
      var c = JSON.parse(JSON.stringify(x));
      c.potDesfer = k === fets.length - 1 && x.origen === 'App' && (Date.now() - (x.quan || 0) < 10 * 60000 || (totElDia && x.tipus === 'Sortida'));
      return c;
    });
  }

  // La ruta d'un dia i un conductor (es fa a l'atzar la primera vegada i després es guarda).
  function rutaDe(data, cond) {
    var k = data + '|' + cond;
    if (!S.rutes[k]) S.rutes[k] = esConsorci(cond) ? rutaConsorci() : rutaNova();
    return S.rutes[k];
  }
  function esConsorci(cond) { return CONSORCI[cond] || (cond === S.nom && S.rol === 'Consorci'); }
  function quinaRuta(ctx) {
    if (S.rol !== 'Oficina') return rutaDe(S.avui, S.nom);
    var e = triats(ctx);
    return rutaDe(e.data, e.conductor);
  }
  function triats(ctx) {
    ctx = ctx || {};
    var treb = CONDUCTORS.concat(OFICINA);
    var data = /^\d{4}-\d\d-\d\d$/.test(ctx.data || '') ? ctx.data : (S.dates.indexOf(S.avui) >= 0 ? S.avui : S.dates[S.dates.length - 1]);
    var conductor = treb.indexOf(ctx.conductor) >= 0 ? ctx.conductor : CONDUCTORS[0];
    return { data: data, conductor: conductor };
  }
  function fitxDe(cond, data) {
    if (cond === OFICINA && data === S.avui) return S.fets;
    return S.fitx[cond + '|' + data] || (S.fitx[cond + '|' + data] = []);
  }

  function estat(ctx) {
    if (!S || S.avui !== avui()) reinicia(S && S.rol);
    var r = { qui: { nom: S.nom, rol: S.rol === 'Oficina' ? 'Oficina' : 'Conductor' }, avui: S.avui,
      motius: MOTIUS, motiuAmbText: 'Altres', maxText: 80, trajectes: ['Tot el dia', 'Anada', 'Tornada'],
      tipusFalta: ['Només aquest dia', 'Fins a una data', 'Fins a nou avís'], minutsJornada: 459, minutsAvis: 510,
      jornada: { fets: jornadaAmbDesfer(S.fets, S.rol === 'Oficina') } };
    if (S.rol === 'Oficina') {
      var e = triats(ctx);
      r.dates = S.dates.slice(); r.data = e.data; r.conductor = e.conductor;
      r.conductors = CONDUCTORS.slice(); r.treballadors = CONDUCTORS.concat(OFICINA);
      r.fitxatgesDesDel = mesDies(S.avui, -30);
      r.ajustables = [];
      r.incompletes = JSON.parse(JSON.stringify(S.incompletes));
      r.jornadaVista = r.data <= S.avui ? JSON.parse(JSON.stringify(fitxDe(r.conductor, r.data))) : [];
      r.fitxatgesAvui = CONDUCTORS.map(function (c) { return { conductor: c, fets: JSON.parse(JSON.stringify(fitxDe(c, S.avui))) }; });
      if (S.fets.length) r.fitxatgesAvui.push({ conductor: OFICINA, fets: JSON.parse(JSON.stringify(S.fets)) });
      r.ruta = CONDUCTORS.indexOf(r.conductor) >= 0 ? JSON.parse(JSON.stringify(rutaDe(r.data, r.conductor))) : [];
    } else {
      r.data = S.avui; r.conductor = S.nom;
      r.recents = S.fetsAnt.length ? [{ data: S.anterior, fets: S.fetsAnt }] : [];
      r.ajustables = S.ajustables.slice();
      var ruta = rutaDe(S.avui, S.nom);
      // Com a l'app de veritat: la ruta no es veu fins que s'ha començat la jornada.
      if (!S.fets.length) { r.rutaPrevia = JSON.parse(JSON.stringify(ruta)); r.previaFins = '07:45'; }
      r.ruta = S.fets.length ? JSON.parse(JSON.stringify(ruta)) : [];
    }
    // Com Google: ruta del Consorci → només matí i tarda, i les targetes de parada i de centre.
    r.consorci = !!esConsorci(r.conductor);
    r.blocs = r.consorci ? ['MATÍ', 'TARDA'] : ['MATÍ', 'MIGDIA', 'TARDA'];
    r.temps = tempsFals();
    r.incidencies = incidenciesFalses();
    return r;
  }

  // ───────── El temps i les incidències (inventats, amb el mateix format que enviarà Google) ─────────
  var CELS = [['sol', 'Serè'], ['sol-nuvol', 'Poc ennuvolat'], ['nuvol', 'Ennuvolat'], ['pluja-sol', 'Ennuvolat amb ruixats'], ['pluja', 'Pluja'], ['tempesta', 'Tempesta'], ['boira', 'Boira']];
  var celDia = null;
  function tempsFals() {
    if (!celDia || celDia.dia !== S.avui) {
      celDia = { dia: S.avui, cel: CELS[entre(0, 4)], max: entre(11, 17), avis: atzar(0.5), setmana: [] };
      for (var k = 0; k < 7; k++) { var c = k ? CELS[entre(0, 4)] : celDia.cel, mn = entre(2, 8); celDia.setmana.push({ c: c, min: mn, max: mn + entre(5, 10), pluja: /pluja|tempesta/.test(c[0]) ? entre(40, 90) : entre(0, 20) }); }
    }
    var ara = new Date(), h = ara.getHours(), nit = h < 8 || h >= 18;
    var c = celDia.cel, pluja = celDia.setmana[0].pluja;
    // Les properes 24 hores: plou una estona cap al vespre (de les 16 a les 21) i el % va per franges de 6 hores, com l'AEMET.
    var diaH = S.avui, hores = [], MM = { 16: 0.2, 17: 0.6, 18: 1.4, 19: 0.9, 20: 0.3, 21: 0.1 };
    for (var k = 0; k < 24; k++) {
      var x = (h + k) % 24, dia = mesDies(S.avui, Math.floor((h + k) / 24)), mm = MM[x] || 0;
      var ci = mm ? CELS[4] : x % 5 === 0 ? CELS[2] : CELS[1];
      hores.push({ hora: dosX(x), data: dia, ara: k === 0, cel: '', celText: ci[1], icona: ci[0], nit: x < 8 || x >= 18,
        temp: celDia.max - Math.round(Math.abs(x - 14) / 2), mm: mm, pluja: x >= 18 ? 70 : x >= 12 ? 40 : x >= 6 ? 10 : 20 });
    }
    return {
      municipi: 'Girona', font: '© AEMET · dades inventades (prototip)', actualitzat: new Date(Date.now() - 50 * 60000).toISOString(),
      ara: { hora: dosX(h), temp: celDia.max - Math.round(Math.abs(h - 14) / 2), sensacio: celDia.max - 3, cel: '', celText: c[1], icona: c[0], nit: nit,
        humitat: 70, vent: 13, ventDir: 'N', ratxa: 24 },
      avui: { data: S.avui, cel: '', celText: c[1], icona: c[0], max: celDia.max, min: celDia.setmana[0].min, pluja: pluja,
        sensMax: celDia.max - 1, sensMin: 3, uv: 2, vent: 13, ventDir: 'N', ratxa: 24, mm: /pluja/.test(c[0]) ? 1.5 : 0, sortida: '08:14', posta: '17:23' },
      trams: [{ nom: 'MATÍ', de: 7, a: 12, pluja: Math.max(0, pluja - 30), mm: 0, passat: h >= 12 },
        { nom: 'MIGDIA', de: 12, a: 15, pluja: pluja, mm: 0, passat: h >= 15 },
        { nom: 'TARDA', de: 15, a: 19, pluja: pluja, mm: 0.5, passat: h >= 19 }],
      diaHores: diaH, posta: '17:23', hores: hores,
      sols: [{ data: S.avui, sortida: '08:14', posta: '17:23' }, { data: mesDies(S.avui, 1), sortida: '08:14', posta: '17:24' }],
      dies: celDia.setmana.map(function (d, k) { return { data: mesDies(S.avui, k), cel: '', celText: d.c[1], icona: d.c[0], max: d.max, min: d.min, pluja: d.pluja }; }),
      avisos: celDia.avis ? [{ nivell: 'groc', fenomen: 'vent', text: 'Avís groc per vent', zona: 'Prelitoral de Girona',
        des: S.avui + 'T06:00:00+01:00', fins: S.avui + 'T23:59:00+01:00' }] : [],
    };
  }
  function incidenciesFalses() {
    var a = S.avui;
    function inc(dies, titol, hores, text) { var d = mesDies(a, dies); return { titol: titol, quan: '', des: d, fins: d, obert: false, avui: dies === 0, proper: d, hores: hores, text: text }; }
    return { font: 'Ajuntament de Girona (inventades, prototip)', enllac: 'https://web.girona.cat/mobilitat/incidencies', actualitzat: new Date().toISOString(), hiHaAvui: true,
      llista: [inc(0, 'Tall d\'una plaça del Barri Vell', 'de 10.30 a 14 h', 'Es tallarà la circulació per un acte.\n• Desviament pel carrer del costat.'),
        inc(2, 'Afectació en un carrer de l\'Eixample', 'de 8 a 13 h', 'Obres a la calçada. Un sol carril de circulació.'),
        inc(3, 'Talls per una cursa popular', '', 'Talls al llarg del recorregut durant el matí.'),
        inc(6, 'Mercat al passeig', 'de 7 a 15 h', '')] };
  }

  function minuts(h) { var p = h.split(':'); return +p[0] * 60 + +p[1]; }
  function ordena(fets) { fets.sort(function (x, y) { return minuts(x.hora) - minuts(y.hora); }); }
  function treuIncompleta(cond, data) { S.incompletes = S.incompletes.filter(function (p) { return !(p.conductor === cond && p.data === data); }); }

  var ACCIONS = {
    fitxa: function (ctx, tipus, opcions) {
      opcions = opcions || {};
      if (tipus === 'Entrada' && opcions.ajusta && opcions.ajusta.length && !S.fets.length) {
        S.fetsAnt.push(f('Sortida', S.ajustables[0].sortida, 'Completat pel conductor'));
        S.ajustables = [];
      } else if (tipus === 'Entrada') S.ajustables = [];
      var hora = tipus === 'Sortida' && opcions.ajust8h && opcions.hora ? opcions.hora : araHora();
      S.fets.push({ id: nouId(), tipus: tipus, hora: hora, origen: opcions.ajust8h ? 'Completat pel conductor' : 'App', quan: Date.now() });
      return { ok: true };
    },
    desfesFitxatge: function () { S.fets.pop(); return { ok: true }; },
    corregeixFitxatge: function (ctx, cond, data, id, hora, comentari) {
      var llista = cond ? fitxDe(cond, data) : data === S.avui ? S.fets : S.fetsAnt;
      if (!hora) {   // l'oficina en blanc: s'anul·la (si és una pausa, tota la pausa)
        var x = llista.filter(function (y) { return y.id === id; })[0];
        var k = llista.indexOf(x), parella = null;
        if (x && x.tipus === 'Inici pausa' && llista[k + 1] && llista[k + 1].tipus === 'Fi pausa') parella = llista[k + 1];
        if (x && x.tipus === 'Fi pausa' && llista[k - 1] && llista[k - 1].tipus === 'Inici pausa') parella = llista[k - 1];
        [x, parella].forEach(function (y) { if (y) llista.splice(llista.indexOf(y), 1); });
        return { ok: true };
      }
      llista.forEach(function (y) {
        if (y.id === id) { y.hora = hora; y.modificat = true; y.comentari = comentari || ''; y.origen = cond ? 'Corregit per l\'oficina' : 'Corregit pel conductor'; y.quan = 0; }
      });
      ordena(llista);
      return { ok: true };
    },
    completaJornada: function (ctx, cond, data, hores) {
      var llista = fitxDe(cond, data);
      Object.keys(hores).forEach(function (t) { if (hores[t]) llista.push(f(t, hores[t], 'Completat per l\'oficina')); });
      ordena(llista); treuIncompleta(cond, data);
      return { ok: true };
    },
    marcaSenseJornada: function (ctx, cond, data) { fitxDe(cond, data).push(f('No treballa', '', 'Oficina')); treuIncompleta(cond, data); return { ok: true }; },
    marcaFalta: function (ctx, fa) {
      var falta = { id: nouId(), soci: fa.soci, nom: fa.nom, trajecte: fa.trajecte, tipus: fa.tipus, motiu: fa.motiu === 'Altres' ? 'Altres: ' + fa.altres : fa.motiu,
        finsAl: fa.tipus === 'Fins a una data' ? fa.finsAl : '', marcatPer: S.nom };
      var ruta = quinaRuta(ctx);
      ruta.forEach(function (p) {
        if (p.soci !== fa.soci) return;
        if (fa.dia) p.futures.push({ id: falta.id, soci: fa.soci, nom: fa.nom, dia: fa.dia, trajecte: fa.trajecte, tipus: 'Només aquest dia', motiu: falta.motiu, marcatPer: S.nom });
        else p.faltes.push(JSON.parse(JSON.stringify(falta)));
      });
      return { ok: true, whatsapp: missatge(fa, ruta) };
    },
    anullaFalta: function (ctx, id) {
      quinaRuta(ctx).forEach(function (p) {
        p.faltes = p.faltes.filter(function (x) { return x.id !== id; });
        if (p.futures) p.futures = p.futures.filter(function (x) { return x.id !== id; });
      });
      return { ok: true };
    },
    tornaAVenir: function (ctx, id, des) {
      if (des <= (S.rol === 'Oficina' ? triats(ctx).data : S.avui)) ACCIONS.anullaFalta(ctx, id);
      return { ok: true };
    },
  };

  // El mateix text que fa Google per al WhatsApp (sense motiu).
  function missatge(fa, ruta) {
    var p = ruta.filter(function (x) { return x.soci === fa.soci; })[0] || {};
    var dia = fa.dia || fa.data || S.avui;
    var pp = dia.split('-'), nomDia = DIES[new Date(+pp[0], +pp[1] - 1, +pp[2], 12).getDay()];
    var quan = dia === S.avui ? 'avui' : 'el ' + nomDia + ' ' + curta(dia);
    var desDe = dia === S.avui ? 'des d\'avui' : 'des del ' + nomDia + ' ' + curta(dia);
    var que = fa.trajecte === 'Anada' ? 'no farà l\'anada al centre ' + p.centre
      : fa.trajecte === 'Tornada' ? 'no farà la tornada des del centre ' + p.centre : 'no anirà al centre ' + p.centre;
    if (fa.tipus === 'Fins a nou avís') return fa.nom + ' ' + que + ' fins a nou avís (' + desDe + ').';
    if (fa.tipus === 'Fins a una data') return fa.nom + ' ' + que + ' ' + desDe + ' fins al ' + curta(fa.finsAl) + ' (inclòs).';
    return fa.nom + ' ' + quan + ' ' + que + '.';
  }

  // Respon com Google, amb una petita espera perquè es vegi igual que de veritat.
  function respon(valor) { return new Promise(function (r) { setTimeout(function () { r(valor); }, 250 + Math.random() * 350); }); }

  window.ELSA_PROTOTIP = {
    // ctx: el dia i el conductor triats a l'oficina (com els que l'app envia a Google).
    api: function (op, args, ctx) {
      if (op === 'estat') return respon({ ok: true, estat: estat(ctx) });
      if (!ACCIONS[op]) return respon({ ok: false, error: 'Al prototip no es fa' }).then(function (r) { throw new Error(r.error); });
      var res = ACCIONS[op].apply(null, [ctx].concat(args || []));
      return respon({ ok: true, resultat: { res: res, estat: estat(ctx) } });
    },
    reinicia: reinicia,
  };
})();
