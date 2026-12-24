// BAFC station display: road closures (Fred 12/24/2026). Automatic sources only, nothing is typed in by members.
// Data: road_closures() in Supabase (sql/79), which reads PennDOT events and road hazards from the county's public pages every 2 minutes.
// Self-contained: if this file or the data fails, the rest of the display keeps running.
(()=>{
'use strict';
const LOC='https://gis.montcopa.org/arcgis/rest/services/Locators/Composite_Locator/GeocodeServer/findAddressCandidates'; // county locator, same as map.html
const BOX=[[40.0900,-75.1300],[40.1750,-74.9950]];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const nice=t=>String(t||'').toLowerCase().replace(/\b[a-z]/g,c=>c.toUpperCase()).replace(/\b(Pa|Us|I|Sr)-(\d+)/g,(m,a,b)=>a.toUpperCase()+'-'+b);
const hm=t=>new Date(t).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false});
const when=t=>{const d=new Date(t),n=new Date();return (d.toDateString()===n.toDateString()?'':d.toLocaleDateString('en-US',{month:'short',day:'numeric'})+' ')+hm(t)};
const min=t=>t?(Date.now()-new Date(t))/6e4:1e9;
let data={},sim=0,cb=()=>{},getter=null,last='';const geo=new Map();
const SAMPLE=()=>{const t=m=>new Date(Date.now()-m*6e4).toISOString();return {
  penndot:{source_time:t(3),fetched_at:t(1),items:[{src:'penndot',id:'t1',road:'SAMPLE: PHILMONT AVE',from:'RED LION RD',to:'TOMLINSON RD',dir:'both directions',cause:'flooding',lane:'Closed',full:true,town:'Lower Moreland',since:t(95),a:'40.12071,-75.05714',b:'40.12346,-75.04324',at:'40.12071,-75.05714'}]},
  county911:{source_time:t(1),fetched_at:t(1),items:[{src:'county911',id:'t2',road:'SAMPLE: BYBERRY RD & PIONEER RD',cause:'road obstruction',town:'Upper Moreland',since:t(20),pt:[40.15912,-75.07509]}]}}};
const src=()=>sim>Date.now()?SAMPLE():data;
// A source we have not been able to read for an hour is dropped: an old closure is worse than none.
const fresh=s=>s&&min(s.fetched_at)<60&&min(s.source_time)<90;
const old=s=>s&&(min(s.fetched_at)>10||min(s.source_time)>30);
const items=()=>{const d=src();return [...(fresh(d.penndot)?d.penndot.items:[]),...(fresh(d.county911)?d.county911.items:[])].map(x=>({...x,kind:x.src==='penndot'?(x.full?'closed':'partial'):'report'})).sort((a,b)=>'closed partial report'.indexOf(a.kind)-'closed partial report'.indexOf(b.kind))};
const pt=s=>{const m=String(s||'').split(',').map(Number);return m.length===2&&m.every(Number.isFinite)&&m[0]>39&&m[0]<42?m:null};
const LAB={closed:'CLOSED',partial:'LANE OR SHOULDER CLOSED',report:'REPORTED TO 911'};
const cross=x=>x.from&&x.to?`${nice(x.from)} to ${nice(x.to)}`:x.from?`At ${nice(x.from)}`:'';
const dir=x=>/both/i.test(x.dir||'')||!x.dir?'':nice(x.dir);
function slide(){
  const I=items(),d=src(),n=I.filter(x=>x.kind==='closed').length,max=7,st=[old(d.penndot)&&'PennDOT',old(d.county911)&&'911'].filter(Boolean);
  const sub=(sim>Date.now()?'<span class="sample">TEST</span> ':'')+`${n} closed${I.length-n?`, ${I.length-n} other`:''}`+(st.length?` <span class="rdold">${st.join(' and ')} data not updating</span>`:'');
  return {h:'Road Closures',sub,raw:true,flush:true,body:`<div class="rdmap"><div class="rdm"></div><div class="rdk"><ol>${I.slice(0,max).map((x,i)=>`<li class="${x.kind}"><b>${i+1}</b><div><span class="rdt">${LAB[x.kind]}</span><strong>${esc(nice(x.road).replace(/^Sample:/,'SAMPLE:'))}</strong><span>${esc([cross(x),dir(x)].filter(Boolean).join(', '))}</span><span>${esc([nice(x.cause),x.town,'since '+when(x.since)].filter(Boolean).join(' · '))}</span></div></li>`).join('')}</ol>
   ${I.length>max?`<p class="rdmore">and ${I.length-max} more</p>`:''}<p class="rdw">List may be incomplete. Local road closures may not appear here.</p>
   <p class="rds">PennDOT via Montgomery County${d.penndot?.source_time?', '+hm(d.penndot.source_time):''}. 911 reports are not confirmed closures. Not for navigation.</p></div></div>`}}
async function locate(x){
  if(x.pt)return x.pt;const p=pt(x.at)||pt(x.a);if(p)return p;if(x.src!=='county911')return null;const k=x.road+'|'+x.town;if(geo.has(k))return geo.get(k);
  try{const u=LOC+'?'+new URLSearchParams({SingleLine:x.road+', '+x.town+', PA',outSR:'4326',maxLocations:'1',f:'json'}),r=await fetch(u);const c=((await r.json()).candidates||[])[0];
    const v=c&&c.score>=85?[c.location.y,c.location.x]:null;geo.set(k,v);return v}catch(e){return null}}
async function draw(L,m,big){
  const I=items();for(let i=0;i<I.length;i++){const x=I[i],col=x.kind==='closed'?'#111':x.kind==='partial'?'#b26a00':'#6a1b9a',a=pt(x.a),b=pt(x.b);
    if(a&&b)L.polyline([a,b],{color:col,weight:8,opacity:.75,dashArray:'2 14',interactive:false}).addTo(m);
    const p=await locate(x);if(!p||!m.getContainer().isConnected)continue;
    L.marker(p,{interactive:false,zIndexOffset:900,icon:L.divIcon({className:'rdpin '+x.kind,html:big?String(i+1):'✕',iconSize:[40,40]})}).addTo(m)}
  return I.length}
async function mount(k,el){
  if(k!=='roads')return;const box=el.querySelector('.rdm');if(!box||!window.Flood)return;
  try{await Flood.leaf()}catch(e){box.innerHTML='<div class="empty">Map is not available right now.</div>';return}
  if(!box.isConnected)return;const L=window.L,m=L.map(box,{zoomControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,boxZoom:false,keyboard:false,zoomSnap:.1,fadeAnimation:false,zoomAnimation:false});
  m.fitBounds(BOX);L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap · PennDOT · Montgomery County'}).addTo(m);Flood.towns(L,m);
  await draw(L,m,true);setTimeout(()=>{if(box.isConnected){m.invalidateSize();m.fitBounds(BOX)}},400);
  const t=setInterval(()=>{if(!box.isConnected){clearInterval(t);m.remove()}},5000)}
async function load(){try{const d=await getter();if(d&&typeof d==='object')data=d}catch(e){console.warn('roads',e)}
  const k=items().map(x=>x.src+x.id+x.kind).sort().join();if(k!==last){last=k;try{cb()}catch(e){console.warn('roads',e)}}}
const css=document.createElement('style');css.textContent=`
.rdmap{display:grid;grid-template-columns:1fr 30vw;height:100%;container-type:size}.rdm{height:100%;min-height:0;background:#dde3e8;z-index:0}
.rdk{background:var(--panel);padding:2.4cqh 1.1vw;display:flex;flex-direction:column;gap:1.4cqh;overflow:hidden}.rdk ol{list-style:none;margin:0;padding:0;display:grid;gap:1.6cqh}
.rdk li{display:grid;grid-template-columns:6cqh 1fr;gap:.8vw}.rdk li>b,.rdmap .rdpin,.flmap .rdpin{background:#111;color:#fff;border-radius:50%;font:700 3.4cqh "Barlow Condensed"}.rdk li>b{width:6cqh;height:6cqh;display:grid;place-items:center;border:.3cqh solid #fff}
.rdk .partial>b,.rdpin.partial{background:#b26a00!important}.rdk .report>b,.rdpin.report{background:#6a1b9a!important}
.rdk li div{display:grid;font:500 2.5cqh/1.25 Barlow}.rdk strong{font:700 4.2cqh/1.05 "Barlow Condensed"}.rdt{font:700 2.3cqh "Barlow Condensed";letter-spacing:.06em;color:#d32f2f}.partial .rdt{color:#c77700}.report .rdt{color:#9c4dcc}
.leaflet-marker-icon.rdpin{display:grid!important;place-items:center;border:3px solid #fff;box-shadow:0 1px 6px #0009;font:700 24px/1 "Barlow Condensed"!important}
.rdw{margin:auto 0 0;font:600 2.5cqh/1.25 Barlow;background:#ffd600;color:#111;padding:1.2cqh .7vw;border-radius:.8cqh}.rds,.rdmore{margin:0;font:500 2.1cqh/1.3 Barlow;color:var(--mute)}.rdold{background:#d32f2f;color:#fff;padding:.2vh .6vw;border-radius:.5vh}
@media (max-width:820px),(orientation:portrait){.rdmap{grid-template-columns:1fr;height:auto;container-type:normal}.rdm{height:50vh}.rdk{padding:12px;gap:10px}.rdk ol{gap:12px}.rdk li{grid-template-columns:30px 1fr;gap:9px}.rdk li>b{width:30px;height:30px;font-size:18px}.rdk li div{font-size:15px}.rdk strong{font-size:20px}.rdt{font-size:13px}.rdw{font-size:15px;padding:8px 10px}.rds,.rdmore{font-size:13px}}`;
document.head.appendChild(css);
window.Roads={start(g,f){getter=g;cb=f||cb;load();setInterval(load,60e3)},show:()=>items().length>0,slide,mount,draw,test(){sim=Date.now()+12e4;setTimeout(()=>{try{cb()}catch(e){}},12.1e4);cb()}};
})();
