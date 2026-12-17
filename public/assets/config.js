/* Konfiguration für den Livebetrieb.
   jotformId: Jotform-Formular (EU-Server), das Anfragen annimmt und den Workflow auslöst
              (Benachrichtigung, Bestätigungs-E-Mail, Priorität bei Profi-Anfrage).
   leadEndpoint: optional zusätzlich ein Webhook (z. B. n8n, Make), der die Anfrage als JSON per POST erhält. */
window.KMU_CONFIG = {
  jotformId: '263503948360056',
  leadEndpoint: '',
  pdfDownload: true,
  brand: 'KMU-Welt',
  site: 'kmu-welt.de'
};
