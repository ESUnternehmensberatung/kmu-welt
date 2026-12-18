/* KMU-Welt – Werkzeuge: Fördermittel-Check, Businessplan-Generator, Lead-Dialog, PDF */
{
const ASSET=((document.currentScript&&document.currentScript.src)||'').replace(/app\.js.*$/,'');
const CFG = Object.assign({jotformId:'',leadEndpoint:'',pdfDownload:true,brand:'KMU-Welt',site:'kmu-welt.de',home:'/'}, window.KMU_CONFIG||{});
const P = window.KMU_PROGRAMME||[], LAND = window.KMU_LAENDER||[];
const $=s=>document.querySelector(s), $$=s=>[...document.querySelectorAll(s)];
const esc=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const eur=n=>Math.round(n).toLocaleString('de-DE')+' €';
const toast=t=>{const e=$('#toast');if(!e)return;e.textContent=t;e.classList.add('on');setTimeout(()=>e.classList.remove('on'),2200)};
const copy=async t=>{try{await navigator.clipboard.writeText(t);toast('In die Zwischenablage kopiert')}catch(e){toast('Kopieren nicht möglich')}};
const store={get(k){try{return JSON.parse(localStorage.getItem(k))}catch(e){return null}},set(k,v){try{localStorage.setItem(k,JSON.stringify(v))}catch(e){}}};

/* Menü mobil */
const tog=$('#mtog');
if(tog)tog.addEventListener('click',()=>{const h=$('header.top');h.classList.toggle('open');tog.setAttribute('aria-expanded',h.classList.contains('open'))});

/* UTM / Herkunft merken */
const qs=new URLSearchParams(location.search);const utm={};
['utm_source','utm_medium','utm_campaign','utm_term','utm_content','gclid'].forEach(k=>{if(qs.get(k))utm[k]=qs.get(k)});
if(Object.keys(utm).length)store.set('kw_utm',utm);

/* ---------- Fördermittel-Check ---------- */
const sel={st:null,vh:null,kb:null};
const fit=(p,k)=>!p[k]||!p[k].length||!sel[k]||p[k].includes(sel[k]);
const match=()=>P.filter(p=>fit(p,'st')&&fit(p,'vh')&&fit(p,'kb'));
const landInfo=()=>{const b=$('#bl');return b?LAND.find(l=>l.id===b.value)||null:null};
function renderF(){
  if(!$('#res'))return;
  const m=match(),li=landInfo();
  $('#cnt').textContent=m.length;
  $('#res').innerHTML=m.map(p=>{
    let t=p.t,u=p.u;if(p.land&&li){t=li.inst;u=li.url}
    const more=p.p?` <a href="${esc(link(p.p))}">Ratgeber</a>`:'';
    const src=u?` · <a href="${esc(u)}" rel="noopener">Träger</a>`:(p.land?' <span class="small">Bundesland wählen, um das Institut zu sehen.</span>':'');
    return `<div class="prog"><div class="t"><b>${esc(p.n)}</b><span class="tag${p.a==='Zuschuss'?' z':''}">${esc(p.a)}</span></div><p>${esc(t)}: ${esc(p.d)}${more}${src}</p></div>`
  }).join('');
  store.set('kw_f',{...sel,bl:$('#bl')?$('#bl').value:''});
}
function link(p){return (window.KMU_LINK||(x=>x))(p)}
if($('#res')){
  $('#bl').innerHTML='<option value="">Bundesland wählen</option>'+LAND.map(l=>`<option value="${l.id}">${esc(l.n)}</option>`).join('');
  $$('[data-k]').forEach(g=>g.addEventListener('click',e=>{
    const b=e.target.closest('.chip');if(!b)return;
    const k=g.dataset.k;sel[k]=sel[k]===b.dataset.v?null:b.dataset.v;
    g.querySelectorAll('.chip').forEach(c=>c.setAttribute('aria-pressed',c.dataset.v===sel[k]));
    renderF();renderP();
  }));
  $('#bl').addEventListener('change',()=>{renderF();renderP()});
  const fs=store.get('kw_f')||{st:'alg1',vh:'gr',kb:'m',bl:''};
  ['st','vh','kb'].forEach(k=>{sel[k]=fs[k]||null;$$(`[data-k=${k}] .chip`).forEach(c=>c.setAttribute('aria-pressed',c.dataset.v===sel[k]))});
  $('#bl').value=fs.bl||'';
}

/* ---------- Businessplan-Generator ---------- */
const IDS=['name','idee','zg','rf','ort','inv','ek','fix','pe','pr','vk','m1','wa','cap'];
const hasGen=!!$('#f');
const v=i=>$('#i_'+i).value, num=i=>Math.max(0,parseFloat(v(i))||0);
let DEF={};
if(hasGen){
  IDS.forEach(i=>DEF[i]=$('#i_'+i).value);
  const sv=store.get('kw_p');if(sv)IDS.forEach(i=>{if(sv[i]!=null)$('#i_'+i).value=sv[i]});
}
function calc(){
  const pr=num('pr'),vk=Math.min(num('vk'),95)/100,fix=num('fix'),pe=num('pe'),cap=num('cap')||Infinity;
  let u=num('m1'),cum=0,min=0,be=null;const mo=[];
  for(let m=1;m<=36;m++){
    if(m>1)u=Math.min(cap,u*(1+num('wa')/100*(m<=12?1:.5)));
    const rev=u*pr,res=rev*(1-vk)-fix-pe;
    cum+=res;min=Math.min(min,cum);if(be===null&&res>=0)be=m;
    mo.push({m,u,rev,res,cum});
  }
  const yr=[0,1,2].map(y=>mo.slice(y*12,y*12+12).reduce((a,b)=>({rev:a.rev+b.rev,res:a.res+b.res}),{rev:0,res:0}));
  const reserve=(fix+pe)*3, liq=Math.max(-min,0);
  const need=num('inv')+liq+reserve;
  return {mo,yr,be,need,gap:Math.max(need-num('ek'),0),reserve,liq};
}
function kbClass(gap){return gap<=25000?'s':gap<=200000?'m':'l'}
function fpList(c){const kb=kbClass(c.gap);return P.filter(p=>fit(p,'st')&&fit(p,'vh')&&(!p.kb||p.kb.includes(kb)))}
function planText(c){
  const fp=fpList(c).map(p=>'  - '+p.n+' ('+p.a+')').join('\n');
  return `BUSINESSPLAN – ${v('name')}
Entwurf vom ${new Date().toLocaleDateString('de-DE')}

1. Zusammenfassung
${v('name')} (${v('rf')}, ${v('ort')}): ${v('idee')}
Kapitalbedarf ${eur(c.need)}, davon Eigenkapital ${eur(num('ek'))}, Finanzierungslücke ${eur(c.gap)}. Break-even ${c.be?'im Monat '+c.be:'noch nicht innerhalb von 36 Monaten – Annahmen prüfen'}.

2. Gründerperson
Qualifikation, Branchenerfahrung, kaufmännische Kenntnisse, Lebenslauf als Anlage.

3. Geschäftsidee und Kundennutzen
${v('idee')}
Welches Problem löst das Angebot, was unterscheidet es vom Wettbewerb?

4. Zielgruppe und Markt
${v('zg')}
Marktvolumen am Standort ${v('ort')}, Kaufkraft, Trends, Quellen angeben.

5. Wettbewerb
Drei bis fünf direkte Wettbewerber mit Preis, Leistung, Stärken und Schwächen.

6. Marketing und Vertrieb
Ø Umsatz je Verkauf ${num('pr').toLocaleString('de-DE',{style:'currency',currency:'EUR'})}, Kanäle, Kundengewinnungskosten, Startaktionen.

7. Organisation und Recht
Rechtsform ${v('rf')}, Genehmigungen, Versicherungen, Personalplanung, Partner.

8. Chancen und Risiken (SWOT)
Stärken, Schwächen, Chancen, Risiken und die Maßnahme gegen jedes Hauptrisiko.

9. Finanzplan (36 Monate)
Investitionen: ${eur(num('inv'))}
Anlaufverluste bis Kostendeckung: ${eur(c.liq)}
Liquiditätsreserve (3 Monate Fixkosten + Privatentnahme): ${eur(c.reserve)}
Kapitalbedarf gesamt: ${eur(c.need)}
${c.yr.map((y,i)=>`Jahr ${i+1}: Umsatz ${eur(y.rev)}, Ergebnis nach Privatentnahme ${eur(y.res)}`).join('\n')}
Annahmen: ${num('m1')} Verkäufe im ersten Monat, ${num('wa')} % Wachstum pro Monat im Jahr 1, Wareneinsatz ${num('vk')} %, Fixkosten ${eur(num('fix'))}/Monat, Privatentnahme ${eur(num('pe'))}/Monat.

10. Finanzierung und Förderung
Eigenkapital ${eur(num('ek'))}, Fremd- und Fördermittel ${eur(c.gap)}.
Passende Programme laut Fördermittel-Check:
${fp||'  - Im Fördermittel-Check Situation und Vorhaben wählen.'}

Anlagen: Lebenslauf, Angebote zu Investitionen, Mietvertragsentwurf, Rentabilitäts- und Liquiditätsplan.`;
}
function renderP(){
  if(!hasGen)return;
  const c=calc();
  $('#k1').textContent=eur(c.need);$('#k2').textContent=eur(c.gap);
  $('#k3').textContent=c.be?'Monat '+c.be:'nicht in 36 M.';
  $('#k4').textContent=eur(c.yr[2].res);
  const mx=Math.max(...c.yr.map(y=>y.rev),1);
  $('#bars').innerHTML=c.yr.map((y,i)=>`<div class="brow"><span>Jahr ${i+1}</span><div class="tr"><div class="u" style="width:${y.rev/mx*100}%"></div><div class="g" style="width:${Math.max(y.res,0)/mx*100}%"></div><span class="v">${eur(y.rev)} · ${eur(y.res)}</span></div></div>`).join('');
  $('#plan').textContent=planText(c);
  const o={};IDS.forEach(i=>o[i]=v(i));store.set('kw_p',o);
}
if(hasGen){
  $('#f').addEventListener('input',renderP);
  $('#f').addEventListener('submit',e=>e.preventDefault());
  $('#rst').addEventListener('click',()=>{IDS.forEach(i=>$('#i_'+i).value=DEF[i]);renderP();toast('Beispiel geladen')});
  const cp=$('#cpP');if(cp)cp.addEventListener('click',()=>copy($('#plan').textContent));
}
const cpF=$('#cpF');
if(cpF)cpF.addEventListener('click',()=>copy('Fördermittel-Check (Orientierung, Stand Dezember 2026)\n\n'+match().map(p=>'- '+p.n+' ('+p.a+', '+(p.land&&landInfo()?landInfo().inst:p.t)+')').join('\n')));

/* Branchen-Vorlage in den Generator übernehmen */
$$('[data-preset]').forEach(b=>b.addEventListener('click',()=>{
  try{const d=JSON.parse(b.dataset.preset);const cur=store.get('kw_p')||{};store.set('kw_p',Object.assign(cur,d))}catch(e){}
  location.href=b.dataset.href;
}));

/* ---------- Lead-Dialog ---------- */
const dlg=$('#lead');
let mode='bp';
const TXT={
  bp:['Deinen Businessplan als PDF erhalten','Wir erstellen aus deinen Eingaben einen gestalteten Businessplan mit Finanzplan und Förderübersicht. Die Basis-Version bekommst du sofort, kostenlos.','Businessplan als PDF erhalten'],
  fc:['Fördermittel-Kurzbericht anfordern','Wir prüfen deine Auswahl gegen die aktuellen Programme und schicken dir eine kurze Einschätzung, welche Förderungen realistisch sind und in welcher Reihenfolge du sie beantragst.','Kurzbericht anfordern'],
  pro:['Profi-Businessplan anfragen','Bankfertiger Businessplan mit belegter Förderstrategie, Markt- und Wettbewerbsanalyse und geprüftem Finanzplan. Wir melden uns innerhalb eines Werktags mit einer Einschätzung.','Unverbindlich anfragen'],
  kontakt:['Beratung anfragen','Sag uns kurz, worum es geht. Wir melden uns innerhalb eines Werktags.','Anfrage senden']
};
function openLead(m0,t0){(window.kwTrack||(()=>{}))('begin_lead_form',{lead_type:m0});return openLead0(m0,t0)}
function openLead0(m,topic){
  if(!dlg)return;mode=TXT[m]?m:'bp';
  $('#l_h').textContent=TXT[mode][0];$('#l_p').textContent=TXT[mode][1];$('#l_s').textContent=TXT[mode][2];
  $('#l_form').hidden=false;$('#l_done').hidden=true;$('#l_err').textContent='';
  if(topic&&$('#l_thema'))$('#l_thema').value=topic;
  dlg.showModal?dlg.showModal():dlg.setAttribute('open','');
  setTimeout(()=>$('#l_vn').focus(),50);
}
$$('[data-lead]').forEach(b=>b.addEventListener('click',e=>{e.preventDefault();openLead(b.dataset.lead,b.dataset.topic)}));
if(dlg){
  $('#l_x').addEventListener('click',()=>dlg.close());
  dlg.addEventListener('click',e=>{if(e.target===dlg)dlg.close()});
  $('#l_form').addEventListener('submit',async e=>{
    e.preventDefault();
    const f=e.target;
    if(!f.checkValidity()){f.reportValidity();return}
    const btn=$('#l_s');btn.disabled=true;btn.textContent='Wird erstellt …';
    const c=hasGen?calc():null;
    const payload={
      typ:mode,
      zeitpunkt:new Date().toISOString(),
      seite:location.pathname+location.hash,
      herkunft:Object.assign({referrer:document.referrer||''},store.get('kw_utm')||{}),
      kontakt:{vorname:$('#l_vn').value.trim(),nachname:$('#l_nn').value.trim(),email:$('#l_em').value.trim(),telefon:$('#l_tel').value.trim(),
        status:$('#l_st').value,zeitraum:$('#l_zr').value,thema:$('#l_thema')?$('#l_thema').value:'',nachricht:$('#l_msg')?$('#l_msg').value.trim():''},
      einwilligung:{datenschutz:$('#l_ds').checked,rueckruf_profi:$('#l_pro').checked,newsletter:!!($('#l_nl')&&$('#l_nl').checked)},
      foerdercheck:{situation:sel.st,vorhaben:sel.vh,kapital:sel.kb,bundesland:$('#bl')?$('#bl').value:'',treffer:match().map(p=>p.id)},
      businessplan:hasGen?Object.assign(Object.fromEntries(IDS.map(i=>[i,v(i)])),{kennzahlen:{kapitalbedarf:Math.round(c.need),finanzierungsluecke:Math.round(c.gap),breakeven_monat:c.be,liquiditaetsreserve:Math.round(c.reserve),anlaufverluste:Math.round(c.liq),jahre:c.yr.map(y=>({umsatz:Math.round(y.rev),ergebnis:Math.round(y.res)}))}}):null
    };
    let pdf=false;
    if(mode==='bp'&&hasGen&&CFG.pdfDownload){try{await makePdf(payload,c);pdf=true}catch(err){pdf=false}}
    let sent=false;
    if(CFG.jotformId){
      try{await sendJotform(payload);sent=true}catch(err){sent=false}
    }
    const track=window.kwTrack||(()=>{});
    if(pdf)track('file_download',{file_name:'Businessplan-Basis.pdf',file_extension:'pdf',link_text:'Businessplan Basis-Version'});
    if(sent)track('generate_lead',{lead_type:TYP[mode]||mode,value:mode==='pro'?50:mode==='bp'?20:10,currency:'EUR',
      kapitalbedarf_klasse:c?(c.need<=25000?'bis 25k':c.need<=200000?'25k-200k':'ueber 200k'):'',
      bundesland:$('#bl')?$('#bl').value:'',profi_gewuenscht:!!(payload.einwilligung.rueckruf_profi||mode==='pro')});
    if(CFG.leadEndpoint){
      try{const r=await fetch(CFG.leadEndpoint,{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(payload)});sent=r.ok}catch(err){sent=false}
    }
    btn.disabled=false;btn.textContent=TXT[mode][2];
    $('#l_form').hidden=true;$('#l_done').hidden=false;
    $('#l_dt').textContent=mode==='bp'
      ?(pdf?'Dein Businessplan wurde als PDF heruntergeladen. ':'Der Download wurde vom Browser blockiert. ')+(sent?'Eine Kopie und die nächsten Schritte kommen per E-Mail.':'')
      :(sent?'Danke, deine Anfrage ist bei uns angekommen. Wir melden uns innerhalb eines Werktags.':'');
    if(!sent)$('#l_dt').textContent+=(CFG.jotformId||CFG.leadEndpoint)?' Die Übertragung ist fehlgeschlagen – bitte versuche es später erneut.':' Hinweis: In dieser Vorschau ist noch kein Empfänger für Anfragen hinterlegt.';
  });
}

/* ---------- Übertragung an Jotform (EU) ---------- */
const TYP={bp:'Businessplan-PDF',fc:'Fördermittel-Kurzbericht',pro:'Profi-Businessplan',kontakt:'Kontakt'};
const eurJ=n=>(Math.round(n)||0).toLocaleString('de-DE')+' €';
function sendJotform(p){
  const id=CFG.jotformId,k=p.kontakt,b=p.businessplan,kz=b&&b.kennzahlen;
  const progs=(p.foerdercheck.treffer||[]).map(t=>{const x=(window.KMU_PROGRAMME||[]).find(q=>q.id===t);return x?'- '+x.n+' ('+x.a+')':'- '+t}).join('\n');
  const f={
    2:TYP[p.typ]||p.typ,3:k.vorname,4:k.nachname,5:k.email,6:k.telefon,7:k.status,8:k.zeitraum,9:k.thema,10:k.nachricht,
    11:p.einwilligung.datenschutz?'ja, '+new Date(p.zeitpunkt).toLocaleString('de-DE'):'nein',
    12:(p.einwilligung.rueckruf_profi||p.typ==='pro')?'ja':'nein',13:p.einwilligung.newsletter?'ja':'nein',
    14:b?[b.name,b.idee].filter(Boolean).join(' – '):'',
    15:kz?eurJ(kz.kapitalbedarf):'',16:kz?eurJ(kz.finanzierungsluecke):'',
    17:kz?(kz.breakeven_monat?'Monat '+kz.breakeven_monat:'nicht innerhalb von 36 Monaten'):'',
    18:kz&&kz.jahre[2]?eurJ(kz.jahre[2].ergebnis):'',
    19:progs,20:b?JSON.stringify(b,null,1):JSON.stringify(p.foerdercheck),21:p.seite,
    22:Object.entries(p.herkunft||{}).filter(e=>e[1]).map(e=>e[0]+'='+e[1]).join('; ')
  };
  const N={2:'textbox0',3:'textbox1',4:'textbox2',5:'email3',6:'textbox4',7:'textbox5',8:'textbox6',9:'textbox7',10:'textarea8',11:'textbox9',12:'textbox10',13:'textbox11',14:'textbox12',15:'textbox13',16:'textbox14',17:'textbox15',18:'textbox16',19:'textarea17',20:'textarea18',21:'textbox19',22:'textbox20'};
  const body=new URLSearchParams({formID:id,simple_spc:id+'-'+id,website:'',submitSource:'form'});
  for(const q in N)body.append('q'+q+'_q'+q+'_'+N[q],f[q]==null?'':String(f[q]));
  return fetch('https://eu-submit.jotform.com/submit/'+id,{method:'POST',mode:'no-cors',body});
}

/* ---------- PDF (Basis-Version) ---------- */
function loadJsPdf(){
  return new Promise((ok,no)=>{
    if(window.jspdf)return ok(window.jspdf);
    const s=document.createElement('script');s.src=ASSET+'vendor/jspdf.umd.min.js';
    s.onload=()=>ok(window.jspdf);s.onerror=no;document.head.appendChild(s);
  });
}
async function makePdf(pl,c){
  const {jsPDF}=await loadJsPdf();
  const d=new jsPDF({unit:'mm',format:'a4'});
  const W=210,M=20,TW=W-2*M;let y=0;
  const plum=[36,21,44],rose=[255,143,163],accent=[181,71,106],dusk=[143,122,168],grey=[110,100,118],paper=[250,247,251],line=[228,217,234],mut=[92,77,102];
  const foot=()=>{d.setFontSize(8);d.setTextColor(...grey);d.text(`Basis-Version · erstellt mit ${CFG.site} · ${new Date().toLocaleDateString('de-DE')}`,M,288);d.text('Seite '+d.getNumberOfPages(),W-M,288,{align:'right'})};
  const np=()=>{foot();d.addPage();y=22};
  const need=h=>{if(y+h>275)np()};
  const h2=t=>{need(16);y+=4;d.setFont('helvetica','bold');d.setFontSize(14);d.setTextColor(...plum);d.text(t,M,y);y+=2;d.setDrawColor(...rose);d.setLineWidth(.6);d.line(M,y,M+18,y);y+=7};
  const p=t=>{d.setFont('helvetica','normal');d.setFontSize(10.5);d.setTextColor(40,30,46);d.splitTextToSize(t,TW).forEach(l=>{need(6);d.text(l,M,y);y+=5.2});y+=2};
  const hint=t=>{d.setFont('helvetica','italic');d.setFontSize(9.5);d.setTextColor(...grey);d.splitTextToSize(t,TW).forEach(l=>{need(5);d.text(l,M,y);y+=4.6});y+=2};
  /* Deckblatt */
  d.setFillColor(...paper);d.rect(0,0,W,297,'F');d.setFillColor(...rose);d.rect(0,0,W,4,'F');
  d.setTextColor(...accent);d.setFont('helvetica','bold');d.setFontSize(11);d.text('BUSINESSPLAN · BASIS-VERSION',M,40);
  d.setTextColor(...plum);d.setFontSize(30);d.text(d.splitTextToSize(v('name')||'Mein Vorhaben',TW),M,62);
  d.setFont('helvetica','normal');d.setFontSize(12);d.setTextColor(...mut);
  d.text(d.splitTextToSize(v('idee'),TW),M,90);
  const kp=[['Kapitalbedarf',eur(c.need)],['Finanzierungslücke',eur(c.gap)],['Break-even',c.be?'Monat '+c.be:'> 36 Monate'],['Ergebnis Jahr 3',eur(c.yr[2].res)]];
  kp.forEach((k,i)=>{const x=M+(i%2)*(TW/2),yy=130+Math.floor(i/2)*30;d.setFillColor(255,255,255);d.setDrawColor(...line);d.setLineWidth(.3);d.roundedRect(x,yy,TW/2-4,24,3,3,'FD');d.setFontSize(9);d.setTextColor(...mut);d.text(k[0],x+5,yy+8);d.setFontSize(16);d.setTextColor(...accent);d.text(k[1],x+5,yy+18)});
  d.setFontSize(11);d.setTextColor(...mut);
  d.text(`${v('rf')} · ${v('ort')}`,M,210);
  d.text(`Erstellt für ${pl.kontakt.vorname} ${pl.kontakt.nachname} am ${new Date().toLocaleDateString('de-DE')}`,M,218);
  d.setFontSize(9);d.setTextColor(...grey);d.text(d.splitTextToSize('Diese Basis-Version beruht auf deinen eigenen Annahmen und ersetzt keine Prüfung durch Bank, Förderinstitut oder fachkundige Stelle.',TW),M,270);
  d.addPage();y=22;
  /* Inhalte */
  h2('1. Zusammenfassung');
  p(`${v('name')} (${v('rf')}, ${v('ort')}) – ${v('idee')}`);
  p(`Der Kapitalbedarf liegt bei ${eur(c.need)}. Davon sind ${eur(num('ek'))} Eigenkapital vorhanden, ${eur(c.gap)} sollen über Förderkredite, Zuschüsse oder Bankdarlehen finanziert werden. Nach dem Planungsmodell wird die Kostendeckung ${c.be?'im Monat '+c.be:'innerhalb von 36 Monaten nicht erreicht'}.`);
  h2('2. Gründerperson');hint('Hier gehören Ausbildung, Berufserfahrung in der Branche, kaufmännische Kenntnisse und Motivation hin. Banken und fachkundige Stellen gewichten diesen Teil stark.');
  h2('3. Geschäftsidee und Kundennutzen');p(v('idee'));hint('Ergänzen: Welches Problem löst du? Warum kaufen Kunden bei dir und nicht beim Wettbewerb?');
  h2('4. Zielgruppe und Markt');p(v('zg'));hint(`Ergänzen: Marktvolumen am Standort ${v('ort')}, Kaufkraft, Trends – jeweils mit Quelle.`);
  h2('5. Wettbewerb');hint('Ergänzen: drei bis fünf direkte Wettbewerber mit Preis, Leistung, Stärken und Schwächen.');
  h2('6. Marketing und Vertrieb');p(`Durchschnittlicher Umsatz je Verkauf: ${num('pr').toLocaleString('de-DE',{style:'currency',currency:'EUR'})}. Erwartete Verkäufe im ersten Monat: ${num('m1')}.`);hint('Ergänzen: Kanäle, Kundengewinnungskosten und Startaktionen.');
  h2('7. Organisation und Recht');p(`Rechtsform: ${v('rf')}.`);hint('Ergänzen: Genehmigungen, Versicherungen, Personalplanung, Partner.');
  h2('8. Chancen und Risiken');hint('Ergänzen: SWOT-Analyse und je Hauptrisiko eine konkrete Gegenmaßnahme.');
  h2('9. Finanzplan (36 Monate)');
  const rows=[['Investitionen',eur(num('inv'))],['Anlaufverluste bis Kostendeckung',eur(c.liq)],['Liquiditätsreserve (3 Monate)',eur(c.reserve)],['Kapitalbedarf gesamt',eur(c.need)],['Eigenkapital',eur(num('ek'))],['Finanzierungslücke',eur(c.gap)]];
  rows.forEach((r,i)=>{need(7);d.setFont('helvetica',i===3||i===5?'bold':'normal');d.setFontSize(10.5);d.setTextColor(40,30,46);d.text(r[0],M,y);d.text(r[1],W-M,y,{align:'right'});y+=6.2});
  y+=4;need(40);
  const mx=Math.max(...c.yr.map(q=>q.rev),1);
  c.yr.forEach((q,i)=>{d.setFontSize(10);d.setTextColor(40,30,46);d.text('Jahr '+(i+1),M,y+5);d.setFillColor(...dusk);d.rect(M+18,y,(TW-60)*q.rev/mx,7,'F');if(q.res>0){d.setFillColor(...rose);d.rect(M+18,y+2,(TW-60)*q.res/mx,3,'F')}d.text(`${eur(q.rev)} / ${eur(q.res)}`,W-M,y+5,{align:'right'});y+=11});
  hint('Violett: Umsatz. Rosa: Ergebnis nach Privatentnahme. Ab Jahr 2 wächst das Modell mit dem halben Monatswachstum, begrenzt durch die Kapazität.');
  hint(`Annahmen: Wareneinsatz ${num('vk')} %, Fixkosten ${eur(num('fix'))} und Privatentnahme ${eur(num('pe'))} pro Monat, ${num('wa')} % Wachstum pro Monat im ersten Jahr.`);
  h2('10. Finanzierung und Förderung');
  const fl=fpList(c);
  if(fl.length)fl.forEach(q=>p(`• ${q.n} (${q.a}) – ${q.d}`));else hint('Im Fördermittel-Check Situation und Vorhaben wählen, um passende Programme zu sehen.');
  hint('Orientierung, keine Förderzusage. Konditionen vor jedem Antrag beim Träger prüfen. Viele Programme müssen vor dem ersten Vertrag beantragt werden.');
  /* Upgrade-Seite */
  np();
  d.setFillColor(...paper);d.rect(0,0,W,297,'F');d.setFillColor(...rose);d.rect(0,0,W,4,'F');
  d.setTextColor(...accent);d.setFont('helvetica','bold');d.setFontSize(11);d.text('NÄCHSTER SCHRITT',M,40);
  d.setTextColor(...plum);d.setFontSize(24);d.text(d.splitTextToSize('Vom Basis-Entwurf zum bankfertigen Businessplan',TW),M,56);
  d.setFont('helvetica','normal');d.setFontSize(11.5);d.setTextColor(...mut);
  const up=['Markt- und Wettbewerbsanalyse mit Quellen für deinen Standort','Förderstrategie mit Ampel: welche Programme aktiv sind, welche du kombinieren kannst und in welcher Reihenfolge du sie beantragst','Rentabilitäts-, Liquiditäts- und Kapitalbedarfsplan, monatlich über 36 Monate','Prüfung durch Berater vor dem Termin bei Bank, Förderinstitut oder fachkundiger Stelle','Gestaltetes Dokument als Word und PDF'];
  let yy=84;up.forEach(t=>{d.setTextColor(...accent);d.text('•',M,yy);d.setTextColor(...plum);const ls=d.splitTextToSize(t,TW-8);d.text(ls,M+6,yy);yy+=ls.length*6+4});
  d.setFontSize(12);d.setTextColor(...accent);d.text(d.splitTextToSize(`Antworte einfach auf die E-Mail zu diesem Plan oder fordere den Profi-Businessplan auf ${CFG.site} an.`,TW),M,yy+10);
  foot();
  const ascii=t=>t.replace(/ä/g,'ae').replace(/ö/g,'oe').replace(/ü/g,'ue').replace(/Ä/g,'Ae').replace(/Ö/g,'Oe').replace(/Ü/g,'Ue').replace(/ß/g,'ss').normalize('NFD').replace(/[\u0300-\u036f]/g,'');
  const fn='Businessplan-'+(ascii(v('name')||'Entwurf').replace(/[^A-Za-z0-9-]+/g,'-').replace(/^-+|-+$/g,'')||'Entwurf')+'-Basis.pdf';
  // eigener Download-Link im (nicht inerten) Dialog, damit der Dateiname erhalten bleibt
  const url=URL.createObjectURL(d.output('blob'));const a=document.createElement('a');
  a.href=url;a.download=fn;a.hidden=true;(document.querySelector('dialog[open]')||document.body).appendChild(a);a.click();
  setTimeout(()=>{URL.revokeObjectURL(url);a.remove()},60000);
}

renderF();renderP();
}

/* Werkzeug-Nutzung einmal pro Seitenaufruf messen (nur mit Einwilligung, siehe consent.js) */
(function(){
  const once={};const t=(n,p)=>{if(once[n])return;once[n]=1;(window.kwTrack||(()=>{}))(n,p||{})};
  const fc=document.getElementById('foerdercheck')||document.querySelector('[data-k]')&&document.querySelector('[data-k]').closest('section');
  if(fc)fc.addEventListener('click',e=>{if(e.target.closest('[data-k]'))t('use_foerdercheck')});
  const bl=document.getElementById('bl');if(bl)bl.addEventListener('change',()=>t('use_foerdercheck',{bundesland:bl.value}));
  const gf=document.getElementById('f');if(gf)gf.addEventListener('input',()=>t('use_generator'));
  document.querySelectorAll('[data-preset]').forEach(b=>b.addEventListener('click',()=>t('use_branchenvorlage',{vorlage:(b.dataset.href||'')})));
})();
