/* FA COCKPIT: Klantdossiers.
   Per klant: haalbaarheidsonderzoek (haalbaarheid.html in een iframe), financieringsdossier,
   presale-plan en businessplan-review. Alles in collectie `dossiers` (id = willekeurig),
   rapporten als PDF via jsPDF. Bestand staat los van index.html om samenwerken makkelijk te houden. */
(function(){
"use strict";
const $=id=>document.getElementById(id);
const H=s=>String(s??"").replace(/[&<>"']/g,c=>({"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]));
const E=v=>v==null||!isFinite(v)?"–":(v<0?"-":"")+"€ "+Math.abs(Math.round(v)).toLocaleString("nl-NL");
const N=(v,d=0)=>v==null||!isFinite(v)?"–":Number(v).toLocaleString("nl-NL",{maximumFractionDigits:d,minimumFractionDigits:d});
const JR=t=>t?N(t/12,1)+" jaar":"meer dan 10 jaar";
const num=v=>{const x=parseFloat(String(v??"").replace(",","."));return isFinite(x)?x:null};
const nowIso=()=>new Date().toISOString();
const rid=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),b=>"abcdefghijklmnopqrstuvwxyz0123456789"[b%36]).join("");
const msg=t=>{try{toast(t)}catch(e){}};
const D={list:[],cur:null,curId:null,sub:"hb",zoek:"",tmr:null,dirty:false,nieuw:false};
const SUBS=[["hb","Haalbaarheid"],["fin","Financieringsdossier"],["pre","Presale-plan"],["bp","Businessplan-review"],["geg","Gegevens"]];

/* ---------- Opslaan ---------- */
function db(){return (typeof S!=="undefined"&&S.db)?S.db:null}
function meNaam(){return (typeof S!=="undefined"&&S.meName)||""}
function bewaar(nu){D.dirty=true;clearTimeout(D.tmr);D.tmr=setTimeout(schrijf,nu?0:900)}
async function schrijf(){if(!D.cur||!db())return;D.cur.bijgewerkt=nowIso();D.cur.bijgewerktDoor=meNaam();
  try{await db().collection("dossiers").doc(D.curId).set(JSON.parse(JSON.stringify(D.cur)));D.dirty=false;const s=$("ds-saved");if(s)s.textContent="Opgeslagen "+new Date().toLocaleTimeString("nl-NL",{hour:"2-digit",minute:"2-digit"})}
  catch(e){msg(e.code==="not_granted"?"Je hebt geen schrijfrechten.":"Opslaan mislukt. Probeer het opnieuw.")}}
window.addEventListener("beforeunload",e=>{if(D.dirty){schrijf();e.preventDefault();e.returnValue=""}});

/* Brug voor haalbaarheid.html (zelfde origin, in iframe) */
window.FAH_BRIDGE={
  load(){const d=D.cur||{};return {...(d.hb||{}),klant:d.klant||"",plaats:d.plaats||""}},
  save(st){if(!D.cur)return;D.cur.hb=st;const v=st.velden||{};if(v.klant&&!D.cur.klant)D.cur.klant=v.klant;if(v.plaats&&!D.cur.plaats)D.cur.plaats=v.plaats;bewaar();kop()}
};

/* ---------- Status per onderdeel ---------- */
function status(d){const s=d.hb&&d.hb.sam;const f=d.fin||{},p=d.pre||{},b=d.bp||{};
  const hb=s?[s.oordeel==="HAALBAAR"?"good":s.oordeel==="KRAP"?"warn":"bad",s.oordeel.charAt(0)+s.oordeel.slice(1).toLowerCase()]:d.hb?["none","Bezig"]:["none","Leeg"];
  const fv=["ondernemers","concept","eigen","bank"].filter(k=>f[k]).length;
  const fin=fv===4?["good","Klaar"]:fv?["warn","Bezig"]:["none","Leeg"];
  const pre=p.opening&&num(p.doel||(d.hb&&d.hb.velden&&d.hb.velden.opening))?["good","Klaar"]:Object.keys(p).length?["warn","Bezig"]:["none","Leeg"];
  const sc=REVIEW.map(r=>num(b["s_"+r[0]])).filter(x=>x);
  const bp=sc.length===REVIEW.length?["good",N(sc.reduce((a,c)=>a+c,0)/sc.length,1)+" / 5"]:sc.length?["warn","Bezig"]:["none","Leeg"];
  return {hb,fin,pre,bp}}
const pill=a=>`<span class="pill ${a[0]}">${H(a[1])}</span>`;

/* ---------- Lijst ---------- */
function renderLijst(){const el=$("ds-lijst");if(!el)return;
  const q=D.zoek.trim().toLowerCase();
  const rows=D.list.filter(d=>!q||[d.klant,d.plaats,d.door].join(" ").toLowerCase().includes(q)).sort((a,b)=>String(b.bijgewerkt||"").localeCompare(String(a.bijgewerkt||"")));
  if(!db()){el.innerHTML='<p class="muted">Log in om de klantdossiers te zien.</p>';return}
  if(!rows.length){el.innerHTML=`<p class="muted" style="margin:6px 0">${q?"Geen klant gevonden.":"Nog geen dossiers. Maak het eerste aan met Nieuwe klant."}</p>`;return}
  el.innerHTML=`<table class="ds-tb"><thead><tr><th>Klant</th><th>Plaats</th><th>Haalbaarheid</th><th>Financiering</th><th>Presale</th><th>Review</th><th>Bijgewerkt</th><th></th></tr></thead><tbody>${rows.map(d=>{const s=status(d);
    return `<tr data-ds="${H(d.id)}"><td><b>${H(d.klant||"Naamloos")}</b><div class="muted" style="font-size:11px">${H(d.door||"")}</div></td><td>${H(d.plaats||"")}</td><td>${pill(s.hb)}</td><td>${pill(s.fin)}</td><td>${pill(s.pre)}</td><td>${pill(s.bp)}</td><td class="muted" style="font-size:12px;white-space:nowrap">${d.bijgewerkt?new Date(d.bijgewerkt).toLocaleDateString("nl-NL",{day:"numeric",month:"short"})+(d.bijgewerktDoor?" · "+H(d.bijgewerktDoor):""):""}</td><td style="text-align:right"><button class="btn ghost km-start" data-km="${H(d.id)}" title="Open dit dossier op het scherm voor de klant">Presenteer</button></td></tr>`}).join("")}</tbody></table>`}

function toonLijst(){if(KM())klantModus(false);if(D.dirty)schrijf();D.cur=null;D.curId=null;$("ds-detail").hidden=true;$("ds-home").hidden=false;renderLijst();try{history.replaceState(null,"","#dossiers")}catch(e){}}
function open(id){const d=D.list.find(x=>x.id===id);if(!d)return;D.curId=id;D.cur=JSON.parse(JSON.stringify(d));D.sub=D.sub||"hb";$("ds-home").hidden=true;$("ds-detail").hidden=false;kop();renderSub();window.scrollTo(0,0)}
function kop(){if(!D.cur)return;$("ds-titel").textContent=D.cur.klant||"Naamloze klant";$("ds-sub").textContent=[D.cur.plaats,D.cur.contact].filter(Boolean).join(" · ")||"Klantdossier";
  const s=status(D.cur);document.querySelectorAll("#ds-tabs button").forEach(b=>{b.setAttribute("aria-pressed",b.dataset.s===D.sub);const k=b.dataset.s;const st=s[k];b.innerHTML=H(SUBS.find(x=>x[0]===k)[1])+(st?` <i class="dot ${st[0]}"></i>`:"")})}

async function nieuw(e){e.preventDefault();if(!db()){msg("Log eerst in.");return}
  const klant=$("dsn-klant").value.trim();if(!klant)return;const id=rid();
  const d={klant,plaats:$("dsn-plaats").value.trim(),contact:$("dsn-contact").value.trim(),email:$("dsn-email").value.trim(),door:meNaam(),aangemaakt:nowIso(),bijgewerkt:nowIso(),bijgewerktDoor:meNaam()};
  try{await db().collection("dossiers").doc(id).set(d);if(!D.list.some(x=>x.id===id))D.list.push({id,...d});$("dsn-form").reset();$("dsn-form").hidden=true;D.sub="hb";open(id)}catch(err){msg("Aanmaken mislukt: "+(err.message||""))}}

/* ---------- Formulier-helpers ---------- */
function veld(mod,k,label,o={}){const v=(D.cur[mod]||{})[k]??"";const ph=o.ph!=null?` placeholder="${H(o.ph)}"`:"";const cl=o.full?' class="full"':"";
  let inp;if(o.t==="area")inp=`<textarea data-m="${mod}" data-k="${k}"${ph}>${H(v)}</textarea>`;
  else if(o.t==="select")inp=`<select data-m="${mod}" data-k="${k}"><option value=""></option>${o.opt.map(x=>`<option${String(v)===String(x)?" selected":""}>${H(x)}</option>`).join("")}</select>`;
  else inp=`<input data-m="${mod}" data-k="${k}" type="${o.t||"text"}" value="${H(v)}"${ph}${o.t==="number"?' inputmode="decimal" step="any"':""}>`;
  return `<label${cl}>${H(label)}${o.hint?`<span class="ds-hint">${H(o.hint)}</span>`:""}${inp}</label>`}
function checks(mod,k,label,opts){const v=(D.cur[mod]||{})[k]||[];return `<div class="full"><div class="ds-lbl">${H(label)}</div><div class="ds-checks">${opts.map(x=>`<label class="check"><input type="checkbox" data-m="${mod}" data-k="${k}" data-v="${H(x)}"${v.includes(x)?" checked":""}> ${H(x)}</label>`).join("")}</div></div>`}
const blok=(n,t,inner,sub)=>`<div class="card"><div class="ds-blokkop"><span>${n}</span><div><h3>${H(t)}</h3>${sub?`<div class="muted" style="font-size:12px">${H(sub)}</div>`:""}</div></div><form class="f" onsubmit="return false">${inner}</form></div>`;
const sam=()=>D.cur&&D.cur.hb&&D.cur.hb.sam||null;
const hbv=k=>D.cur&&D.cur.hb&&D.cur.hb.velden&&num(D.cur.hb.velden[k]);
const val=(mod,k)=>num((D.cur[mod]||{})[k]);
const geenHb=`<div class="card ds-note">Vul eerst het haalbaarheidsonderzoek volledig in. Dan worden investering, financiering en de drie scenario's hier automatisch overgenomen.</div>`;

/* ---------- Subpagina's ---------- */
function renderSub(){kop();const el=$("ds-body");if(!el||!D.cur)return;
  if(D.sub==="hb"){el.innerHTML=`<iframe id="ds-hb" src="haalbaarheid.html?d=${encodeURIComponent(D.curId)}#invullen" title="Haalbaarheidsonderzoek" style="width:100%;border:0;min-height:900px;border-radius:14px;background:transparent"></iframe>`;hoogte();return}
  if(D.sub==="fin")el.innerHTML=finHtml();
  if(D.sub==="pre")el.innerHTML=preHtml();
  if(D.sub==="bp")el.innerHTML=bpHtml();
  if(D.sub==="geg")el.innerHTML=gegHtml();
  calc()}
let hT=0;function hoogte(){clearInterval(hT);hT=setInterval(()=>{const f=$("ds-hb");if(!f){clearInterval(hT);return}try{const h=f.contentDocument.documentElement.scrollHeight;if(h&&Math.abs(h-f.offsetHeight)>4)f.style.height=h+"px"}catch(e){}},400)}
function calc(){if(D.sub==="fin")finCalc();if(D.sub==="pre")preCalc();if(D.sub==="bp")bpCalc()}

/* Financieringsdossier */
function finHtml(){const s=sam();const sg=s?{eigen:Math.round(s.scen[1].eigenNodig),lease:Math.round(s.lease),bank:Math.round(s.lening)}:{};
  return `${s?"":geenHb}
  <div class="ds-actions"><div class="muted" style="font-size:13px">Het dossier dat de klant meeneemt naar de bank. Cijfers komen uit het haalbaarheidsonderzoek, het verhaal vul je hier aan.</div><button class="btn primary" data-pdf="fin">Download financieringsdossier (PDF)</button></div>
  <div class="ds-two"><div class="ds-col">
  ${blok("01","Ondernemer en onderneming",veld("fin","ondernemers","Naam ondernemer(s)",{full:1})+veld("fin","rechtsvorm","Rechtsvorm",{t:"select",opt:["Eenmanszaak","VOF","BV","Nog op te richten"]})+veld("fin","kvk","KvK-nummer")+veld("fin","ervaring","Achtergrond en ervaring",{t:"area",full:1,ph:"Opleiding, jaren in de branche, eerdere ondernemingen, wat maakt deze ondernemer geschikt?"}))}
  ${blok("02","Concept en markt",veld("fin","concept","Concept",{t:"area",full:1,ph:"Wat voor club, welke beleving, welke diensten?"})+veld("fin","doelgroep","Doelgroep",{t:"area",full:1})+veld("fin","usp","Onderscheidend vermogen",{t:"area",full:1,ph:"Waarom kiezen leden voor deze club?"})+veld("fin","huurlooptijd","Looptijd huurcontract (jaar)",{t:"number"})+veld("fin","huurstatus","Status pand",{t:"select",opt:["Huurcontract getekend","Onder voorbehoud van financiering","In onderhandeling","Nog geen pand"]}))}
  ${blok("03","Financieringsaanvraag",veld("fin","eigen","Eigen inbreng (€)",{t:"number",ph:sg.eigen?"Voorstel: "+sg.eigen:""})+veld("fin","bank","Lening bank (€)",{t:"number",ph:sg.bank?"Voorstel: "+sg.bank:""})+veld("fin","bankpartij","Bank",{ph:"Bijvoorbeeld Rabobank"})+veld("fin","lease","Lease apparatuur en inrichting (€)",{t:"number",ph:sg.lease?"Voorstel: "+sg.lease:""})+veld("fin","leasepartij","Leasepartner",{t:"select",opt:["Grenke","Medilease","Anders","Nog niet gekozen"]})+veld("fin","overig","Overige financiering (€)",{t:"number"})+veld("fin","overigbron","Bron overige financiering",{ph:"Familie, crowdfunding, investeerder"}),"Bedragen zonder btw.")}
  ${blok("04","Zekerheden en risico's",veld("fin","zekerheden","Zekerheden",{t:"area",full:1,ph:"Borgtocht, pandrecht op inventaris, privévermogen"})+veld("fin","risicos","Belangrijkste risico's en maatregelen",{t:"area",full:1,ph:"Bijvoorbeeld: instroom valt tegen → presale vooraf, flexibele personeelsinzet"})+veld("fin","vragen","Wat vragen we aan de bank?",{t:"area",full:1,ph:"Aflossingsvrije periode, looptijd, rekening-courant"}))}
  </div><div class="ds-col ds-side"><div class="card" id="fin-calc"></div></div></div>`}
function finData(){const s=sam();if(!s)return null;const m=s.scen[1];
  const inv=s.bouw,buf=Math.max(0,m.buffer||0),beh=inv+buf;
  const eigen=val("fin","eigen")??Math.round(m.eigenNodig),bank=val("fin","bank")??Math.round(s.lening),lease=val("fin","lease")??Math.round(s.lease),ov=val("fin","overig")||0;
  const ged=eigen+bank+lease+ov,jl=s.pmt*12,res2=m.jaren[1].w,dek=jl>0?(res2+jl)/jl:null;
  return {s,m,inv,buf,beh,eigen,bank,lease,ov,ged,verschil:ged-beh,jl,res2,dek}}
function finCalc(){const el=$("fin-calc");if(!el)return;const f=finData();if(!f){el.innerHTML='<p class="muted" style="margin:0">Nog geen cijfers uit het haalbaarheidsonderzoek.</p>';return}
  const dk=f.dek==null?["none","Geen lasten"]:f.dek>=1.3?["good","Ruim"]:f.dek>=1?["warn","Krap"]:["bad","Onvoldoende"];
  el.innerHTML=`<div class="eyebrow">Live berekening</div><h3 style="margin:2px 0 10px">Financieringsoverzicht</h3>
  <table class="ds-kv"><tr><td>Investering incl. onvoorzien</td><td>${E(f.inv)}</td></tr><tr><td>Werkkapitaal tot break-even (midden)</td><td>${E(f.buf)}</td></tr><tr class="t"><td>Totale behoefte</td><td>${E(f.beh)}</td></tr>
  <tr><td>Eigen inbreng</td><td>${E(f.eigen)}</td></tr><tr><td>Lening bank</td><td>${E(f.bank)}</td></tr><tr><td>Lease</td><td>${E(f.lease)}</td></tr><tr><td>Overig</td><td>${E(f.ov)}</td></tr><tr class="t"><td>Gedekt</td><td>${E(f.ged)}</td></tr>
  <tr><td>${f.verschil>=0?"Overschot":"Nog te dekken"}</td><td class="${f.verschil>=0?"good":"bad"}">${E(Math.abs(f.verschil))}</td></tr></table>
  <div class="ds-mini"><div><span>Aflossingsdekking jaar 2</span><b>${f.dek==null?"–":N(f.dek,2)+"x"}</b>${pill(dk)}</div><div><span>Oordeel haalbaarheid</span><b>${H(f.s.oordeel)}</b></div><div><span>Terugverdientijd (midden)</span><b>${JR(f.m.terugTot)}</b></div></div>
  <p class="muted" style="font-size:11px;margin:10px 0 0">Aflossingsdekking = (resultaat jaar 2 + jaarlasten financiering) gedeeld door jaarlasten financiering. Banken willen meestal minimaal 1,3x. Leeg gelaten bedragen gebruiken het voorstel uit de haalbaarheid.</p>`}

/* Presale-plan */
const KANALEN=["Meta-advertenties","Instagram organisch","TikTok","Google","Bouwvideo's Fitness Aannemer","Flyers en huis-aan-huis","Lokale partners en bedrijven","Open dagen","Ledenwerf-acties (vriend meenemen)"];
function preHtml(){const opn=hbv("opening"),prijs=hbv("prijs");
  return `<div class="ds-actions"><div class="muted" style="font-size:13px">Het plan om vol te openen. Doel, prijsstrategie, kanalen en een weekplanning tot de opening.</div><button class="btn primary" data-pdf="pre">Download presale-plan (PDF)</button></div>
  <div class="ds-two"><div class="ds-col">
  ${blok("01","Doel en planning",veld("pre","opening","Openingsdatum",{t:"date"})+veld("pre","weken","Presale-periode (weken)",{t:"number",ph:"12"})+veld("pre","doel","Leden bij opening",{t:"number",ph:opn?"Uit haalbaarheid: "+opn:""})+veld("pre","cap","Capaciteit club (leden)",{t:"number",ph:hbv("cap")?String(hbv("cap")):""}))}
  ${blok("02","Prijsstrategie",veld("pre","prijs","Normale prijs per maand (€)",{t:"number",ph:prijs?String(prijs):""})+veld("pre","fprijs","Founding member-prijs (€)",{t:"number"})+veld("pre","fplekken","Aantal founding-plekken",{t:"number"})+veld("pre","fvoordeel","Extra voordeel founding members",{ph:"Bijvoorbeeld: geen inschrijfgeld, gratis intake"}))}
  ${blok("03","Kanalen en budget",checks("pre","kanalen","Kanalen",KANALEN)+veld("pre","ads","Advertentiebudget per maand (€)",{t:"number",ph:"1000"})+veld("pre","cpl","Kosten per lead (€)",{t:"number",ph:"10"})+veld("pre","conv","Conversie lead naar lid (%)",{t:"number",ph:"20"})+veld("pre","bureau","Uitvoering",{t:"select",opt:["Zelf","Datafitlab","Fitness Marketeers","Ander bureau"]})+veld("pre","notitie","Bijzonderheden",{t:"area",full:1,ph:"Lokale partners, events, doelgroep-specifieke acties"}))}
  </div><div class="ds-col ds-side"><div class="card" id="pre-calc"></div></div></div>`}
function preData(){const p=D.cur.pre||{};const weken=Math.max(4,Math.min(26,val("pre","weken")||12));const doel=val("pre","doel")??hbv("opening");
  const ads=val("pre","ads")??1000,cpl=val("pre","cpl")??10,conv=(val("pre","conv")??20)/100;
  if(!doel)return null;
  const leads=Math.ceil(doel/Math.max(conv,0.01)),budgetNodig=leads*cpl,maanden=weken/4.345,budget=ads*maanden;
  const w=Array.from({length:weken},(_,i)=>1+i/(weken-1||1));const som=w.reduce((a,c)=>a+c,0);let cl=0,cm=0;
  const opn=p.opening?new Date(p.opening):null;
  const rij=w.map((x,i)=>{const l=leads*x/som;cl+=l;cm+=l*conv;const d=opn?new Date(opn.getTime()-(weken-i)*7*864e5):null;
    const fase=i<Math.round(weken/3)?"Aandacht en wachtlijst":i<Math.round(weken*2/3)?"Founding members":"Laatste kans en open dagen";
    return {wk:weken-i,datum:d,leads:Math.round(l),cumLeads:Math.round(cl),cumLeden:Math.round(cm),fase}});
  const prijs=val("pre","prijs")??hbv("prijs"),fprijs=val("pre","fprijs"),fpl=val("pre","fplekken");
  return {p,weken,doel,ads,cpl,conv,leads,budgetNodig,budget,rij,prijs,fprijs,fpl,cap:val("pre","cap")??hbv("cap")}}
function preCalc(){const el=$("pre-calc");if(!el)return;const r=preData();if(!r){el.innerHTML='<p class="muted" style="margin:0">Vul het aantal leden bij opening in (of het haalbaarheidsonderzoek).</p>';return}
  const ok=r.budget>=r.budgetNodig;
  el.innerHTML=`<div class="eyebrow">Live berekening</div><h3 style="margin:2px 0 10px">Wat is er nodig?</h3>
  <table class="ds-kv"><tr><td>Leden bij opening</td><td>${N(r.doel)}</td></tr><tr><td>Leads nodig (bij ${N(r.conv*100)}% conversie)</td><td>${N(r.leads)}</td></tr><tr><td>Leads per week gemiddeld</td><td>${N(r.leads/r.weken)}</td></tr>
  <tr><td>Advertentiebudget nodig</td><td>${E(r.budgetNodig)}</td></tr><tr><td>Gepland budget (${N(r.weken)} weken)</td><td>${E(r.budget)}</td></tr><tr class="t"><td>${ok?"Ruimte":"Tekort"}</td><td class="${ok?"good":"bad"}">${E(Math.abs(r.budget-r.budgetNodig))}</td></tr>
  ${r.fprijs&&r.fpl?`<tr><td>Omzet founding members per maand</td><td>${E(r.fprijs*r.fpl)}</td></tr>`:""}${r.cap?`<tr><td>Bezetting bij opening</td><td>${N(r.doel/r.cap*100)}%</td></tr>`:""}</table>
  <div class="eyebrow" style="margin-top:14px">Weekplanning</div><div class="tbl"><table class="ds-tb sm"><thead><tr><th>Week</th><th>Fase</th><th>Leads</th><th>Leden cum.</th></tr></thead><tbody>${r.rij.map(x=>`<tr><td>${x.datum?x.datum.toLocaleDateString("nl-NL",{day:"numeric",month:"short"}):"−"+x.wk}</td><td>${H(x.fase)}</td><td>${N(x.leads)}</td><td>${N(x.cumLeden)}</td></tr>`).join("")}</tbody></table></div>`}

/* Businessplan-review */
const REVIEW=[["concept","Concept en positionering","Is helder wat de club is, voor wie, en waarom die anders is?"],["markt","Doelgroep en markt","Is de doelgroep groot genoeg in het verzorgingsgebied en is de concurrentie in kaart?"],["locatie","Locatie en pand","Bereikbaarheid, zichtbaarheid, parkeren, huurvoorwaarden en geschiktheid van het pand."],["prijs","Prijsstrategie","Past de prijs bij doelgroep, concept en concurrentie, en is de opbrengst per lid realistisch?"],["marketing","Ledenwerving en presale","Is er een concreet plan om vol te openen en daarna te blijven groeien?"],["team","Team en personeel","Bezetting, rollen, kosten en wat de ondernemer zelf doet."],["financieel","Financieel model","Kloppen investering, maandkosten, aanwas, opzeggingen en terugverdientijd?"],["risico","Risico's en plan B","Wat als de instroom tegenvalt of de bouw uitloopt?"]];
function bpHtml(){const s=sam();const fs=s?(s.oordeel==="HAALBAAR"?4:s.oordeel==="KRAP"?3:2):null;
  return `<div class="ds-actions"><div class="muted" style="font-size:13px">Onze review van het businessplan van de klant. Scoor elk onderdeel van 1 (zwak) tot 5 (sterk) en geef concreet advies.</div><button class="btn primary" data-pdf="bp">Download review (PDF)</button></div>
  <div class="ds-two"><div class="ds-col">
  ${REVIEW.map((r,i)=>blok(String(i+1).padStart(2,"0"),r[1],veld("bp","s_"+r[0],"Score",{t:"select",opt:["1","2","3","4","5"],hint:r[0]==="financieel"&&fs?` Voorstel uit haalbaarheid: ${fs}`:""})+veld("bp","o_"+r[0],"Bevindingen en advies",{t:"area",full:1}),r[2])).join("")}
  ${blok("09","Conclusie",veld("bp","sterk","Sterkste punten",{t:"area",full:1})+veld("bp","v1","Verbeterpunt 1",{full:1})+veld("bp","v2","Verbeterpunt 2",{full:1})+veld("bp","v3","Verbeterpunt 3",{full:1})+veld("bp","conclusie","Eindoordeel in een paar zinnen",{t:"area",full:1}))}
  </div><div class="ds-col ds-side"><div class="card" id="bp-calc"></div></div></div>`}
function bpData(){const b=D.cur.bp||{};const sc=REVIEW.map(r=>({k:r[0],t:r[1],s:num(b["s_"+r[0]]),o:b["o_"+r[0]]||""}));const v=sc.filter(x=>x.s);const gem=v.length?v.reduce((a,c)=>a+c.s,0)/v.length:null;
  const lab=gem==null?null:gem>=4?["good","Sterk plan"]:gem>=3?["warn","Voldoende, met verbeterpunten"]:["bad","Nog niet klaar voor de bank"];return {b,sc,gem,lab,n:v.length}}
function bpCalc(){const el=$("bp-calc");if(!el)return;const r=bpData();
  el.innerHTML=`<div class="eyebrow">Live score</div><h3 style="margin:2px 0 6px">${r.gem==null?"Nog geen scores":N(r.gem,1)+" / 5"}</h3>${r.lab?pill(r.lab):""}
  <div class="ds-bars">${r.sc.map(x=>`<div><span>${H(x.t)}</span><i><b style="width:${(x.s||0)*20}%;background:${!x.s?"transparent":x.s>=4?"var(--good)":x.s>=3?"var(--warn)":"var(--bad)"}"></b></i><em>${x.s||"–"}</em></div>`).join("")}</div>
  <p class="muted" style="font-size:11px;margin:10px 0 0">${r.n} van ${REVIEW.length} onderdelen gescoord.</p>`}

/* Gegevens */
function gegHtml(){const d=D.cur;const adm=typeof S!=="undefined"&&S.canEdit;
  return `<div class="card"><form class="f" onsubmit="return false">
  <label>Klant / club<input data-g="klant" value="${H(d.klant||"")}"></label><label>Plaats<input data-g="plaats" value="${H(d.plaats||"")}"></label>
  <label>Contactpersoon<input data-g="contact" value="${H(d.contact||"")}"></label><label>E-mail<input data-g="email" type="email" value="${H(d.email||"")}"></label>
  <label>Telefoon<input data-g="tel" value="${H(d.tel||"")}"></label><label>Odoo-verkoopkans<input data-g="odoo" value="${H(d.odoo||"")}" placeholder="Nummer of link"></label>
  <label class="full">Notities<textarea data-g="notities">${H(d.notities||"")}</textarea></label></form>
  <p class="muted" style="font-size:12px;margin:12px 0 0">Aangemaakt ${d.aangemaakt?new Date(d.aangemaakt).toLocaleDateString("nl-NL"):""}${d.door?" door "+H(d.door):""}.</p>
  ${adm?`<div style="margin-top:14px"><button class="btn danger" id="ds-del">Dossier verwijderen</button></div>`:""}</div>`}

/* ---------- PDF ---------- */
let IMG=null;
async function laadImg(u){const b=await (await fetch(u)).blob();return await new Promise(r=>{const f=new FileReader();f.onload=()=>r(f.result);f.readAsDataURL(b)})}
async function jspdfKlaar(){if(window.jspdf)return;await new Promise((ok,nok)=>{const s=document.createElement("script");s.src="https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";s.onload=ok;s.onerror=()=>nok(new Error("PDF-bibliotheek niet geladen"));document.head.appendChild(s)})}
function pdfKit(titel){const {jsPDF}=window.jspdf;const doc=new jsPDF({unit:"mm",format:"a4"});const W=210,M=20,B=W-2*M;let y=0,pg=1,sec=0;
  const NAVY=[13,27,38],BLUE=[39,159,218],INK=[30,42,51],GREY=[95,107,117],LIGHT=[238,246,251],LINE=[214,227,236];
  const T=(t,x,yy,o)=>doc.text(String(t),x,yy,o);
  const kopVoet=()=>{doc.addImage(IMG.zwart,"PNG",M,12,38,6);doc.setFont("helvetica","normal");doc.setFontSize(8);doc.setTextColor(...GREY);T(titel,W-M,16,{align:"right"});doc.setDrawColor(...LINE);doc.line(M,21,W-M,21);T("Fitness Aannemer · fitnessaannemer.nl",M,287);T(String(pg),W-M,287,{align:"right"})};
  const nieuwePagina=()=>{doc.addPage();pg++;kopVoet();y=32};
  const ruimte=h=>{if(y+h>278)nieuwePagina()};
  return {doc,M,B,W,
    cover(sub,klant,regels){doc.setFillColor(...NAVY);doc.rect(0,0,W,297,"F");doc.setFillColor(...BLUE);doc.rect(0,0,6,297,"F");
      doc.addImage(IMG.wit,"PNG",M,24,70,11);doc.setTextColor(...BLUE);doc.setFont("helvetica","bold");doc.setFontSize(10);T(sub.toUpperCase(),M,118);
      doc.setTextColor(255,255,255);doc.setFontSize(32);doc.splitTextToSize(titel,B).forEach((l,i)=>T(l,M,132+i*13));
      doc.setFontSize(16);doc.setFont("helvetica","normal");T(klant,M,132+doc.splitTextToSize(titel,B).length*13+6);
      doc.setFontSize(10);doc.setTextColor(180,195,205);(regels||[]).forEach((r,i)=>T(r,M,250+i*6));
      doc.setTextColor(...BLUE);T("Building the Gyms of the Future",M,280);nieuwePagina()},
    h2(t,lab){ruimte(40);y+=4;if(lab){lab=String(++sec).padStart(2,"0");doc.setFont("helvetica","bold");doc.setFontSize(8);doc.setTextColor(...BLUE);T(lab.toUpperCase(),M,y);y+=6}doc.setFont("helvetica","bold");doc.setFontSize(15);doc.setTextColor(...NAVY);T(t,M,y);y+=8},
    p(t,o={}){if(!t)return;doc.setFont("helvetica",o.b?"bold":"normal");doc.setFontSize(o.size||10);doc.setTextColor(...(o.c||INK));
      String(t).split(/\n/).forEach(par=>{doc.splitTextToSize(par,o.w||B).forEach(l=>{ruimte(6);T(l,o.x||M,y);y+=5});y+=1.5});y+=1},
    leeg(t){this.p(t||"Nog niet ingevuld.",{c:GREY})},
    tabel(kop,rows,br,o={}){const w=br.map(x=>x*B);const rh=7;ruimte(rh*2);
      if(kop){doc.setFillColor(...NAVY);doc.rect(M,y-5,B,rh,"F");doc.setFont("helvetica","bold");doc.setFontSize(9);doc.setTextColor(255,255,255);let x=M;kop.forEach((k,i)=>{const L=!i||(o.left||[]).includes(i);T(k,L?x+2:x+w[i]-2,y,L?{}:{align:"right"});x+=w[i]});y+=rh}
      rows.forEach((r,ri)=>{const tot=o.tot&&o.tot.includes(ri);const lines=doc.splitTextToSize(String(r[0]),w[0]-4);const h=Math.max(rh,lines.length*4.6+2.4);ruimte(h);
        if(tot){doc.setFillColor(...LIGHT);doc.rect(M,y-5,B,h,"F")}else if(ri%2){doc.setFillColor(248,251,253);doc.rect(M,y-5,B,h,"F")}
        doc.setFont("helvetica",tot?"bold":"normal");doc.setFontSize(9);doc.setTextColor(...INK);let x=M;
        r.forEach((c,i)=>{if(!i)lines.forEach((l,li)=>T(l,x+2,y+li*4.6));else if((o.left||[]).includes(i))T(String(c),x+2,y);else T(String(c),x+w[i]-2,y,{align:"right"});x+=w[i]});y+=h});y+=4},
    kv(rows){this.tabel(null,rows,[0.62,0.38])},
    score(t,s){ruimte(9);doc.setFont("helvetica","normal");doc.setFontSize(9.5);doc.setTextColor(...INK);T(t,M,y);const x0=M+95,bw=60;doc.setFillColor(...LIGHT);doc.roundedRect(x0,y-3.5,bw,4.5,1,1,"F");
      if(s){doc.setFillColor(...(s>=4?[31,157,85]:s>=3?[217,150,30]:[214,69,65]));doc.roundedRect(x0,y-3.5,bw*s/5,4.5,1,1,"F")}doc.setFont("helvetica","bold");T(s?s+" / 5":"–",W-M,y,{align:"right"});y+=8},
    box(t){const lines=doc.splitTextToSize(t,B-12);const h=lines.length*5+10;ruimte(h+4);doc.setFillColor(...LIGHT);doc.rect(M,y-4,B,h,"F");doc.setFillColor(...BLUE);doc.rect(M,y-4,1.5,h,"F");
      doc.setFont("helvetica","bold");doc.setFontSize(10);doc.setTextColor(...NAVY);lines.forEach((l,i)=>T(l,M+7,y+3+i*5));y+=h+4},
    ruimte,get y(){return y},set y(v){y=v}}}
async function pdf(soort){try{await jspdfKlaar();if(!IMG)IMG={wit:await laadImg("logo.png"),zwart:await laadImg("logo-zwart.png")};
  const d=D.cur,klant=d.klant||"Klant",datum=new Date().toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"});
  const naam={fin:"Financieringsdossier",pre:"Presale-plan",bp:"Review businessplan"}[soort];
  const K=pdfKit(naam);const regels=[[d.plaats,datum].filter(Boolean).join(" · "),"Opgesteld met Fitness Aannemer"];
  if(soort==="fin"){const f=finData();const v=d.fin||{};K.cover("Voor de bank",klant,regels);
    K.h2("Samenvatting","01");
    if(f){K.box(`Aanvraag: ${E(f.bank)} lening${f.lease?` en ${E(f.lease)} lease`:""}, met ${E(f.eigen)} eigen inbreng. Totale behoefte ${E(f.beh)}. Oordeel haalbaarheid: ${f.s.oordeel.toLowerCase()}, terugverdientijd in het middenscenario ${JR(f.m.terugTot)}.`);K.p(f.s.toelichting)}else K.leeg("Het haalbaarheidsonderzoek is nog niet ingevuld.");
    K.h2("Ondernemer en onderneming","02");K.kv([["Ondernemer(s)",v.ondernemers||"–"],["Rechtsvorm",v.rechtsvorm||"–"],["KvK-nummer",v.kvk||"–"]]);v.ervaring?K.p(v.ervaring):K.leeg();
    K.h2("Concept en markt","03");K.p("Concept",{b:1});v.concept?K.p(v.concept):K.leeg();K.p("Doelgroep",{b:1});v.doelgroep?K.p(v.doelgroep):K.leeg();K.p("Onderscheidend vermogen",{b:1});v.usp?K.p(v.usp):K.leeg();
    const hv=(d.hb&&d.hb.velden)||{};K.h2("Locatie","04");K.kv([["Adres",[hv.adres,hv.plaats||d.plaats].filter(Boolean).join(", ")||"–"],["Oppervlakte",hv.m2?N(num(hv.m2))+" m²":"–"],["Status pand",v.huurstatus||"–"],["Looptijd huurcontract",v.huurlooptijd?v.huurlooptijd+" jaar":"–"],["Huur per maand",hv.huur?E(num(hv.huur)):"–"]]);
    if(f){K.h2("Investering en financiering","05");K.tabel(["Behoefte",""],[["Investering inclusief onvoorzien",E(f.inv)],["Werkkapitaal tot break-even (midden)",E(f.buf)],["Totale behoefte",E(f.beh)]],[0.62,0.38],{tot:[2]});
      K.tabel(["Financiering",""],[["Eigen inbreng",E(f.eigen)],["Lening "+(v.bankpartij||"bank"),E(f.bank)],["Lease"+(v.leasepartij?" ("+v.leasepartij+")":""),E(f.lease)],["Overig"+(v.overigbron?" ("+v.overigbron+")":""),E(f.ov)],["Totaal gedekt",E(f.ged)],[f.verschil>=0?"Overschot":"Nog te dekken",E(Math.abs(f.verschil))]],[0.62,0.38],{tot:[4]});
      const S3=f.s.scen;K.h2("Exploitatie in drie scenario's","06");K.p("Conservatief: minder aanwas, meer opzeggingen, lagere prijs en hogere kosten. Optimistisch: het omgekeerde. Bedragen zonder btw.",{c:[95,107,117],size:9});
      K.tabel(["","Conservatief","Midden","Optimistisch"],[...[0,1,2].map(j=>["Leden einde jaar "+(j+1),...S3.map(s=>N(s.ledenJ[j]))]),...[0,1,2].map(j=>["Omzet jaar "+(j+1),...S3.map(s=>E(s.jaren[j].o))]),...[0,1,2].map(j=>["Resultaat jaar "+(j+1)+" (na financieringslasten)",...S3.map(s=>E(s.jaren[j].w))]),["Break-even in leden",...S3.map(s=>N(s.be))],["Terugverdientijd investering",...S3.map(s=>JR(s.terugTot))]],[0.4,0.2,0.2,0.2]);
      K.h2("Aflossingscapaciteit","07");K.kv([["Jaarlasten financiering (rente en aflossing)",E(f.jl)],["Resultaat jaar 2, midden (na financieringslasten)",E(f.res2)],["Aflossingsdekking",f.dek==null?"–":N(f.dek,2)+"x"]]);
      K.p(f.dek==null?"Er zijn geen financieringslasten ingevuld.":f.dek>=1.3?"De club verdient in jaar 2 ruim genoeg om rente en aflossing te betalen.":f.dek>=1?"De club kan rente en aflossing betalen, maar met weinig marge. Een aanloopperiode zonder aflossing helpt.":"In jaar 2 is het resultaat nog onvoldoende voor rente en aflossing. Vraag een aflossingsvrije periode of verhoog de eigen inbreng.")}
    K.h2("Zekerheden, risico's en vragen aan de bank","08");K.p("Zekerheden",{b:1});v.zekerheden?K.p(v.zekerheden):K.leeg();K.p("Risico's en maatregelen",{b:1});v.risicos?K.p(v.risicos):K.leeg();K.p("Wat we vragen",{b:1});v.vragen?K.p(v.vragen):K.leeg();
    K.h2("Bijlagen","09");["Haalbaarheidsrapport Fitness Aannemer","Raming of offerte Fitness Aannemer","Huurovereenkomst of concept","CV van de ondernemer(s)","Uittreksel KvK","Overzicht privévermogen en eigen inbreng","Leaseofferte"].forEach(t=>K.p("[  ]  "+t))}
  if(soort==="pre"){const r=preData();const p=d.pre||{};K.cover("Vol openen",klant,regels);
    if(!r){K.h2("Doel","01");K.leeg("Vul het aantal leden bij opening in.")}else{
    K.h2("Doel","01");K.box(`${N(r.doel)} leden op de openingsdag${p.opening?" ("+new Date(p.opening).toLocaleDateString("nl-NL",{day:"numeric",month:"long",year:"numeric"})+")":""}, met een presale van ${r.weken} weken.`);
    K.kv([["Leden bij opening",N(r.doel)],["Capaciteit",r.cap?N(r.cap):"–"],["Bezetting bij opening",r.cap?N(r.doel/r.cap*100)+"%":"–"],["Leads nodig",N(r.leads)+" (bij "+N(r.conv*100)+"% conversie)"],["Leads per week gemiddeld",N(r.leads/r.weken)]]);
    K.h2("Prijsstrategie","02");K.kv([["Normale prijs per maand",r.prijs?E(r.prijs):"–"],["Founding member-prijs",r.fprijs?E(r.fprijs):"–"],["Founding-plekken",r.fpl?N(r.fpl):"–"],["Extra voordeel",p.fvoordeel||"–"]]);
    K.p("Founding members zijn beperkt en voor altijd voordeliger. Dat geeft een echte reden om nu te beslissen, zonder de normale prijs te beschadigen.");
    K.h2("Kanalen en budget","03");K.p((p.kanalen&&p.kanalen.length?p.kanalen:["Nog geen kanalen gekozen"]).map(x=>"•  "+x).join("\n"));
    K.kv([["Advertentiebudget per maand",E(r.ads)],["Kosten per lead",E(r.cpl)],["Budget nodig voor het doel",E(r.budgetNodig)],["Gepland budget presale",E(r.budget)],["Uitvoering",p.bureau||"–"]]);if(p.notitie)K.p(p.notitie);
    K.h2("Aanpak in drie fases","04");
    [["Aandacht en wachtlijst","De bouw zichtbaar maken. Bouwvideo's en foto's delen, wachtlijst openen, lokale partners benaderen. Doel: zoveel mogelijk mensen op de wachtlijst."],["Founding members","De wachtlijst als eerste toegang geven tot de founding-plekken, daarna advertenties breed. Elke week tonen hoeveel plekken er nog zijn."],["Laatste kans en open dagen","Laatste founding-plekken, open dagen en rondleidingen op de bouwplaats. Iedereen die twijfelt persoonlijk opvolgen."]].forEach((x,i)=>{K.p((i+1)+". "+x[0],{b:1});K.p(x[1])});
    K.h2("Weekplanning","05");K.tabel(["Week","Fase","Leads","Leden cum."],r.rij.map(x=>[(x.datum?x.datum.toLocaleDateString("nl-NL",{day:"numeric",month:"short"})+"  ":"")+"(-"+x.wk+")",x.fase,N(x.leads),N(x.cumLeden)]),[0.24,0.44,0.14,0.18],{left:[1]});
    K.h2("Wekelijks meten","06");K.p(["Aantal leads en kosten per lead","Aantal aanmeldingen en founding-plekken over","Conversie van lead naar lid","Stand ten opzichte van de weekplanning"].map(x=>"•  "+x).join("\n"))}}
  if(soort==="bp"){const r=bpData();K.cover("Onze review",klant,regels);
    K.h2("Uitkomst","01");K.box(r.gem==null?"Nog geen onderdelen gescoord.":`Totaalscore ${N(r.gem,1)} van 5: ${r.lab[1].toLowerCase()}.`);r.sc.forEach(x=>K.score(x.t,x.s));
    if(r.b.sterk){K.h2("Sterkste punten","02");K.p(r.b.sterk)}
    const vp=[r.b.v1,r.b.v2,r.b.v3].filter(Boolean);if(vp.length){K.h2("Drie verbeterpunten","03");vp.forEach((x,i)=>K.p((i+1)+". "+x,{b:1}))}
    K.h2("Per onderdeel","04");r.sc.forEach(x=>{K.ruimte(18);K.p(x.t+(x.s?"   ·   "+x.s+" / 5":""),{b:1});x.o?K.p(x.o):K.leeg("Geen opmerkingen.")});
    if(r.b.conclusie){K.h2("Eindoordeel","05");K.p(r.b.conclusie)}}
  const blob=K.doc.output("blob");const fn=`${naam} ${klant.replace(/[\\/:*?"<>|]/g,"")} - Fitness Aannemer.pdf`;
  const u=URL.createObjectURL(blob),a=document.createElement("a");a.href=u;a.download=fn;document.body.appendChild(a);a.click();a.remove();setTimeout(()=>URL.revokeObjectURL(u),5000);msg("Rapport gedownload.")}
  catch(e){msg("Rapport maken mislukt: "+(e.message||e))}}

/* ---------- Klantmodus ----------
   Schoon scherm voor de klant: geen cockpitmenu, geen cijfers, geen andere klanten. */
const KM=()=>document.body.classList.contains("klantmodus");
function klantModus(aan,fs){const b=document.body;
  if(aan){if(!D.cur)return;if(D.sub==="geg")D.sub="hb";b.classList.add("klantmodus");
    let bar=$("km-bar");if(!bar){bar=document.createElement("div");bar.id="km-bar";bar.innerHTML='<img src="logo.png" alt="Fitness Aannemer"><div class="km-t"><span>Klantdossier</span><b id="km-klant"></b></div><span class="sp"></span><button class="btn ghost" id="km-uit" title="Terug naar de cockpit">Afsluiten</button>';b.appendChild(bar)}
    $("km-klant").textContent=D.cur.klant||"";renderSub();
    try{history.replaceState(null,"","#klant/"+D.curId)}catch(e){}
    if(fs&&document.documentElement.requestFullscreen&&!document.fullscreenElement)document.documentElement.requestFullscreen().catch(()=>{})}
  else{b.classList.remove("klantmodus");if(document.fullscreenElement&&document.exitFullscreen)document.exitFullscreen().catch(()=>{});
    try{history.replaceState(null,"","#dossiers")}catch(e){}renderSub()}
  window.scrollTo(0,0)}
/* Sneltoetsen van de cockpit (Ctrl K, N, 1-6) werken niet in klantmodus */
window.addEventListener("keydown",e=>{if(!KM())return;const typing=/INPUT|TEXTAREA|SELECT/.test(document.activeElement?.tagName||"");
  if(((e.metaKey||e.ctrlKey)&&e.key.toLowerCase()==="k")||(!typing&&!e.metaKey&&!e.ctrlKey&&e.key.length===1)){e.stopImmediatePropagation()}},true);

/* ---------- Events ---------- */
document.addEventListener("input",e=>{const t=e.target;if(!D.cur||!t.closest||!t.closest("#ds-body"))return;
  if(t.dataset.g){D.cur[t.dataset.g]=t.value;kop();bewaar();return}
  const m=t.dataset.m,k=t.dataset.k;if(!m||!k)return;D.cur[m]=D.cur[m]||{};
  if(t.type==="checkbox"){const a=new Set(D.cur[m][k]||[]);t.checked?a.add(t.dataset.v):a.delete(t.dataset.v);D.cur[m][k]=[...a]}else D.cur[m][k]=t.value;
  calc();kop();bewaar()});
document.addEventListener("click",async e=>{const t=e.target.closest&&e.target.closest("[data-km],#km-uit,#ds-present,[data-ds],#ds-back,#ds-tabs button,#ds-new,[data-pdf],#ds-del,#dsn-cancel");if(!t)return;
  if(t.dataset.km){e.stopPropagation();open(t.dataset.km);klantModus(true,true);return}
  if(t.id==="ds-present"){klantModus(true,true);return}
  if(t.id==="km-uit"){klantModus(false);return}
  if(t.dataset.ds){open(t.dataset.ds);return}
  if(t.id==="ds-back"){toonLijst();return}
  if(t.id==="ds-new"){$("dsn-form").hidden=false;$("dsn-klant").focus();return}
  if(t.id==="dsn-cancel"){$("dsn-form").hidden=true;return}
  if(t.dataset.s){if(D.dirty)schrijf();D.sub=t.dataset.s;renderSub();return}
  if(t.dataset.pdf){t.disabled=true;await pdf(t.dataset.pdf);t.disabled=false;return}
  if(t.id==="ds-del"){if(t.dataset.arm!=="1"){t.dataset.arm="1";t.textContent="Zeker weten? Klik nogmaals";setTimeout(()=>{t.dataset.arm="";t.textContent="Dossier verwijderen"},3000);return}
    try{clearTimeout(D.tmr);D.dirty=false;await db().collection("dossiers").doc(D.curId).delete();D.list=D.list.filter(x=>x.id!==D.curId);toonLijst();msg("Dossier verwijderd.")}catch(err){msg("Verwijderen mislukt.")}}});

function init(){const f=$("dsn-form");if(f)f.addEventListener("submit",nieuw);const z=$("ds-zoek");if(z)z.addEventListener("input",()=>{D.zoek=z.value;renderLijst()});
  const wacht=()=>{if(!db()){renderLijst();setTimeout(wacht,700);return}
    db().collection("dossiers").onSnapshot(snap=>{D.list=snap.docs.map(d=>({id:d.id,...d.data()}));renderLijst();if(D.curId&&!D.cur){open(D.curId)}
      const m=(location.hash||"").match(/^#klant\/(.+)$/);if(m&&!D.kmStart&&D.list.some(x=>x.id===m[1])){D.kmStart=1;try{showTab("dossiers")}catch(e){}open(m[1]);klantModus(true,false)}},()=>{});};
  wacht()}
if(document.readyState==="loading")document.addEventListener("DOMContentLoaded",init);else init();
})();
