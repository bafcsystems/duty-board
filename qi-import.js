/* QI import rules (2026-12-16, Fred). Reads the two ESO reports and works out which calls need review and why.
   Same rules as the first QI page, plus ESO's own wording for intubation, MCI, STEMI alert and consult not made (12/16). Runs in the browser (qi.html) and in Node, so a scheduled upload uses the same code.
   QIImport.build(opRows, clRows, {known, sealed, rate, prev, random}) -> {cases, seen, stats, log, dates}
     known  {incident: true if already in the queue, false if counted but not picked}
     prev   totals already saved for the period, so the 20 percent sample is measured over the whole period, not each upload */
(function(root){
'use strict';
function parseCSV(text) {
  const lines = text.replace(/\r\n/g,'\n').replace(/\r/g,'\n').split('\n');
  if (!lines.length) return [];
  function parseLine(line) {
    const result = []; let cur = ''; let inQ = false;
    for (let i = 0; i < line.length; i++) {
      const c = line[i];
      if (c === '"') { inQ = !inQ; }
      else if (c === ',' && !inQ) { result.push(cur.trim()); cur = ''; }
      else { cur += c; }
    }
    result.push(cur.trim());
    return result;
  }
  const headers = parseLine(lines[0]);
  const rows = [];
  for (let i = 1; i < lines.length; i++) {
    if (!lines[i].trim()) continue;
    const vals = parseLine(lines[i]);
    if (vals.every(v => !v)) continue;
    const obj = {};
    headers.forEach((h,idx) => { const v = vals[idx] || ''; obj[h] = /^n[\\\/]a$/i.test(v) ? '' : v; });   // ESO shows empty fields as N\\A
    if (obj['Incident Number']) obj['Incident Number'] = obj['Incident Number'].replace(/[^A-Za-z0-9._\-]+/g, '-').slice(0, 40);   // standbys are entered as words, dates and slashes
    rows.push(obj);
  }
  return rows;
}
function build(opRows, clRows, o) {
  o = o || {}; const known = o.known || {}, sealed = o.sealed || [], prev = o.prev || {}, random = o.random || Math.random;
  const log = []; function logLine(s) { log.push(s); }
  const clinIndex = {};
  clRows.forEach(function(r) {
    const id = (r['Incident Number']||'').trim();
    if (!id) return;
    if (!clinIndex[id]) clinIndex[id] = { impressions:[], treatments:[], ls_transport:'', ls_response:'', disposition:'', injury:'', mass_casualty:false, dest_type:'' };
    const ci = clinIndex[id];
    if (r['Primary Impression'] && r['Primary Impression'].trim())   ci.impressions.push(r['Primary Impression'].trim());
    if (r['Secondary Impression'] && r['Secondary Impression'].trim()) ci.impressions.push(r['Secondary Impression'].trim());
    if (r['Treatment Name'] && r['Treatment Name'].trim())            ci.treatments.push(r['Treatment Name'].trim());
    if (r['Transport Mode Lights & Sirens Use'] && r['Transport Mode Lights & Sirens Use'].trim()) ci.ls_transport = r['Transport Mode Lights & Sirens Use'].trim();
    if (r['Response Mode Lights & Sirens Use'] && r['Response Mode Lights & Sirens Use'].trim())   ci.ls_response  = r['Response Mode Lights & Sirens Use'].trim();
    if (r['Transport Disposition'] && r['Transport Disposition'].trim() && !ci.disposition)        ci.disposition  = r['Transport Disposition'].trim();
    if (r['Injury Exposure or Death'] && r['Injury Exposure or Death'].trim() && !ci.injury)       ci.injury       = r['Injury Exposure or Death'].trim();
    if (/^true$/i.test(r['Mass Casualty'])) ci.mass_casualty = true;
    if (r['Destination Location Type'] && r['Destination Location Type'].trim() && !ci.dest_type) ci.dest_type = r['Destination Location Type'].trim();
  });

  const covered = {}; Object.keys(clinIndex).forEach(function(k){ covered[k] = 1; });
  const clinCoverage = Object.keys(clinIndex).length;
  logLine('Clinical index: ' + clinCoverage + ' incidents from clinical CSV');

  // ── Build operational index — chunk in batches of 200 ────────────────────
  logLine('Building operational index from ' + opRows.length + ' rows...');
  const opIndex = {};
  const crewIndex = {};
  const CHUNK = 200;
  for (var i = 0; i < opRows.length; i += CHUNK) {
    var chunk = opRows.slice(i, i + CHUNK);
    chunk.forEach(function(r) {
      const id = (r['Incident Number']||'').trim();
      if (!id) return;
      if (!opIndex[id]) { opIndex[id] = r; crewIndex[id] = []; }
      const crew = (r['Crew Last Name']||'').trim();
      if (crew && !crewIndex[id].includes(crew)) crewIndex[id].push(crew);
      // Read L&S from operational if present — always create clinIndex entry
      const lsT  = (r['Transport Mode Lights & Sirens Use']||'').trim();
      const lsR  = (r['Response Mode Lights & Sirens Use']||'').trim();
      const disp = (r['Transport Disposition']||'').trim();
      const imp1 = (r['Primary Impression']||'').trim();
      const imp2 = (r['Secondary Impression']||'').trim();
      const mc   = r['Mass Casualty'];
      const destT2 = (r['Destination Location Type']||'').trim();
      if (!clinIndex[id]) clinIndex[id] = { impressions:[], treatments:[], ls_transport:'', ls_response:'', disposition:'', injury:'', mass_casualty:false, dest_type:'' };
      const ciOp = clinIndex[id];
      if (lsT) ciOp.ls_transport = lsT;
      if (lsR) ciOp.ls_response  = lsR;
      if (disp && !ciOp.disposition) ciOp.disposition = disp;
      if (imp1 && !ciOp.impressions.includes(imp1)) ciOp.impressions.push(imp1);
      if (imp2 && !ciOp.impressions.includes(imp2)) ciOp.impressions.push(imp2);
      if (/^true$/i.test(mc)) ciOp.mass_casualty = true;
      if (destT2 && !ciOp.dest_type) ciOp.dest_type = destT2;
    });
  }
  logLine('Operational index: ' + Object.keys(opIndex).length + ' unique incidents');

  const coveragePct = Object.keys(opIndex).length > 0 ? Math.round(clinCoverage / Object.keys(opIndex).length * 100) : 0;
  if (coveragePct < 50) {
    logLine('⚠ WARNING: Clinical CSV covers only ' + coveragePct + '% of incidents. L&S counts may be understated.');
    logLine('  Fix: In ESO, configure the Clinical report to include all incidents, not just those with treatments.');
  }

  // ── Parse dates ───────────────────────────────────────────────────────────
  function parseTs(s) {
    if (!s || s.trim() === '') return null;
    const d = new Date(s);
    return isNaN(d.getTime()) ? null : d;
  }
  function secsBetween(a, b) {
    if (!a || !b) return null;
    return Math.round((b - a) / 1000);
  }

  // ── Detect triggers ───────────────────────────────────────────────────────
  function detectTriggers(id, op, ci) {
    const triggers = new Set();
    const emd = (op['EMD Complaint'] || op['EMD Complaint.1'] || '').trim();
    const los  = (op['Level of Service'] || op['Level of Service.1'] || '').trim();
    const impressions = (ci ? ci.impressions : []).map(function(s){ return (s||'').toLowerCase(); });
    const treatments  = (ci ? ci.treatments  : []).map(function(s){ return (s||'').toLowerCase(); });
    const disposition = (ci ? ci.disposition : '').toLowerCase();
    const injury      = (ci ? ci.injury      : '').toLowerCase();

    if (/cardiac arrest/i.test(emd)) triggers.add('Cardiac Arrest');
    if (/stroke|cva/i.test(emd))     triggers.add('Stroke Alert');

    impressions.forEach(function(imp) {
      if (/cardiac arrest|traumatic arrest/i.test(imp)) triggers.add('Cardiac Arrest');
      if (/stemi|st elevation myocardial/i.test(imp))   triggers.add('STEMI Alert');
      if (/stroke|cva|cerebrovascular/i.test(imp))      triggers.add('Stroke Alert');
      if (/obvious death|doa|deceased|patient death/i.test(imp)) triggers.add('Patient Death');
      if (/trauma|traumatic injury/i.test(imp) && ci && /regional specialty|trauma/i.test(ci.dest_type||'')) triggers.add('Category 1/2 Trauma');
    });

    treatments.forEach(function(tx) {
      if (/endotracheal|(oro|naso)?tracheal intubation|eti verification|laryngoscopy|\bett\b|supraglottic|sga|king lt|lma|surgical airway/i.test(tx)) triggers.add('Advanced Airway');
      if (/ketamine/i.test(tx))              triggers.add('Ketamine Administration');
      if (/cardioversion|defibrillat|tcp|transcutaneous pacing/i.test(tx)) triggers.add('Electrical Therapy');
      if (/ceftriaxone|azithromycin|vancomycin|antibiotic/i.test(tx))      triggers.add('Antibiotic Administration');
      if (/stemi alert/i.test(tx)) triggers.add('STEMI Alert');
      if (/stroke alert/i.test(tx)) triggers.add('Stroke Alert');
      if (/consult.*order denied|order denied|consult.*not made/i.test(tx)) triggers.add('Medical Command Contact \u2014 Order Denied or Not Completed');
      if (/restraint/i.test(tx))             triggers.add('Physical Restraint');
    });

    if (/refused transport/i.test(disposition))        triggers.add('Patient Refusal');
    if (/treat and release|no transport/i.test(disposition)) triggers.add('Treat & Release');
    if (/death|deceased/i.test(injury))                triggers.add('Patient Death');
    if (/needle stick|staff injur/i.test(injury))      triggers.add('Staff Injury or Equipment Damage');
    if (/patient injur/i.test(injury))                 triggers.add('Patient Injury During Care');
    if (ci && ci.mass_casualty)                        triggers.add('MCI');
    if (ci && /air|helicopter|flight/i.test(ci.dest_type||'')) triggers.add('Aeromedical Transport');
    if (ci && ci.ls_transport && !/no lights/i.test(ci.ls_transport)) triggers.add('L&S Transport');

    // Scene time: (Time in At Destination - Time in At Patient) - Transport Time
    // This correctly measures At Patient to departing scene (transport time subtracted).
    // The ESO pre-calculated field is wrong for multi-crew incidents (multiplies by crew count).
    var sceneSec = null;
    try {
      var tAP = op['Time in At Patient'] ? new Date(op['Time in At Patient']) : null;
      var tAD = op['Time in At Destination'] ? new Date(op['Time in At Destination']) : null;
      var transRaw = (op['Transport Time']||'').toString().replace(/,/g,'').trim();
      var transSec = transRaw ? parseInt(transRaw) : 0;
      if (tAP && tAD && !isNaN(tAP.getTime()) && !isNaN(tAD.getTime()) && tAD > tAP) {
        sceneSec = Math.round((tAD - tAP) / 1000) - transSec;
        if (sceneSec < 0) sceneSec = 0;
      }
    } catch(e) {}
    const isCardiacArrest = /cardiac arrest/i.test(emd) || impressions.some(function(i){ return /cardiac arrest|traumatic arrest/i.test(i); });
    if (sceneSec && sceneSec > 1800 && !isCardiacArrest) triggers.add('On-Scene Time >30 min');

    const tDispatch = parseTs(op['Time in Dispatched']);
    const tOnScene  = parseTs(op['Time in On Scene']);
    const respSec   = secsBetween(tDispatch, tOnScene);
    if (respSec && respSec > 900) triggers.add('Response Time >15 min');

    if (/advanced life support/i.test(los) && ci && /basic life support/i.test(ci.disposition||'')) triggers.add('ALS Downgrade to BLS \u2014 Not Per Protocol');

    return Array.from(triggers);
  }

  // ── Patient contact (Fred, 12/16/26: a mandatory reason is always reviewed; otherwise no patient contact = do not review) ──
  // Contact = at-patient time, a transport or refusal, arrival at a destination, or patient care charted. Comments alone do not count.
  function given(v) { v = (v || '').trim(); return !!v && !/^N[\\/]A$/i.test(v); }
  function hadContact(op, ci) {
    if (given(op['Time in At Patient']) || given(op['Time in At Destination'])) return true;
    if (!ci) return false;
    if (/^transport|refused/i.test(ci.disposition || '')) return true;
    if (ci.impressions.some(function(v){ return given(v) && !/no complaints/i.test(v); })) return true;
    return ci.treatments.some(function(v){ return given(v) && !/^general comments$/i.test(v.trim()); });
  }
  var noContact = 0;
  // ── Build allCases — chunk in batches of 100 ──────────────────────────────
  logLine('Building case list from ' + Object.keys(opIndex).length + ' incidents...');
  const ALL_IDS = Object.keys(opIndex);
  const MANDATORY_TRIGGERS = new Set(['Cardiac Arrest','Advanced Airway','Ketamine Administration','Electrical Therapy','Physical Restraint','Aeromedical Transport','Patient Death','Patient Injury During Care','MCI','Medical Command Contact \u2014 Order Denied or Not Completed','Staff Injury or Equipment Damage','STEMI Alert','Stroke Alert','Antibiotic Administration','L&S Transport','ALS Downgrade to BLS \u2014 Not Per Protocol','Treat & Release','Patient Refusal','Category 1/2 Trauma','Response Time >15 min','On-Scene Time >30 min']);

  const allCases = [];
  for (var ai = 0; ai < ALL_IDS.length; ai += CHUNK) {
    var idChunk = ALL_IDS.slice(ai, ai + CHUNK);
    idChunk.forEach(function(id) {
      const op = opIndex[id];
      const ci = clinIndex[id] || null;
      const crew = crewIndex[id] || [];
      const los  = (op['Level of Service'] || op['Level of Service.1'] || '').trim();
      const triggers = detectTriggers(id, op, ci);
      const contact = hadContact(op, ci);
      const is_mandatory = triggers.some(function(t){ return MANDATORY_TRIGGERS.has(t); });
      if (!contact && !is_mandatory) noContact++;
      const tDispatch = parseTs(op['Time in Dispatched']);
      const dateStr = tDispatch ? (tDispatch.getMonth()+1).toString().padStart(2,'0') + '/' + tDispatch.getDate().toString().padStart(2,'0') + '/' + tDispatch.getFullYear() : '';
      // Scene time for display — same calculation as trigger detection
      var sceneSecDisp = null;
      try {
        var tAP2 = op['Time in At Patient'] ? new Date(op['Time in At Patient']) : null;
        var tAD2 = op['Time in At Destination'] ? new Date(op['Time in At Destination']) : null;
        var transRaw2 = (op['Transport Time']||'').toString().replace(/,/g,'').trim();
        var transSec2 = transRaw2 ? parseInt(transRaw2) : 0;
        if (tAP2 && tAD2 && !isNaN(tAP2.getTime()) && !isNaN(tAD2.getTime()) && tAD2 > tAP2) {
          sceneSecDisp = Math.round((tAD2 - tAP2) / 1000) - transSec2;
          if (sceneSecDisp < 0) sceneSecDisp = 0;
        }
      } catch(e) {}
      allCases.push({
        id: id, date: dateStr,
        lead: (op['Lead Provider Last Name']||'').trim(),
        crew: crew, los: los,
        emd: (op['EMD Complaint'] || op['EMD Complaint.1'] || '').trim(),
        impression: ci ? (ci.impressions[0]||'') : '',
        impression2: ci ? (ci.impressions[1]||'') : '',
        disposition: ci ? (ci.disposition||'') : '',
        treatments: ci ? ci.treatments.filter(function(v,i,a){ return a.indexOf(v)===i; }) : [],
        triggers: triggers, is_mandatory: is_mandatory, is_flagged: is_mandatory, contact: contact,
        shift: (op['Shift']||'').trim(),
        ls_transport: ci ? (ci.ls_transport||'') : '',
        ls_response:  ci ? (ci.ls_response||'') : '',
        scene_time_sec: sceneSecDisp, delays: {}, injury: ci ? (ci.injury||'') : '',
        assigned_to: '',
      });
    });
  }
  logLine('Cases built: ' + allCases.length + ' total incidents');

  // ── New calls only ────────────────────────────────────────────────────────
  function iso(d) { const p = d.split('/'); return p.length === 3 ? p[2] + '-' + p[0] + '-' + p[1] : ''; }
  const fresh = [], late = [], dates = [];
  let had = 0;
  allCases.forEach(function(c) {
    const d = iso(c.date); if (d) dates.push(d);
    const counted = c.id in known || sealed.some(function(s) { return d && d >= s[0] && d <= s[1]; });
    if (!counted) fresh.push(c);
    else { had++; if (known[c.id] !== true && c.is_mandatory) late.push(c); }   // chart finished later and now has a mandatory trigger
  });
  if (had) logLine(had + ' incidents were already counted' + (late.length ? '; ' + late.length + ' of them now need review' : ''));
  // ── Pick the cases ────────────────────────────────────────────────────────
  const mandatory = fresh.filter(function(c){ return c.is_mandatory; });
  const als_pool  = fresh.filter(function(c){ return !c.is_mandatory && c.contact && /advanced life support/i.test(c.los); });
  const bls_pool  = fresh.filter(function(c){ return !c.is_mandatory && c.contact && /basic life support/i.test(c.los); });
  const rate = Math.max(20, parseInt(o.rate) || 20) / 100;   // policy minimum 20%
  function shuffle(arr) { for(var si=arr.length-1;si>0;si--){ var sj=Math.floor(random()*(si+1)); var tmp=arr[si]; arr[si]=arr[sj]; arr[sj]=tmp; } return arr; }
  function need(pool, poolBefore, pickedBefore) {
    if (!pool.length) return 0;
    const want = Math.max(1, Math.round((pool.length + poolBefore) * rate)) - pickedBefore;
    return Math.min(pool.length, Math.max(0, want)); }
  const rand_als = shuffle(als_pool.slice()).slice(0, need(als_pool, prev.rand_als_pool||0, prev.rand_als||0));
  const rand_bls = shuffle(bls_pool.slice()).slice(0, need(bls_pool, prev.rand_bls_pool||0, prev.rand_bls||0));
  rand_als.forEach(function(c){ c.triggers.push('Random Sample ALS'); c.is_flagged = true; });
  rand_bls.forEach(function(c){ c.triggers.push('Random Sample BLS'); c.is_flagged = true; });
  logLine(noContact + ' calls had no patient contact and no mandatory reason, so they are not reviewed');
  const queue = mandatory.concat(late, rand_als, rand_bls);
  logLine('Queue: ' + (mandatory.length + late.length) + ' mandatory + ' + rand_als.length + ' ALS random + ' + rand_bls.length + ' BLS random = ' + queue.length + ' total');
  // ── Which group reviews it (people are chosen in the database) ────────────
  const AUTO_ESC_TRIGGERS = new Set(['Ketamine Administration','Physical Restraint','Aeromedical Transport','Patient Death','Patient Injury During Care','MCI','Medical Command Contact \u2014 Order Denied or Not Completed','Staff Injury or Equipment Damage']);
  const ALS_TRIGGERS_IMPLIED = new Set(['Cardiac Arrest','STEMI Alert','Stroke Alert','Advanced Airway','Ketamine Administration','Electrical Therapy','Antibiotic Administration','Aeromedical Transport','Physical Restraint']);
  queue.forEach(function(c) {
    const only = c.triggers.length === 1 && (c.triggers[0] === 'Response Time >15 min' || c.triggers[0] === 'On-Scene Time >30 min');
    c.auto_escalated = only || c.triggers.some(function(t){ return AUTO_ESC_TRIGGERS.has(t); });
    c.pool = c.auto_escalated ? 'coord' : /advanced life support/i.test(c.los) || c.triggers.some(function(t){ return ALS_TRIGGERS_IMPLIED.has(t); }) ? 'als' : 'bls';
    delete c.assigned_to; delete c.delays; delete c.impression2; delete c.contact;
  });
  // ── Totals for the new calls ──────────────────────────────────────────────
  const trig_counts = {}; queue.forEach(function(c){ c.triggers.forEach(function(t){ trig_counts[t]=(trig_counts[t]||0)+1; }); });
  const provMap = {};
  fresh.forEach(function(c) {
    if (!c.lead) return;
    const p = provMap[c.lead] = provMap[c.lead] || { total:0, als:0, bls:0, ls_t:0 };
    p.total++; if (/advanced life support/i.test(c.los)) p.als++; if (/basic life support/i.test(c.los)) p.bls++; if (c.triggers.includes('L&S Transport')) p.ls_t++;
  });
  const als_total = fresh.filter(function(c){ return /advanced life support/i.test(c.los); }).length, bls_total = fresh.filter(function(c){ return /basic life support/i.test(c.los); }).length;
  const stats = { total: fresh.length, als: als_total, bls: bls_total, unknown_los: fresh.length - als_total - bls_total,
    mandatory: mandatory.length + late.length, flagged: queue.length, rand_als: rand_als.length, rand_bls: rand_bls.length, rand_als_pool: als_pool.length, rand_bls_pool: bls_pool.length,
    review_total: queue.length, clin_coverage: fresh.filter(function(c){ return c.id in covered; }).length,
    ls_response: fresh.filter(function(c){ return c.ls_response && !/no lights/i.test(c.ls_response); }).length,
    ls_transport: fresh.filter(function(c){ return c.triggers.includes('L&S Transport'); }).length, trigger_counts: trig_counts, prov_stats: provMap };
  const picked = {}; queue.forEach(function(c){ picked[c.id] = 1; });
  dates.sort();
  return { cases: queue, seen: fresh.filter(function(c){ return !picked[c.id]; }).map(function(c){ return c.id; }), stats: stats, log: log, dates: dates.length ? [dates[0], dates[dates.length-1]] : null, incidents: ALL_IDS, no_contact: noContact };
}
const api = { parseCSV: parseCSV, build: build };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.QIImport = api;
})(typeof window !== 'undefined' ? window : globalThis);
