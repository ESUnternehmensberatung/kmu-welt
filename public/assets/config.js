/* Konfiguration für den Livebetrieb.
   leadEndpoint: URL eines Webhooks (z. B. CRM, n8n, Make), der die Anfrage als JSON per POST erhält.
   Ohne Endpoint funktioniert die Seite, Anfragen werden aber nicht übertragen. */
window.KMU_CONFIG = {
  leadEndpoint: '',
  pdfDownload: true,
  brand: 'KMU-Welt',
  site: 'kmu-welt.de'
};
