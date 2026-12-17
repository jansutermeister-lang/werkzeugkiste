(function () {
  'use strict';

  // ---------- Navigation zwischen Startseite und Werkzeugen ----------
  const views = { '': 'view-home', fransen: 'view-fransen' };
  function route() {
    const key = location.hash.replace('#', '');
    const id = views[key] || views[''];
    document.querySelectorAll('.view').forEach((v) => (v.hidden = v.id !== id));
    window.scrollTo(0, 0);
  }
  window.addEventListener('hashchange', route);
  route();

  // ---------- Fransenrechner ----------
  // Farbtabelle: je Farbton hell, mittel, dunkel
  const FARBTABELLE = [
    ['Rot', [['Hellrot', '#f08a8a'], ['Rot', '#d1343a'], ['Dunkelrot', '#8e1f26']]],
    ['Orange', [['Apricot', '#f6b98a'], ['Orange', '#ee7a22'], ['Rostrot', '#b3501a']]],
    ['Gelb', [['Hellgelb', '#fbe58a'], ['Gelb', '#f2c81f'], ['Senf', '#b8921a']]],
    ['Grün', [['Hellgrün', '#a6dc9a'], ['Grün', '#2e9b5b'], ['Dunkelgrün', '#1d5e37']]],
    ['Türkis', [['Mint', '#9fe0d6'], ['Türkis', '#1aa6a0'], ['Petrol', '#126466']]],
    ['Blau', [['Hellblau', '#9cc3f2'], ['Blau', '#2f5fd0'], ['Dunkelblau', '#1d2f78']]],
    ['Lila', [['Flieder', '#c9a8e6'], ['Lila', '#7d3fb8'], ['Aubergine', '#4b1f6e']]],
    ['Pink', [['Rosa', '#f5b3cf'], ['Pink', '#e0458b'], ['Beere', '#8f1f55']]],
    ['Braun', [['Beige', '#e6d2b0'], ['Hellbraun', '#a9713d'], ['Braun', '#5e3a1e']]],
    ['Grau', [['Weiß', '#ffffff'], ['Grau', '#9a9a9a'], ['Schwarz', '#222222']]],
    ['Glanz', [['Creme', '#f7f0dc'], ['Gold', '#d4a72c'], ['Silber', '#b8bcc4']]],
  ];
  const farbe = (name, hex) => ({ name, hex });

  const STORE = 'oma-fransen-v1';
  const defaults = {
    umfang: 40, fadenlaenge: 40, seite: 50, abstand: 1.5,
    proLoch: 10, anzahlFarben: 2, teil: [5, 5], farben: [farbe('Rot', '#d1343a'), farbe('Blau', '#2f5fd0'), farbe('Gelb', '#f2c81f')],
  };
  let s;
  try { s = Object.assign({}, defaults, JSON.parse(localStorage.getItem(STORE) || '{}')); }
  catch (e) { s = Object.assign({}, defaults); }
  if (!Array.isArray(s.farben) || s.farben.length < 3) s.farben = defaults.farben;
  delete s.farbIdx;
  const save = () => { try { localStorage.setItem(STORE, JSON.stringify(s)); } catch (e) {} };

  const $ = (id) => document.getElementById(id);
  const fmt = (x, d = 1) => x.toLocaleString('de-DE', { maximumFractionDigits: d });
  const parse = (v) => {
    const n = parseFloat(String(v).replace(',', '.').trim());
    return isFinite(n) ? n : NaN;
  };

  // Anteile je Farbe: die letzte Farbe bekommt immer den Rest.
  function anteile() {
    const N = s.proLoch, k = s.anzahlFarben;
    if (k === 1) return [N];
    if (k === 2) return [s.teil[0], N - s.teil[0]];
    return [s.teil[0], s.teil[1], N - s.teil[0] - s.teil[1]];
  }
  function begrenzen() {
    s.teil[0] = Math.min(Math.max(0, s.teil[0] | 0), s.proLoch);
    s.teil[1] = Math.min(Math.max(0, s.teil[1] | 0), s.proLoch - s.teil[0]);
  }
  function neuVerteilen() {
    const g = Fransen.gleichVerteilen(s.proLoch, s.anzahlFarben);
    s.teil = [g[0] || 0, g[1] || 0];
  }

  // Zahlenfelder
  ['umfang', 'fadenlaenge', 'seite'].forEach((key) => {
    const el = $(key);
    el.value = fmt(s[key], 2);
    el.addEventListener('input', () => {
      s[key] = parse(el.value);
      el.classList.toggle('bad', !(s[key] > 0));
      save(); rechne();
    });
    el.addEventListener('focus', () => el.select());
  });

  // Auswahlknöpfe
  function seg(id, key, onChange) {
    const box = $(id);
    const paint = () => box.querySelectorAll('button').forEach((b) => {
      const on = parseFloat(b.dataset.v) === s[key];
      b.classList.toggle('on', on);
      b.setAttribute('aria-checked', on);
      b.setAttribute('role', 'radio');
    });
    box.addEventListener('click', (e) => {
      const b = e.target.closest('button');
      if (!b) return;
      s[key] = parseFloat(b.dataset.v);
      if (onChange) onChange();
      paint(); save(); rechne();
    });
    paint();
  }
  seg('abstand', 'abstand');
  seg('farbenAnzahl', 'anzahlFarben', () => { neuVerteilen(); zeichneFarben(); });

  // Fäden pro Loch
  const proLochBox = document.querySelector('[data-target="proLoch"]');
  proLochBox.addEventListener('click', (e) => {
    const b = e.target.closest('button');
    if (!b) return;
    const alt = s.proLoch;
    s.proLoch = Math.max(1, Math.min(99, s.proLoch + (b.classList.contains('plus') ? 1 : -1)));
    if (s.proLoch !== alt) {
      // Verhältnis möglichst beibehalten
      const f = s.proLoch / alt;
      s.teil = [Math.round(s.teil[0] * f), Math.round(s.teil[1] * f)];
      begrenzen();
      if (anteile().some((x) => x < 0)) neuVerteilen();
    }
    save(); zeichneFarben(); rechne();
  });

  // Farbzeilen
  function zeichneFarben() {
    const box = $('verteilung');
    box.innerHTML = '';
    const a = anteile();
    for (let i = 0; i < s.anzahlFarben; i++) {
      const row = $('tpl-farbe').content.firstElementChild.cloneNode(true);
      const f = s.farben[i];
      const sw = row.querySelector('.swatch');
      sw.style.background = f.hex;
      sw.addEventListener('click', () => farbTabelle(i));
      const nameEl = row.querySelector('.farbe-name');
      nameEl.textContent = f.name;
      nameEl.addEventListener('click', () => farbTabelle(i));
      const st = row.querySelector('.stepper');
      row.querySelector('output').textContent = a[i];
      const letzte = i === s.anzahlFarben - 1;
      if (letzte) {
        // die letzte Farbe füllt automatisch auf
        st.classList.add('auto');
        st.querySelectorAll('button').forEach((b) => b.remove());
        if (s.anzahlFarben > 1) {
          const tag = document.createElement('small');
          tag.className = 'auto-tag';
          tag.textContent = 'Rest';
          st.prepend(tag);
        }
      } else {
        st.addEventListener('click', (e) => {
          const b = e.target.closest('button');
          if (!b) return;
          const d = b.classList.contains('plus') ? 1 : -1;
          const frei = anteile()[s.anzahlFarben - 1];
          if (d > 0 && frei <= 0) return; // nichts mehr übrig
          if (d < 0 && s.teil[i] <= 0) return;
          s.teil[i] += d;
          save(); zeichneFarben(); rechne();
        });
      }
      box.appendChild(row);
    }
    if (s.anzahlFarben > 1) {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'Auf die Farbe tippen, um sie aus der Farbtabelle zu wählen. Mit + und − verschiebst du das Verhältnis, die letzte Farbe nimmt den Rest.';
      box.appendChild(p);
    } else {
      const p = document.createElement('p');
      p.className = 'hint';
      p.textContent = 'Auf die Farbe tippen, um sie aus der Farbtabelle zu wählen.';
      box.appendChild(p);
    }
  }

  // Farbtabelle als Blatt von unten
  function farbTabelle(i) {
    const sheet = $('farbblatt');
    $('farbblatt-titel').textContent = `Farbe ${i + 1} wählen`;
    const grid = $('farbgitter');
    grid.innerHTML = '';
    FARBTABELLE.forEach(([ton, stufen]) => {
      const zeile = document.createElement('div');
      zeile.className = 'farbzeile';
      const label = document.createElement('span');
      label.className = 'farbton';
      label.textContent = ton;
      zeile.appendChild(label);
      stufen.forEach(([name, hex]) => {
        const b = document.createElement('button');
        b.type = 'button';
        b.className = 'farbfeld' + (s.farben[i].hex === hex ? ' on' : '');
        b.innerHTML = `<i style="background:${hex}"></i><small>${name}</small>`;
        b.addEventListener('click', () => {
          s.farben[i] = farbe(name, hex);
          save(); schliessen(); zeichneFarben(); rechne();
        });
        zeile.appendChild(b);
      });
      grid.appendChild(zeile);
    });
    sheet.hidden = false;
    requestAnimationFrame(() => sheet.classList.add('offen'));
  }
  function schliessen() {
    const sheet = $('farbblatt');
    sheet.classList.remove('offen');
    setTimeout(() => (sheet.hidden = true), 220);
  }
  $('farbblatt').addEventListener('click', (e) => {
    if (e.target.id === 'farbblatt' || e.target.closest('.blatt-zu')) schliessen();
  });

  function rechne() {
    $('proLochOut').textContent = s.proLoch;
    const erg = $('ergebnis'), pos = $('positionen');
    const ok = s.umfang > 0 && s.fadenlaenge > 0 && s.seite > 0;
    if (!ok) {
      erg.innerHTML = '<p class="warn">Bitte Umfang, Fadenlänge und Seitenlänge eingeben.</p>';
      pos.innerHTML = '';
      return;
    }
    const a = anteile();
    const r = Fransen.berechne({
      umfang: s.umfang, fadenlaenge: s.fadenlaenge, seite: s.seite,
      abstand: s.abstand, proLoch: s.proLoch, farben: a,
    });
    if (r.loecher === 0) {
      erg.innerHTML = '<p class="warn">Die Seite ist zu kurz für diesen Lochabstand.</p>';
      pos.innerHTML = '';
      return;
    }

    let tipp = '';
    const q = s.umfang / s.fadenlaenge;
    if (Math.abs(q - 1) < 1e-6) tipp = 'Einmal durchschneiden: 1 Wicklung ergibt 1 Faden.';
    else if (Math.abs(q - 2) < 1e-6) tipp = 'Auf beiden Seiten schneiden: 1 Wicklung ergibt 2 Fäden.';

    let html = '<h3>Das brauchst du</h3>';
    r.proFarbe.forEach((f, i) => {
      if (f.anzahl <= 0) return;
      const farbe = s.farben[i];
      html += `
        <div class="res">
          <div class="res-head"><i style="background:${farbe.hex}"></i><b>${farbe.name}</b>
            <span>${f.anzahl} pro Loch · ${fmt(f.faeden, 0)} Fäden</span></div>
          <div class="res-nums">
            <div><small>Faden gesamt</small><strong>${fmt(f.laenge / 100, 2)} m</strong><em>${fmt(f.laenge, 1)} cm</em></div>
            <div class="wick"><small>Wicklungen</small><strong>${fmt(f.wicklungen, 0)}</strong><em>bei ${fmt(s.umfang, 1)} cm Umfang</em></div>
          </div>
        </div>`;
    });
    html += `
      <div class="facts">
        <div><strong>${r.locheProSeite}</strong><small>Löcher pro Seite</small></div>
        <div><strong>${r.loecher}</strong><small>Löcher gesamt</small></div>
        <div><strong>${fmt(r.echterAbstand, 2)} cm</strong><small>echter Abstand</small></div>
      </div>`;
    if (tipp) html += `<p class="hint center">${tipp}</p>`;
    erg.innerHTML = html;

    pos.innerHTML =
      '<span class="pos corner">Ecke 0</span>' +
      r.positionen.map((p, i) => `<span class="pos"><small>${i + 1}.</small>${fmt(p, 1)}</span>`).join('') +
      `<span class="pos corner">Ecke ${fmt(s.seite, 1)}</span>`;
  }

  begrenzen();
  if (anteile().some((x) => x < 0)) neuVerteilen();
  zeichneFarben();
  rechne();

  // Offline-Fähigkeit
  if ('serviceWorker' in navigator) {
    window.addEventListener('load', () => navigator.serviceWorker.register('sw.js').catch(() => {}));
  }
})();
