// Reine Rechenlogik des Fransenrechners (ohne Oberfläche, damit sie testbar ist).
(function (root) {
  const EPS = 1e-9;

  // Löcher pro Seite: Die Ecken bekommen kein Loch. Die Löcher werden
  // gleichmäßig verteilt, so dass der echte Abstand höchstens dem gewünschten entspricht.
  function locheProSeite(seite, abstand) {
    if (!(seite > 0) || !(abstand > 0)) return 0;
    return Math.max(0, Math.ceil(seite / abstand - EPS) - 1);
  }

  function berechne({ umfang, fadenlaenge, seite, abstand, proLoch, farben }) {
    const n = locheProSeite(seite, abstand);
    const echterAbstand = n > 0 ? seite / (n + 1) : 0;
    const loecher = 4 * n;
    const positionen = [];
    for (let i = 1; i <= n; i++) positionen.push(Math.round(i * echterAbstand * 10) / 10);

    const proFarbe = farben.map((anzahl) => {
      const faeden = loecher * anzahl;
      const laenge = faeden * fadenlaenge; // in cm
      const wicklungen = umfang > 0 ? Math.ceil(laenge / umfang - EPS) : 0;
      return { anzahl, faeden, laenge, wicklungen };
    });

    return { locheProSeite: n, echterAbstand, loecher, positionen, proLoch, proFarbe };
  }

  // Standard-Aufteilung: möglichst gleichmäßig, Rest auf die ersten Farben.
  function gleichVerteilen(gesamt, anzahlFarben) {
    const basis = Math.floor(gesamt / anzahlFarben);
    let rest = gesamt - basis * anzahlFarben;
    return Array.from({ length: anzahlFarben }, () => basis + (rest-- > 0 ? 1 : 0));
  }

  const api = { locheProSeite, berechne, gleichVerteilen };
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  else root.Fransen = api;
})(this);
