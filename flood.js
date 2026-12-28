// BAFC station display: flood slides (Fred 12/24/2026). Spec: "Flood slides for the station TV".
// Self-contained: if this file or any feed fails, the rest of the display keeps running.
(()=>{
'use strict';
const PTS=[[40.1365,-75.0638],[40.1207,-75.0571],[40.1630,-75.0601],[40.1379,-75.0170],[40.1075,-75.0583],[40.1281,-75.0930],[40.1545,-75.0925]]; // same points as WXPTS in display.html: both town centers, then the outer corners
const ZONE='PAZ104';                                         // NWS forecast zone for both towns (watches are issued by zone)
const EV={'Flood Watch':1,'Flash Flood Watch':1,'Flood Warning':2,'Flash Flood Warning':3},LV=['none','watch','warning','flash'];
const GAUGE='https://api.waterdata.usgs.gov/ogcapi/v0/collections/continuous/items?monitoring_location_id=USGS-01467042&parameter_code=00065&time=PT25H&properties=time,value&skipGeometry=true&limit=500&f=json';
const OLD_MIN=120;                                           // USGS posts roughly hourly, so a normal reading can be 60-75 min old
// Known flood spots from Fred 12/24. Points: county 911 locator; 4 = Heaton Rd where the rail line crosses (Census lines).
const ROADS=[['Philmont Ave at Tomlinson Rd',40.12346,-75.04324],['Philmont Ave at Red Lion Rd',40.12071,-75.05714],['County Line Rd at Pine Rd',40.14429,-75.02552],
 ['Heaton Rd at the rail underpass',40.16060,-75.06292],['Byberry Rd at Pioneer Rd',40.15912,-75.07509],['Red Lion Rd at Huntingdon Pike',40.12512,-75.06290],['Welsh Rd at Terwood Rd',40.12138,-75.07269],
 ['Buck Rd, Byberry to Raikes',40.14374,-75.04491,[[40.14259,-75.04717],[40.14294,-75.04662],[40.14321,-75.04609],[40.14354,-75.04538],[40.14374,-75.04491],[40.14391,-75.04458],[40.14422,-75.04409],[40.14443,-75.04379],[40.14486,-75.04321]]]];  // a stretch of road: 4th value is its line
const BOX=[[40.1040,-75.0970],[40.1670,-75.0130]];
const TOWNS=[ // US Census town lines, simplified
[[-75.09489,40.12813],[-75.05834,40.10589],[-75.02057,40.13227],[-75.01507,40.13799],[-75.06014,40.16476],[-75.06848,40.1608],[-75.07014,40.15966],[-75.07341,40.15655],[-75.07398,40.15542],[-75.07447,40.15186],[-75.0735,40.15238],[-75.06819,40.14915],[-75.06939,40.148],[-75.07129,40.1492],[-75.07281,40.14784],[-75.06798,40.14468],[-75.06864,40.14353],[-75.06631,40.14224],[-75.06708,40.14142],[-75.06466,40.14],[-75.06127,40.13907],[-75.0606,40.14289],[-75.05665,40.14341],[-75.05428,40.14216],[-75.05131,40.14506],[-75.04717,40.14259],[-75.05385,40.13605],[-75.04555,40.13119],[-75.04642,40.13072],[-75.04749,40.13123],[-75.04993,40.13116],[-75.05009,40.13101],[-75.04922,40.1304],[-75.04839,40.13019],[-75.05085,40.1276],[-75.05203,40.12833],[-75.05472,40.12522],[-75.06098,40.1292],[-75.06057,40.12951],[-75.06193,40.13038],[-75.06188,40.13084],[-75.06411,40.13058],[-75.0658,40.1288],[-75.06438,40.12774],[-75.06505,40.12732],[-75.06428,40.12693],[-75.06491,40.12654],[-75.06713,40.12841],[-75.07039,40.12633],[-75.07223,40.12803],[-75.07186,40.12938],[-75.071,40.13],[-75.07141,40.13198],[-75.07058,40.13195],[-75.07039,40.13223],[-75.07028,40.13363],[-75.07158,40.13459],[-75.07364,40.13471],[-75.07449,40.13524],[-75.07464,40.13686],[-75.07411,40.13964],[-75.07505,40.13934],[-75.07554,40.13989],[-75.07966,40.13907],[-75.08442,40.13418],[-75.09246,40.13063],[-75.09489,40.12813]],
[[-75.07398,40.15542],[-75.07244,40.15755],[-75.07669,40.16007],[-75.08157,40.15529],[-75.08572,40.15781],[-75.08839,40.15723],[-75.08841,40.15683],[-75.089,40.1564],[-75.09022,40.15595],[-75.09388,40.15569],[-75.09352,40.1543],[-75.09234,40.15297],[-75.08988,40.1551],[-75.08906,40.15315],[-75.08702,40.15207],[-75.08523,40.15379],[-75.08089,40.15042],[-75.0843,40.14706],[-75.0824,40.14436],[-75.07782,40.1463],[-75.07752,40.14555],[-75.07675,40.1459],[-75.07592,40.14381],[-75.07681,40.14314],[-75.07732,40.14189],[-75.0766,40.14148],[-75.07505,40.13934]]];
const esc=t=>String(t??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'})[c]);
const hm=t=>new Date(t).toLocaleTimeString('en-US',{hour:'2-digit',minute:'2-digit',hour12:false});
const day=t=>new Date(t).toLocaleDateString('en-US',{weekday:'short'});
const get=async u=>{const c=new AbortController(),t=setTimeout(()=>c.abort(),20000);try{const r=await fetch(u,{signal:c.signal,cache:'no-store'});if(!r.ok)throw Error(r.status+' '+u);return await r.json()}finally{clearTimeout(t)}};

let alerts=[],okAt=0,startAt=Date.now(),sim=null,gauge=[],gOk=0,last='none',cb=()=>{};
const live=()=>{const n=Date.now();return alerts.filter(a=>new Date(a.ends)>n)};
const top=()=>sim&&sim.until>Date.now()?sim:live().sort((a,b)=>b.n-a.n||new Date(b.ends)-new Date(a.ends))[0]||null;
const level=()=>{const t=top();return t?LV[t.n]:'none'};
const alertOld=()=>Date.now()-(okAt||startAt)>5*60e3;
const changed=()=>{const l=level();if(l!==last){const was=last;last=l;try{cb(l,was)}catch(e){console.warn('flood',e)}}};

async function loadAlerts(){
  try{
    const R=await Promise.all([...PTS.map(p=>get(`https://api.weather.gov/alerts/active?point=${p[0]},${p[1]}`)),get(`https://api.weather.gov/alerts/active?zone=${ZONE}`)]);
    const seen=new Map();
    R.forEach((j,i)=>{if(!Array.isArray(j.features))throw Error('alert format');j.features.forEach(f=>{const p=f.properties||{},n=EV[p.event];
      if(!n||p.status!=='Actual'||p.messageType==='Cancel')return;
      if(i===PTS.length&&n>1)return;                          // the zone check is only a backstop for watches; warnings must cover a town
      seen.set(f.id,{id:f.id,n,event:p.event,ends:p.ends||p.expires,geometry:f.geometry})})});
    alerts=[...seen.values()];okAt=Date.now();
  }catch(e){console.warn('flood alerts',e)}                   // keep the last alerts until they expire
  changed();
}
async function loadGauge(){
  try{const j=await get(GAUGE);const L=(j.features||[]).map(f=>({t:+new Date(f.properties.time),v:+f.properties.value})).filter(x=>x.t&&Number.isFinite(x.v)&&x.v>-50).sort((a,b)=>a.t-b.t);
    if(L.length){gauge=L;gOk=Date.now()}}catch(e){console.warn('flood gauge',e)}
}
const trend=()=>{const z=gauge[gauge.length-1];if(!z)return null;const p=gauge.filter(x=>x.t<=z.t-55*60e3&&x.t>=z.t-95*60e3).pop();if(!p)return null;
  const d=(z.v-p.v)/((z.t-p.t)/36e5);return {d,k:d>=0.1?'rising':d<=-0.1?'falling':'steady'}};

function head(){const a=top();const t=sim&&sim.until>Date.now()?'<span class="sample">TEST</span> ':'';
  return t+(a?`${esc(a.event)} until ${esc(hm(a.ends))} ${esc(day(a.ends))}`:'No flood alert')+(alertOld()?' <span class="flold">Alert feed not updating</span>':'')}
function mapSlide(){return {h:'Flood Map',sub:head(),raw:true,flush:true,body:`<div class="flmap"><div class="flm"></div><div class="flk"><h3>Places known to flood</h3>
  <ol>${ROADS.map((r,i)=>`<li><b>${i+1}</b><span>${esc(r[0])}</span></li>`).join('')}</ol><p class="flw">Pins do not mean a road is flooded or closed now.</p>
  <div class="fll"><span><i style="background:#0097c4"></i>FEMA mapped flood zones</span><span><i class="ln" style="border-color:#111"></i>First-due area</span><span><i class="ln" style="border-color:#d32f2f"></i>Alert area edge</span><span class="flcl" hidden><i style="background:#111;border-radius:50%"></i>Current road closure or report (see Road Closures)</span><span class="flr">Radar loading</span></div><p class="flerr"></p></div></div>`}}
function creekSlide(){
  const z=gauge[gauge.length-1],T=trend();
  if(!z)return {h:'Pennypack Creek Level',sub:head(),raw:true,body:'<div class="empty">Creek gauge data is not available right now.</div>'};
  const old=Date.now()-z.t>OLD_MIN*60e3,W=1000,Ht=420,x0=62,x1=985,y0=14,y1=372,t1=z.t,t0=t1-24*36e5,P=gauge.filter(p=>p.t>=t0);
  let lo=Math.floor(Math.min(...P.map(p=>p.v))),hi=Math.ceil(Math.max(...P.map(p=>p.v)));if(hi-lo<2)hi=lo+2;
  const X=t=>x0+(t-t0)/(t1-t0)*(x1-x0),Y=v=>y1-(v-lo)/(hi-lo)*(y1-y0),st=Math.max(1,Math.ceil((hi-lo)/6));let g='';
  for(let v=lo;v<=hi;v+=st)g+=`<line x1="${x0}" x2="${x1}" y1="${Y(v)}" y2="${Y(v)}" class="gl"/><text x="${x0-10}" y="${Y(v)+8}" text-anchor="end">${v}</text>`;
  const h=new Date(t0);h.setMinutes(0,0,0);for(let t=+h;t<=t1;t+=36e5){const d=new Date(t);if(t>=t0&&d.getHours()%4===0)g+=`<text x="${X(t)}" y="${Ht-14}" text-anchor="middle">${String(d.getHours()).padStart(2,'0')}00</text>`}
  // break the line where readings are missing for more than 90 minutes
  const d=P.map((p,i)=>(i&&p.t-P[i-1].t<=90*60e3?'L':'M')+X(p.t).toFixed(1)+' '+Y(p.v).toFixed(1)).join('');
  const day0=P[0]?z.v-P[0].v:0;
  return {h:'Pennypack Creek Level',sub:head(),raw:true,body:`<div class="flc"><div class="fln"><div class="flv">${z.v.toFixed(1)}<small>ft</small></div>
    ${T&&!old?`<div class="flt ${T.k}">${T.k==='rising'?'▲ RISING':T.k==='falling'?'▼ FALLING':'● STEADY'}</div><div class="fld">${T.k==='steady'?'Little change in the last hour':(T.d>0?'Up ':'Down ')+Math.abs(T.d).toFixed(1)+' ft an hour'}</div>`:''}
    <div class="fld">${Math.abs(day0)<0.05?'About the same as':Math.abs(day0).toFixed(1)+' ft '+(day0>0?'higher':'lower')+' than'} 24 hours before</div>
    <div class="fla${old?' old':''}">${old?'OLD READING: ':'Reading at '}${hm(z.t)} ${day(z.t)}</div></div>
    <div class="flg"><svg viewBox="0 0 ${W} ${Ht}" role="img" aria-label="Creek level over 24 hours">${g}<path d="${d}" class="gp"/><circle cx="${X(z.t)}" cy="${Y(z.v)}" r="9" class="gd"/></svg><div class="fls">Feet at the Pine Road gauge, last 24 hours</div></div>
    <div class="flnote">Gauge is downstream. Local roads may flood first. <span>USGS provisional data</span></div></div>`}}

let lf=null;const leaf=()=>lf||(lf=new Promise((ok,no)=>{if(window.L)return ok();const c=document.createElement('link');c.rel='stylesheet';c.href='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.css';document.head.appendChild(c);
  const s=document.createElement('script');s.src='https://cdnjs.cloudflare.com/ajax/libs/leaflet/1.9.4/leaflet.min.js';s.onload=()=>ok();s.onerror=()=>{lf=null;s.remove();no(Error('leaflet'))};document.head.appendChild(s)}));
const towns=(L,m)=>TOWNS.forEach((t,j)=>L[j?'polyline':'polygon'](t.map(p=>[p[1],p[0]]),{color:'#111',weight:3,fill:false,interactive:false}).addTo(m));
async function mountMap(el){
  const box=el.querySelector('.flm');if(!box)return;const err=el.querySelector('.flerr'),bad=new Set(),fail=n=>{bad.add(n);err.textContent='Not available: '+[...bad].join(', ')};
  try{await leaf()}catch(e){box.innerHTML='<div class="empty">Map is not available right now.</div>';return}
  if(!box.isConnected)return;const L=window.L;
  const m=L.map(box,{zoomControl:false,dragging:false,scrollWheelZoom:false,doubleClickZoom:false,touchZoom:false,boxZoom:false,keyboard:false,zoomSnap:.1,fadeAnimation:false,zoomAnimation:false});
  m.fitBounds(BOX);
  L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png',{maxZoom:19,attribution:'&copy; OpenStreetMap · FEMA · NWS radar via Iowa Environmental Mesonet'}).on('tileerror',()=>fail('some street map tiles')).addTo(m);
  const E=[-75.105,40.095,-75.005,40.175];
  const fema=L.imageOverlay(`https://hazards.fema.gov/arcgis/rest/services/public/NFHL/MapServer/export?bbox=${E.join(',')}&bboxSR=4326&imageSR=3857&size=1000,1046&dpi=72&layers=show:28&transparent=true&format=png32&f=image`,[[E[1],E[0]],[E[3],E[2]]],{opacity:.85}).on('load',()=>{fema.ok=1}).on('error',()=>fail('FEMA flood zones')).addTo(m);
  setTimeout(()=>{if(box.isConnected&&!fema.ok)fail('FEMA flood zones')},15000);
  const FR=['m50m','m40m','m30m','m20m','m10m',''],rl=FR.map(f=>L.tileLayer(`https://mesonet.agron.iastate.edu/cache/tile.py/1.0.0/nexrad-n0q-900913${f?'-'+f:''}/{z}/{x}/{y}.png`,{opacity:0,maxNativeZoom:12,maxZoom:20,zIndex:5}).on('tileerror',()=>fail('radar')).addTo(m));
  const lab=el.querySelector('.flr');let i=FR.length-1;const show=()=>{rl.forEach((l,j)=>l.setOpacity(j===i?.22:0));lab.textContent=bad.has('radar')?'Radar not available':'Radar: '+(FR[i]?(+FR[i].slice(1,3))+' min ago':'now')};show();
  towns(L,m);
  if(!(sim&&sim.until>Date.now()))live().filter(a=>a.n>1&&a.geometry).forEach(a=>L.geoJSON(a.geometry,{interactive:false,style:{color:'#d32f2f',weight:5,fill:false}}).addTo(m));
  ROADS.forEach(r=>{if(r[3])L.polyline(r[3],{color:'#c62828',weight:9,opacity:.9,interactive:false}).addTo(m)});
  ROADS.forEach((r,j)=>L.marker([r[1],r[2]],{interactive:false,icon:L.divIcon({className:'flpin',html:String(j+1),iconSize:[38,38]})}).addTo(m));
  if(window.Roads&&Roads.show()){Roads.draw(L,m,false).then(()=>{const k=el.querySelector('.flcl');if(k)k.hidden=false}).catch(()=>{})}   // current closures from the Road Closures feed
  const tm=setInterval(()=>{if(!box.isConnected){clearInterval(tm);m.remove();return}i=(i+1)%FR.length;show()},1000);
  setTimeout(()=>{if(box.isConnected){m.invalidateSize();m.fitBounds(BOX)}},400);
}
const css=document.createElement('style');css.textContent=`
.flmap{display:grid;grid-template-columns:1fr 21vw;height:100%;container-type:size}.flm{height:100%;min-height:0;background:#dde3e8;z-index:0}
.flk{background:var(--panel);padding:2.56cqh 1.1vw;display:flex;flex-direction:column;gap:1.66cqh;overflow:hidden}.flk h3{margin:0;font:700 3.97cqh "Barlow Condensed"}
.flk ol{list-style:none;margin:0;padding:0;display:grid;gap:1.41cqh}.flk li{display:grid;grid-template-columns:5.38cqh 1fr;gap:.7vw;align-items:center;font:600 3.01cqh/1.15 Barlow}
.flk li b,.flpin{background:#c62828;color:#fff;border-radius:50%;display:grid;place-items:center;font:700 3.2cqh "Barlow Condensed"}.flk li b{width:5.38cqh;height:5.38cqh}/**/.flmap .leaflet-marker-icon.flpin{display:grid;border:3px solid #fff;box-shadow:0 1px 6px #0009;font:700 24px/1 "Barlow Condensed"}
.flw{margin:0;font:600 2.69cqh/1.25 Barlow;background:#ffd600;color:#111;padding:1.28cqh .7vw;border-radius:0.9cqh}.fll{display:grid;gap:0.9cqh;font:500 2.37cqh Barlow;color:var(--ink);margin-top:auto}.fll span{display:flex;align-items:center;gap:.6vw}
.fll i{width:3.33cqh;height:2.3cqh;flex:none;opacity:.75}.fll i.ln{height:0;border-top:0.64cqh solid;opacity:1}.flerr{margin:0;font:600 2.3cqh Barlow;color:#ff8a80}body.day .flerr{color:#b71c1c}
.flold{background:#d32f2f;color:#fff;padding:.2vh .6vw;border-radius:.5vh}
.flc{display:grid;grid-template-columns:23vw 1fr;grid-template-rows:1fr auto;gap:2vh 1.6vw;height:100%}.fln{background:var(--panel);border-radius:1vh;padding:2vh 1.3vw;display:flex;flex-direction:column;justify-content:center;gap:1.8vh}
.flv{font:700 17vh/0.9 "Barlow Condensed";font-variant-numeric:tabular-nums}.flv small{font-size:6vh;margin-left:.5vw;color:var(--mute)}.flt{font:700 5.4vh/1 "Barlow Condensed"}.fld{font:500 2.6vh/1.2 Barlow}.fla{font:600 2.3vh Barlow;color:var(--mute)}.fla.old{background:#d32f2f;color:#fff;padding:.8vh .7vw;border-radius:.6vh}
.flg{background:var(--panel);border-radius:1vh;padding:1.5vh 1vw;display:flex;flex-direction:column;min-height:0}.flg svg{flex:1;min-height:0;width:100%}.flg text{fill:var(--mute);font:600 22px Barlow}.gl{stroke:var(--line);stroke-width:1.5}.gp{fill:none;stroke:#2f80d8;stroke-width:6;stroke-linejoin:round}.gd{fill:#2f80d8}.fls{text-align:center;font:500 2.1vh Barlow;color:var(--mute)}
.flnote{grid-column:1/-1;font:600 2.5vh Barlow;background:#ffd600;color:#111;border-radius:.8vh;padding:1vh 1vw;display:flex;justify-content:space-between;gap:1vw}.flnote span{font-weight:500;font-size:1.9vh}
@media (max-width:820px),(orientation:portrait){.flmap,.flc{grid-template-columns:1fr;grid-template-rows:auto;height:auto;container-type:normal}.flm{height:55vh}.flk,.fln{padding:12px;gap:10px}.flk h3{font-size:20px}.flk li{font-size:16px;grid-template-columns:28px 1fr;gap:8px}.flk li b{width:28px;height:28px;font-size:17px}.flw,.flnote{font-size:15px;padding:8px 10px;display:block}.fll,.flerr{font-size:14px}.flv{font-size:84px}.flv small{font-size:30px}.flt{font-size:32px}.fld,.fla,.fls,.flnote span{font-size:15px}}`;
document.head.appendChild(css);

window.Flood={leaf,towns,
  start(f){cb=f||cb;loadAlerts();loadGauge();setInterval(loadAlerts,60e3);setInterval(loadGauge,5*60e3);setInterval(changed,5e3)},
  level,slide:k=>k==='creek'?creekSlide():mapSlide(),
  mount(k,el){if(k==='floodmap')mountMap(el).catch(e=>console.warn('flood map',e))},
  show(k){const l=level();return k==='creek'?(l==='watch'||l==='warning'):(l==='watch'||l==='warning'||l==='flash')},   // map: watch too (Fred, 12/28)
  // warning: both slides come around after every 3 other slides; flash flood: only the map
  arrange(o){const l=level(),F=['floodmap','creek'].filter(k=>o.includes(k));if(l==='flash'&&F.includes('floodmap'))return ['floodmap'];if(l!=='warning'||!F.length)return o;
    const R=o.filter(k=>!F.includes(k)),out=[...F];R.forEach((k,i)=>{out.push(k);if((i+1)%3===0&&i<R.length-1)out.push(...F)});return out},
  test(l){const n=LV.indexOf(l);sim={n,event:['','Flood Watch','Flood Warning','Flash Flood Warning'][n],ends:new Date(Date.now()+2*60e3).toISOString(),until:Date.now()+2*60e3};last='';changed()}
};
})();
