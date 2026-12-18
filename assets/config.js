/* Konfiguration für den Livebetrieb.
   jotformId: Jotform-Formular (EU-Server), das Anfragen annimmt und den Workflow auslöst
              (Benachrichtigung, Bestätigungs-E-Mail, Priorität bei Profi-Anfrage).
   leadEndpoint: optional zusätzlich ein Webhook (z. B. n8n, Make), der die Anfrage als JSON per POST erhält. */
window.KMU_CONFIG = {
  jotformId: '263503948360056',
  leadEndpoint: '',
  // Messung, nur nach Einwilligung im Banner. Alles leer = kein Banner, keine Messung.
  // Ist gtmId gesetzt, bleiben gaId/adsId leer (sonst doppelte Messung).
  gtmId: 'GTM-WL266HL9', // Google Tag Manager; GA4 und Ads werden im Container eingerichtet
  gaId: '',          // Google Analytics 4, Mess-ID „G-XXXXXXX“
  adsId: '',         // Google Ads, „AW-XXXXXXXXX“
  adsLeadLabel: '',  // Conversion-Label für Anfragen (generate_lead)
  adsPdfLabel: '',   // optional: Conversion-Label für PDF-Download
  pdfDownload: true,
  brand: 'KMU-Welt',
  site: 'kmu-welt.de'
};
