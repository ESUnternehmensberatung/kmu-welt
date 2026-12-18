/* Einwilligung und Messung (Google Tag Manager oder direkt Google Analytics 4 / Google Ads)
   - Mit gtmId wird nur der Tag Manager geladen; GA4 und Ads werden dann dort konfiguriert.
     Ereignisse gehen als dataLayer-Events ({event:'generate_lead', ...}) an den Container.
   - Ohne Einwilligung wird nichts von Google geladen (Consent Mode v2, Basis-Implementierung).
   - Auswahl liegt im lokalen Speicher (kw_consent) und kann über „Cookie-Einstellungen“ geändert werden.
   - window.kwTrack(name, params) sendet Ereignisse nur, wenn Statistik erlaubt ist. */
(function(){
  const C = Object.assign({gtmId:'', gaId:'', adsId:'', adsLeadLabel:'', adsPdfLabel:''}, window.KMU_CONFIG||{});
  const KEY='kw_consent', VER=1;
  const active = !!(C.gtmId || C.gaId || C.adsId);
  let state=null; try{state=JSON.parse(localStorage.getItem(KEY))}catch(e){}
  if(state&&state.v!==VER)state=null;
  window.dataLayer=window.dataLayer||[];
  function gtag(){dataLayer.push(arguments)}
  window.gtag=window.gtag||gtag;
  let loaded=false;
  function apply(s){
    const g=v=>v?'granted':'denied';
    gtag('consent','default',{ad_storage:'denied',ad_user_data:'denied',ad_personalization:'denied',analytics_storage:'denied',wait_for_update:500});
    gtag('consent','update',{analytics_storage:g(s.stat),ad_storage:g(s.mkt),ad_user_data:g(s.mkt),ad_personalization:g(s.mkt)});
    dataLayer.push({event:'kw_consent_update',consent_statistik:!!s.stat,consent_marketing:!!s.mkt});
    if(!loaded&&(s.stat||s.mkt)&&C.gtmId){
      loaded=true;
      dataLayer.push({'gtm.start':Date.now(),event:'gtm.js'});
      const sc=document.createElement('script');sc.async=true;sc.src='https://www.googletagmanager.com/gtm.js?id='+encodeURIComponent(C.gtmId);document.head.appendChild(sc);
    }
    if(!loaded&&(s.stat||s.mkt)&&active){
      loaded=true;
      const id=C.gaId||C.adsId;const sc=document.createElement('script');sc.async=true;sc.src='https://www.googletagmanager.com/gtag/js?id='+encodeURIComponent(id);document.head.appendChild(sc);
      gtag('js',new Date());
      if(C.gaId&&s.stat)gtag('config',C.gaId,{anonymize_ip:true});
      if(C.adsId&&s.mkt)gtag('config',C.adsId);
    }
  }
  window.kwTrack=function(name,params){
    if(!active||!state)return;
    if(C.gtmId){if(state.stat||state.mkt)dataLayer.push(Object.assign({event:name,value:undefined,lead_type:undefined,kapitalbedarf_klasse:undefined,bundesland:undefined,profi_gewuenscht:undefined,currency:undefined},params||{}));return}
    if(state.stat&&C.gaId)gtag('event',name,params||{});
    if(state.mkt&&C.adsId){
      const lbl=name==='generate_lead'?C.adsLeadLabel:name==='file_download'?C.adsPdfLabel:'';
      if(lbl)gtag('event','conversion',{send_to:C.adsId+'/'+lbl,value:(params&&params.value)||1,currency:'EUR'});
    }
  };
  function save(stat,mkt){state={v:VER,stat:!!stat,mkt:!!mkt,ts:new Date().toISOString()};try{localStorage.setItem(KEY,JSON.stringify(state))}catch(e){}apply(state);close()}
  let box;
  function close(){if(box){box.remove();box=null}}
  function open(details){
    if(!active)return;
    close();
    box=document.createElement('div');box.className='cbox';box.setAttribute('role','dialog');box.setAttribute('aria-modal','false');box.setAttribute('aria-labelledby','cb_t');
    const dl=document.querySelector('footer a[href*="datenschutz"]');const ds=dl?dl.getAttribute('href'):'/datenschutz/';
    box.innerHTML=`<div class="cin"><h2 id="cb_t">Darf KMU-Welt messen, was hilft?</h2>
<p>Wir möchten verstehen, welche Ratgeber und Werkzeuge Gründern wirklich weiterhelfen, und unsere Anzeigen sinnvoll aussteuern. Dafür nutzen wir Google Analytics und Google Ads – nur wenn du zustimmst. Deine Eingaben im Businessplan-Generator bleiben in jedem Fall in deinem Browser. <a href="${ds}">Datenschutzerklärung</a></p>
<div class="copts"${details?'':' hidden'}>
<label class="cb"><input type="checkbox" checked disabled><span><b>Notwendig</b> – speichert deine Eingaben und diese Auswahl im Browser.</span></label>
<label class="cb"><input type="checkbox" id="cb_stat"${state&&state.stat?' checked':''}><span><b>Statistik</b> – Google Analytics: pseudonyme Auswertung ohne Namen, welche Seiten und Werkzeuge genutzt werden.</span></label>
<label class="cb"><input type="checkbox" id="cb_mkt"${state&&state.mkt?' checked':''}><span><b>Marketing</b> – Google Ads: misst, ob eine Anzeige zu einer Anfrage geführt hat.</span></label></div>
<div class="cbtn"><button class="btn" type="button" data-c="all">Alle akzeptieren</button><button class="btn" type="button" data-c="none">Nur notwendige</button>${details?'<button class="btn g" type="button" data-c="sel">Auswahl speichern</button>':'<button class="linkbtn" type="button" data-c="more">Einstellungen</button>'}</div></div>`;
    document.body.appendChild(box);
    box.addEventListener('click',e=>{const b=e.target.closest('[data-c]');if(!b)return;const c=b.dataset.c;
      if(c==='all')save(1,1);else if(c==='none')save(0,0);else if(c==='sel')save(box.querySelector('#cb_stat').checked,box.querySelector('#cb_mkt').checked);else if(c==='more')open(true)});
    const f=box.querySelector('button');if(f&&details)f.focus();
  }
  window.kwConsent=function(){open(true)};
  document.addEventListener('click',e=>{const a=e.target.closest('[data-consent]');if(a){e.preventDefault();open(true)}});
  if(state)apply(state);
  else if(active){if(document.readyState==='loading')document.addEventListener('DOMContentLoaded',()=>open(false));else open(false)}
})();
