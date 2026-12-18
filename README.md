# KMU-Welt

Statische Website für kmu-welt.de: Businessplan-Generator mit 36-Monats-Finanzplan, Fördermittel-Check, Ratgeber, Branchen- und Bundesland-Seiten.

## Build

Voraussetzung: Python 3.9+, keine weiteren Abhängigkeiten.

```bash
python3 build.py            # Produktions-Build nach public/
python3 build.py --preview  # Vorschau mit relativen Links nach preview/
```

Bei jedem Push auf `main` baut GitHub Actions die Seite neu und veröffentlicht sie über GitHub Pages (`.github/workflows/pages.yml`). `public/` kann auch direkt auf jedem statischen Hosting ausgeliefert werden (GitHub Pages, Netlify, Cloudflare Pages). Die Datei `CNAME` wird mit erzeugt.

## Struktur

| Ordner | Inhalt |
|---|---|
| `content/seiten/` | Ratgeberseiten (Markdown mit Front Matter) |
| `content/magazin/` | Magazinbeiträge, Dateiname `JJJJMMTT_slug.md` |
| `content/partials/` | HTML-Bausteine (Fördermittel-Check, Lead-Dialog) |
| `data/` | Förderprogramme, Bundesländer, Branchen (JSON) |
| `assets/` | CSS, JavaScript, Logo, Konfiguration |

## Konfiguration

`assets/config.js`:

```js
window.KMU_CONFIG = {
  jotformId: '…',     // Jotform-Formular (EU), nimmt Anfragen an und startet den Workflow
  leadEndpoint: '',   // optional: Webhook (z. B. n8n, Make), empfängt POST JSON
  pdfDownload: true,  // Basis-PDF nach dem Absenden direkt erzeugen
  brand: 'KMU-Welt',
  site: 'kmu-welt.de'
};
```

Das Formular sendet `typ`, `zeitpunkt`, `seite`, `herkunft` (UTM), `kontakt`, `einwilligung` sowie je nach Formular `foerdercheck` oder `businessplan` mit Kennzahlen.

## Messung und Einwilligung

`assets/consent.js` zeigt einen Einwilligungs-Banner, sobald in `assets/config.js` `gaId` (GA4) oder `adsId` (Google Ads) gesetzt ist. Google wird erst nach Zustimmung geladen (Consent Mode v2). Gemessene Ereignisse:

| Ereignis | Auslöser |
|---|---|
| `use_generator`, `use_foerdercheck`, `use_branchenvorlage` | erste Nutzung eines Werkzeugs |
| `begin_lead_form` | Anfrageformular geöffnet |
| `file_download` | Businessplan-PDF erzeugt |
| `generate_lead` | Anfrage übertragen (mit `lead_type`, `value`, Kapitalklasse, Bundesland) |

In GA4 `generate_lead` als Schlüsselereignis markieren; für Google Ads die Conversion-Labels in `adsLeadLabel` / `adsPdfLabel` eintragen.

Schriften (`assets/fonts/`) und jsPDF (`assets/vendor/`) werden lokal ausgeliefert, es gibt keine Verbindungen zu Drittanbietern außer beim Absenden einer Anfrage (Jotform, EU-Server).
