import '@fontsource-variable/source-sans-3';
import '@fontsource-variable/source-serif-4';
import './style.css';

// ---------- Cookies ----------
const TAG = 86400;
const pfad = location.pathname.replace(/[^/]*$/, '');
const secure = location.protocol === 'https:' ? '; Secure' : '';
const setCookie = (name, wert, tage) => {
  document.cookie = `${name}=${encodeURIComponent(wert)}; Max-Age=${tage * TAG}; Path=${pfad}; SameSite=Lax${secure}`;
};
const getCookie = (name) => {
  const treffer = document.cookie.split('; ').find((c) => c.startsWith(`${name}=`));
  return treffer ? decodeURIComponent(treffer.slice(name.length + 1)) : null;
};

const dialog = document.querySelector('#consent');
// Auf diesen Seiten nicht von selbst öffnen, damit man sie vor der Wahl lesen kann.
const rechtsseite = /\/(datenschutz|impressum)(\.html)?$/.test(location.pathname);
const zaehlen = () => setCookie('wl_stats', (Number(getCookie('wl_stats')) || 0) + 1, 30);

if (getCookie('wl_consent') === 'alle') zaehlen();
else if (!getCookie('wl_consent') && !rechtsseite) dialog.showModal();

document.querySelectorAll('[data-consent]').forEach((b) =>
  b.addEventListener('click', () => {
    setCookie('wl_consent', b.dataset.consent, 180);
    if (b.dataset.consent === 'alle') zaehlen();
    else setCookie('wl_stats', '', 0);
    dialog.close();
  }),
);
document.querySelectorAll('[data-consent-open]').forEach((b) => b.addEventListener('click', () => dialog.showModal()));
dialog.querySelector('a').addEventListener('click', () => dialog.close());

// ---------- Warenkorb ----------
const PAKETE = { start: ['Start', 29], betrieb: ['Betrieb', 49], werk: ['Werk', 79] };
const euro = (n) => n.toLocaleString('de-AT', { style: 'currency', currency: 'EUR' });

// Der Korb ist eine Liste: je Paket ein Eintrag { paket, nutzer, intervall }.
const begrenze = (wert) => Math.min(250, Math.max(1, Math.round(Number(wert)) || 1));

const leseKorb = () => {
  try {
    return [JSON.parse(getCookie('wl_cart'))]
      .flat()
      .filter((e) => e && Object.hasOwn(PAKETE, e.paket))
      .map((e) => ({ paket: e.paket, nutzer: begrenze(e.nutzer), intervall: e.intervall === 'jahr' ? 'jahr' : 'monat' }));
  } catch {
    return [];
  }
};
const schreibeKorb = (korb) => {
  if (korb.length) setCookie('wl_cart', JSON.stringify(korb), 7);
  else setCookie('wl_cart', '', 0);
  zeigeAnzahl();
};
function zeigeAnzahl() {
  const n = leseKorb().length;
  document.querySelector('[data-cart-count]').textContent = n ? ` (${n})` : '';
}
zeigeAnzahl();

document.querySelectorAll('form[data-paket]').forEach((form) =>
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const paket = form.dataset.paket;
    const nutzer = begrenze(form.elements.nutzer.value);
    form.elements.nutzer.value = nutzer;
    const eintrag = { paket, nutzer, intervall: form.elements.intervall.value };
    const korb = leseKorb();
    const i = korb.findIndex((x) => x.paket === paket);
    if (i < 0) korb.push(eintrag);
    else korb[i] = eintrag; // gleiches Paket erneut: Angaben ersetzen
    schreibeKorb(korb);
    form.querySelector('[role="status"]').textContent =
      `Paket ${PAKETE[paket][0]} für ${nutzer} Personen ${i < 0 ? 'wurde hinzugefügt' : 'wurde aktualisiert'}. Pakete im Warenkorb: ${korb.length}.`;
  }),
);

const korbBereich = document.querySelector('#korb');
if (korbBereich) {
  const leer = document.querySelector('#korb-leer');
  const liste = document.querySelector('#korb-liste');
  const summen = document.querySelector('#korb-summen');
  const netto = (e) => PAKETE[e.paket][1] * e.nutzer * (e.intervall === 'jahr' ? 10 : 1);
  const takt = (intervall) => (intervall === 'jahr' ? 'pro Jahr' : 'pro Monat');

  // Monatlich und jährlich bezahlte Pakete werden getrennt summiert.
  const zeichneSummen = () => {
    const korb = leseKorb();
    korb.forEach((e) => {
      const zeile = liste.querySelector(`[data-zeile="${e.paket}"]`);
      if (zeile) zeile.textContent = `${euro(netto(e))} netto ${takt(e.intervall)}`;
    });
    summen.innerHTML = ['monat', 'jahr']
      .map((intervall) => {
        const teil = korb.filter((e) => e.intervall === intervall);
        if (!teil.length) return '';
        const s = teil.reduce((summe, e) => summe + netto(e), 0);
        return `<h3>Summe ${takt(intervall)}</h3><dl><dt>Netto</dt><dd>${euro(s)}</dd>
          <dt>20 % Umsatzsteuer</dt><dd>${euro(s * 0.2)}</dd><dt>Gesamtbetrag</dt><dd>${euro(s * 1.2)}</dd></dl>`;
      })
      .join('');
  };

  // Alle Werte stammen aus der geprüften Liste oben, daher ist innerHTML hier unbedenklich.
  const zeichne = () => {
    const korb = leseKorb();
    korbBereich.hidden = !korb.length;
    leer.hidden = !!korb.length;
    liste.innerHTML = korb
      .map(({ paket, nutzer, intervall }) => {
        const [name, preis] = PAKETE[paket];
        return `<li class="karte" data-eintrag="${paket}">
          <h3>Paket ${name}</h3>
          <p>${euro(preis)} je Person und Monat</p>
          <label for="k-nutzer-${paket}">Anzahl Personen (Paket ${name})</label>
          <input id="k-nutzer-${paket}" name="nutzer" type="number" min="1" max="250" inputmode="numeric" value="${nutzer}">
          <label for="k-intervall-${paket}">Zahlung (Paket ${name})</label>
          <select id="k-intervall-${paket}" name="intervall">
            <option value="monat">monatlich</option>
            <option value="jahr"${intervall === 'jahr' ? ' selected' : ''}>jährlich (10 Monate zahlen, 12 nutzen)</option>
          </select>
          <p><strong data-zeile="${paket}"></strong></p>
          <p><button type="button" class="knopf zweit">Paket ${name} entfernen</button></p>
        </li>`;
      })
      .join('');
    zeichneSummen();
  };

  liste.addEventListener('change', (ev) => {
    const feld = ev.target;
    const paket = feld.closest('[data-eintrag]').dataset.eintrag;
    if (feld.name === 'nutzer') feld.value = begrenze(feld.value);
    schreibeKorb(leseKorb().map((e) => (e.paket === paket ? { ...e, [feld.name]: feld.value } : e)));
    zeichneSummen();
  });
  liste.addEventListener('click', (ev) => {
    if (!ev.target.closest('button')) return;
    const paket = ev.target.closest('[data-eintrag]').dataset.eintrag;
    schreibeKorb(leseKorb().filter((e) => e.paket !== paket));
    zeichne();
    (leseKorb().length ? document.querySelector('#korb-titel') : leer).focus();
  });
  zeichne();
  // Beim Zurück- und Vorwärtsblättern zeigt der Browser sonst den alten Stand.
  window.addEventListener('pageshow', (ev) => ev.persisted && zeichne());
}
window.addEventListener('pageshow', (ev) => ev.persisted && zeigeAnzahl());

// ---------- Formulare prüfen (es wird nichts gesendet) ----------
document.querySelectorAll('form[data-meldung]').forEach((form) => {
  const felder = [...form.querySelectorAll('[required]')];
  const uebersicht = form.querySelector('.fehlerliste');
  const status = form.querySelector('[role="status"]');
  const pruefe = (feld) => {
    const fehler = document.querySelector(`#${feld.id}-fehler`);
    let text = '';
    if (!feld.checkValidity() || (feld.type !== 'checkbox' && !feld.value.trim())) {
      text = feld.validity.typeMismatch
        ? 'Bitte geben Sie eine E-Mail-Adresse wie name@firma.at ein.'
        : fehler.dataset.text;
    }
    fehler.textContent = text;
    feld.setAttribute('aria-invalid', String(!!text));
    return text;
  };
  felder.forEach((f) => f.addEventListener('input', () => f.getAttribute('aria-invalid') === 'true' && pruefe(f)));
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    status.textContent = '';
    const fehler = felder.map((f) => [f, pruefe(f)]).filter(([, t]) => t);
    uebersicht.hidden = !fehler.length;
    uebersicht.querySelector('ul').replaceChildren(
      ...fehler.map(([f, t]) => {
        const li = document.createElement('li');
        const a = document.createElement('a');
        a.href = `#${f.id}`;
        a.textContent = t;
        li.append(a);
        return li;
      }),
    );
    if (fehler.length) return uebersicht.focus();
    status.textContent = form.dataset.meldung;
    form.reset();
    felder.forEach((f) => f.removeAttribute('aria-invalid'));
    if (form.id === 'bestellung') {
      schreibeKorb([]);
      status.focus(); // Warenkorb bleibt bis zum nächsten Laden sichtbar, damit die Meldung lesbar ist
    }
  });
});
