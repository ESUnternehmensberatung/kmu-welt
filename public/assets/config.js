/* Konfiguration für den Livebetrieb.
   jotformId: Jotform-Formular (EU-Server), das Anfragen annimmt und den Workflow auslöst
              (Benachrichtigung, Bestätigungs-E-Mail, Priorität bei Profi-Anfrage).
   leadEndpoint: optional zusätzlich ein Webhook (z. B. n8n, Make), der die Anfrage als JSON per POST erhält. */
window.KMU_CONFIG = {
  jotformId: '263503948360056',
  leadEndpoint: '',
  // Messung, nur nach Einwilligung im Banner. Leer lassen = kein Banner, keine Messung.
  gaId: '',          // Google Analytics 4, Mess-ID „G-XXXXXXX“
  adsId: '',         // Google Ads, „AW-XXXXXXXXX“
  adsLeadLabel: '',  // Conversion-Label für Anfragen (generate_lead)
  adsPdfLabel: '',   // optional: Conversion-Label für PDF-Download
  pdfDownload: true,
  brand: 'KMU-Welt',
  site: 'kmu-welt.de'
};
