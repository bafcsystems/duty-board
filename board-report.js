/* BAFC Connect: Board report and call natures report (2026-12-15). One layout for both places that use it:
 *   - Admin > Statistics ("Generate Board report", "Call natures")  -> board-report.js on the Connect site
 *   - the email on the 2nd (Apps Script on systems@)                 -> the same code in BoardReport.gs
 * Layout uses plain tables on purpose: Google's PDF maker ignores modern page layout.
 * Data: board_report_data() / stats_natures() (sql/53). Change the rules there, the look here, then update both copies. */
var BoardReport = (function () {
  var EMB = 'data:image/jpeg;base64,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';
  var MON = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  var EMS = '#1d4ed8', EMSL = '#93b4f5', FIRE = '#c2410c', FIREL = '#f0b08f';
  function esc(s) { return String(s === null || s === undefined ? '' : s).replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;'); }
  function num(n) { return String(Math.round(n || 0)).replace(/\B(?=(\d{3})+(?!\d))/g, ','); }
  function pct(n, d) { return d ? Math.round(100 * n / d) + '%' : ''; }
  function grow(a, b) {   // change from a to b
    if (a === b) return '0%'; if (!a) return 'n/a';
    var p = 100 * (b - a) / a, t = Math.abs(p) >= 10 ? Math.round(p) : Math.round(p * 10) / 10;
    return (p > 0 ? '+' : '') + t + '%';
  }
  var CSS = '@page{size:letter;margin:0.4in}*{box-sizing:border-box}body{margin:0;font-family:Arial,"Liberation Sans",sans-serif;color:#191919;font-size:11.5px;line-height:1.35;-webkit-print-color-adjust:exact;print-color-adjust:exact}' +
    'table{border-collapse:collapse;width:100%}td,th{vertical-align:top;text-align:left;padding:0;font-weight:normal}' +
    '.sec>tbody>tr>td{padding:0 1.5px}.sec{page-break-after:always}.last{page-break-after:auto}.sec>thead{display:table-header-group}' +
    '.bd{background:#050b16;color:#fff}.bd td{vertical-align:middle;padding:3px 10px}' +
    'h1{font-size:20px;margin:11px 0 0}.sub{color:#555;margin:2px 0 11px}h2{font-size:14.5px;margin:13px 0 3px}.x{color:#555;margin:0 0 6px}' +
    '.box{border:1px solid #d5d8dd;padding:9px 11px}.gap{padding-top:9px}h3{margin:0 0 6px;font-size:12.5px}' +
    '.li td{height:19px;vertical-align:middle;line-height:1.15}.li .n{text-align:right;color:#555;white-space:nowrap}' +
    '.d th{background:#eef0f3;font-weight:bold;font-size:11px}.d td,.d th{padding:5px 6px;border-bottom:1px solid #dcdfe3}.d tr{page-break-inside:avoid}.need{background:#fff4c2}' +
    '.r td,.r th{text-align:right}.r td.a,.r th.a{text-align:left}' +
    '.s td{padding:3px 6px}.k td,.k th{font-size:9.8px;padding:3.6px 2px;border-bottom:1px solid #eceef0;line-height:1.1;text-align:center}.k .a{text-align:left}.k th{font-weight:bold;border-bottom:1.5px solid #191919}.k .y{font-weight:bold;background:#f3f4f6}.k .h td{font-weight:bold;padding-top:9px;font-size:10.5px;border-bottom:1px solid #999;text-align:left}' +
    '.f{color:#555;font-size:9.8px;line-height:1.4;margin-top:9px}';

  function header() {
    return '<table class="bd"><tr><td style="width:56px;padding-right:0"><img src="' + EMB + '" width="46" height="44" alt=""></td>' +
      '<td><span style="font-size:20px;font-weight:bold;font-style:italic">CONNECT</span><br><span style="font-size:9.8px;font-weight:bold;color:#d5dae2">Bryn Athyn Fire Company</span></td>' +
      '<td style="text-align:right;font-size:10.5px;font-style:italic;color:#e6e9ee">Coordinated Operations, Notifications,<br>Navigation &amp; Emergency Communications Tool</td></tr>' +
      '<tr><td colspan="3" style="background:#d81e26;height:3px;padding:0;font-size:1px;line-height:1px">&nbsp;</td></tr></table>';
  }
  function section(title, sub, body, last) {
    return '<table class="sec' + (last ? ' last' : '') + '"><thead><tr><td>' + header() + '</td></tr></thead><tbody><tr><td><h1>' + esc(title) + '</h1><div class="sub">' + esc(sub) + '</div>' + body + '</td></tr></tbody></table>';
  }
  function two(a, b) { return '<table class="gapt"><tr><td class="gap" style="width:49%">' + a + '</td><td style="width:2%"></td><td class="gap" style="width:49%">' + b + '</td></tr></table>'; }
  function box(t, b) { return '<div class="box"><h3>' + esc(t) + '</h3>' + b + '</div>'; }
  function tile(label, n, ytd, color) {
    return '<td style="width:23.5%;border:1px solid #d5d8dd;border-top:4px solid ' + color + ';padding:7px 11px"><span style="color:#555;font-weight:bold">' + label + '</span><br><span style="font-size:25px;font-weight:bold;line-height:1.25">' + num(n) + '</span><br><span style="color:#555;font-size:11px">' + num(ytd) + ' year to date</span></td>';
  }
  function hbar(w, color) { return '<table style="width:' + Math.max(2, Math.round(w)) + '%"><tr><td style="background:' + color + ';height:11px;font-size:1px;line-height:1px">&nbsp;</td></tr></table>'; }
  function list(rows, total, color) {   // [[name, n], ...]
    if (!rows.length) return '<div class="x">None.</div>';
    var mx = Math.max.apply(null, rows.map(function (r) { return r[1]; })) || 1;
    return '<table class="li">' + rows.map(function (r) {
      return '<tr><td style="width:46%;padding-right:6px">' + esc(r[0]) + '</td><td style="width:33%">' + hbar(100 * r[1] / mx, color) + '</td><td class="n"><b style="color:#191919">' + num(r[1]) + '</b>&nbsp;&nbsp;' + pct(r[1], total) + '</td></tr>';
    }).join('') + '</table>';
  }
  function top5(rows) { if (rows.length <= 5) return rows; var cut = rows[4][1]; return rows.filter(function (r) { return r[1] >= cut; }); }   // everyone tied for fifth
  function vbars(series, colors, H, labels, under) {   // series: [[..],[..]] side by side per month
    var mx = Math.max.apply(null, [1].concat.apply([1], series)), n = series[0].length, out = '', i, s;
    var w = Math.floor(100 / Math.max(n, 6));
    function bar(v, c, show) {
      var h = Math.round(H * v / mx);
      return '<td style="vertical-align:bottom;padding:0 1px;text-align:center;font-size:10px;height:' + (H + 14) + 'px">' + (show ? num(v) : '') +
        (h > 0 ? '<table><tr><td style="background:' + c + ';height:' + h + 'px;font-size:1px;line-height:1px">&nbsp;</td></tr></table>' : '') + '</td>';
    }
    for (i = 0; i < n; i++) {
      out += '<td style="width:' + w + '%;padding:0 2px"><table><tr>';
      for (s = 0; s < series.length; s++) out += bar(series[s][i], series.length === 1 && i < n - 1 ? colors[1] : colors[series.length === 1 ? 0 : s], series.length === 1);
      out += '</tr></table><div style="border-top:1px solid #aaa;text-align:center;font-size:10px;color:#555;padding-top:1px">' + labels[i].slice(0, 3) + (under ? '<br><span style="font-size:8.8px;color:#191919">' + under[i] + '</span>' : '') + '</div></td>';
    }
    if (n < 6) out += '<td></td>';
    return '<table><tr>' + out + '</tr></table>';
  }
  function table(cls, head, widths, rows) {
    return '<table class="d ' + cls + '"><thead><tr>' + head.map(function (h, i) { return '<th class="' + (i ? '' : 'a') + '" style="width:' + widths[i] + '%">' + esc(h) + '</th>'; }).join('') + '</tr></thead><tbody>' + rows.join('') + '</tbody></table>';
  }

  function summary(d, M, Y) {
    var c = function (k) { return d.counts[k] || [0, 0, 0, 0]; }, bm = d.by_month;
    var towns = ['Lower Moreland', 'Bryn Athyn', 'Abington', 'Upper Moreland', 'Other Montgomery County', 'Bucks County'].map(function (t) { return [t, c('town:' + t)[3]]; }).sort(function (a, b) { return b[1] - a[1]; });
    var b = '<table><tr>' + tile('EMS calls', c('ems')[1], c('ems')[3], EMS) + '<td style="width:2%"></td>' + tile('EMS transports', c('tx')[1], c('tx')[3], EMS) + '<td style="width:2%"></td>' +
      tile('EMS unavailable calls', c('un')[1], c('un')[3], EMS) + '<td style="width:2%"></td>' + tile('Fire dispatches', c('fire')[1], c('fire')[3], FIRE) + '</tr></table>';
    b += two(box('EMS calls by month', vbars([bm['ems' + Y]], [EMS, EMSL], 84, MON)), box('Fire dispatches by month', vbars([bm['fire' + Y]], [FIRE, FIREL], 84, MON)));
    b += two(box('Top five EMS natures, ' + M, list(top5(d.nat_month.ems), d.nat_month.ems_total, EMS)), box('Top five fire natures, ' + M, list(top5(d.nat_month.fire), d.nat_month.fire_total, FIRE)));
    b += two(box('Top five EMS natures, year to date', list(top5(d.nat_ytd.ems), d.nat_ytd.ems_total, EMS)), box('Top five fire natures, year to date', list(top5(d.nat_ytd.fire), d.nat_ytd.fire_total, FIRE)));
    b += two(box('Where the EMS calls were, year to date', list(towns, c('ems')[3], EMS)), box('EMS unavailable calls by month (first due)', vbars([bm['un' + Y]], [EMS, EMSL], 78, MON)));
    return b + '<div class="f">Natures are the county dispatch type, not what crews found. Percentages are of all EMS calls or all fire dispatches in the period, and everyone tied for fifth is listed. A call toned to both fire and EMS counts once on each side. ' +
      'EMS unavailable: calls in Lower Moreland or Bryn Athyn with no BAFC ambulance to handle them. Source: county Detailed Incident Reports. Built by BAFC Connect.</div>';
  }
  function yearOver(d, M, Y) {
    var H = ['', M.slice(0, 3) + ' ' + (Y - 1), M.slice(0, 3) + ' ' + Y, 'Change', 'YTD ' + (Y - 1), 'YTD ' + Y, 'Calls +/-', 'Growth'], W = [28, 10, 10, 10, 11, 11, 10, 10];
    var row = function (label, v) {
      var df = v[3] - v[2];
      return '<tr><td class="a">' + esc(label) + '</td><td>' + num(v[0]) + '</td><td>' + num(v[1]) + '</td><td>' + grow(v[0], v[1]) + '</td><td>' + num(v[2]) + '</td><td>' + num(v[3]) + '</td><td>' + (df > 0 ? '+' : df < 0 ? '-' : '') + num(Math.abs(df)) + '</td><td><b>' + grow(v[2], v[3]) + '</b></td></tr>';
    };
    var c = function (k) { return d.counts[k] || [0, 0, 0, 0]; }, bm = d.by_month, n = d.month;
    var big = function (side, k) {
      return Object.keys(d.counts).filter(function (x) { return x.indexOf('nat:' + side + ':') === 0; }).sort(function (a, b) { return (d.counts[b][2] + d.counts[b][3]) - (d.counts[a][2] + d.counts[a][3]); }).slice(0, k)
        .map(function (x) { return row(x.slice(5 + side.length) + (side === 'fire' ? ' (fire side)' : ''), d.counts[x]); });
    };
    var chart = function (t, k, col) {
      var a = bm[k + (Y - 1)], b = bm[k + Y], sq = function (x, y) { return '<span style="background:' + x + ';font-size:8px">&nbsp;&nbsp;&nbsp;</span> ' + y + '&nbsp;&nbsp;&nbsp;'; };
      return box(t, '<div style="color:#555;font-size:10px;margin:-3px 0 4px">' + sq(col[1], Y - 1) + sq(col[0], Y) + '</div>' + vbars([a, b], [col[1], col[0]], 62, MON, a.map(function (x, i) { return grow(x, b[i]); })));
    };
    var b = '<h2 style="margin-top:0">Overall</h2>' + table('r', H, W, [row('EMS calls', c('ems')), row('EMS transports', c('tx')), row('EMS unavailable calls', c('un')), row('Fire dispatches', c('fire')), row('Fire responses, 19-1 apparatus', c('fresp')), row('EMS Assist Self Dispatched', c('assist'))]);
    b += two(chart('EMS calls by month', 'ems', [EMS, EMSL]), chart('Fire dispatches by month', 'fire', [FIRE, FIREL]));
    b += '<h2>EMS calls by town</h2>' + table('r', H, W, ['Lower Moreland', 'Bryn Athyn', 'Abington', 'Upper Moreland', 'Other Montgomery County', 'Bucks County'].map(function (t) { return row(t, c('town:' + t)); }));
    b += '<h2>Largest natures</h2>' + table('r', H, W, big('ems', 3).concat(big('fire', 2)));
    return b + '<div class="f">Both years are counted with the same rules from the county Detailed Incident Reports. Percentages on small counts, such as unavailable calls or one month of fire dispatches, can swing widely.' +
      (n < 12 ? ' Full year ' + (Y - 1) + ': ' + num(d.prev_full.ems) + ' EMS calls and ' + num(d.prev_full.fire) + ' fire dispatches.' : '') + (Y === 2026 ? ' Early January 2025 is listed by the county under our old numbers (355 and Station 11) and is included.' : '') + '</div>';
  }
  // Board copy carries no patient-identifying detail: no street, hospital, or the nature/location of other calls (Fred 12/22, Charles)
  function town(w) { var m = String(w || '').match(/,\s*([A-Z]{2,5})\s*$/); return m ? m[1] : ''; }
  function clean(t) { return String(t || '').replace(/\s*\([^)]*\)/g, '').replace(/\s+at\s+[^,;.]+(,\s*[A-Z]{2,5}\b)?/g, '').replace(/,\s*to\s+[^,;.]+/gi, '').replace(/\s+([,;.])/g, '$1').replace(/\s{2,}/g, ' ').trim(); }
  function noteCell(r) { return r.note ? esc(clean(r.note)) : r.needs_note ? 'Needs a note' : ''; }
  function missed(d, kind) {
    var tr = function (cells, need) { return '<tr>' + cells.map(function (x, i) { return '<td class="' + (i === cells.length - 1 && need ? 'need' : '') + '">' + x + '</td>'; }).join('') + '</tr>'; };
    var plural = function (n, s) { return n + ' ' + s + (n === 1 ? '' : 's'); }, b = '';
    if (kind === 'ems') {
      var E = d.missed_ems, t = d.both;
      b = '<h2 style="margin-top:0">EMS: ' + plural(E.length, 'call') + ' in our first due with no BAFC ambulance on scene</h2><div class="x">Lower Moreland (LM) and Bryn Athyn (BA).</div>';
      b += E.length ? table('', ['Date and time', 'Call', 'Where we were', 'Covered by', 'Note'], [12, 20, 37, 16, 15], E.map(function (r) { return tr([esc(r.when), esc(r.call) + '<br>' + esc(town(r.where)), esc(clean(r.us)), esc(clean(r.covered)), noteCell(r)], r.needs_note); })) : '<div class="x">None this month.</div>';
      b += '<h2>Toned to both fire and EMS: ' + plural(t.scenes, 'scene') + '</h2><div class="x">Each counts once under fire and once under EMS. Our response is shown for each side.</div>';
      if (t.scenes) b += table('', ['Side', 'Toned', 'Responded', 'Did not respond'], [13, 12, 14, 61], [['Fire', t.fire_yes, t.fire_no], ['EMS', t.ems_yes, t.ems_no]].map(function (s) {
        return tr([s[0], t.scenes, s[1], s[2].length + (s[2].length ? ': ' + esc(s[2].map(function (x) { return String(x).split(' ')[0]; }).join(', ')) : '')]); }));
      return b + '<div class="f">Yellow means CAD cannot explain it, so a person adds the reason (staffing, out of service, training) in Connect. Scenes toned to both are matched by the same address within 30 minutes. Street names, hospitals and details of other calls are left off to protect patient privacy.</div>';
    }
    var AS = d.ems_assists || [];
    var F = d.missed_fire, pick = function (k) { return F.filter(function (r) { return k.indexOf(r.kind) >= 0; }); }, L = { recalled: 'Recalled before responding', fire_police: 'Fire police only', no_response: 'Did not respond', not_dispatched: 'No apparatus dispatched' };
    var tb = function (R, h) { return table('', ['Date and time', 'Call', 'Result', h], [13, 27, 17, 43], R.map(function (r) { return tr([esc(r.when), esc(r.call) + '<br>' + esc(town(r.where)), L[r.kind], esc(r.text) + (r.note ? '<br><b>Note:</b> ' + esc(clean(r.note)) : r.needs_note ? '<br><b>Needs a note.</b>' : '')], r.needs_note); })); };
    var rc = pick(['recalled']), fp = pick(['fire_police']), ot = pick(['no_response', 'not_dispatched']);
    b = '<h2 style="margin-top:0">Fire: ' + plural(rc.length, 'call') + ' recalled before responding</h2><div class="x">Our apparatus was toned but not en route when units were recalled or held. Wording in quotation marks is from CAD.</div>' + (rc.length ? tb(rc, 'CAD note') : '<div class="x">None this month.</div>');
    if (ot.length) b += '<h2>Fire: ' + plural(ot.length, 'other call') + ' with no 19-1 apparatus responding</h2><div class="x">CAD has no recall message for these.</div>' + tb(ot, 'What CAD shows');
    b += '<h2>Fire: ' + plural(fp.length, 'call') + ' with fire police only</h2><div class="x">Counted in the ' + num((d.counts.fire || [0, 0])[1]) + ' fire dispatches. No 19-1 apparatus was dispatched.</div>' + (fp.length ? tb(fp, 'Note') : '<div class="x">None this month.</div>');
    b += '<h2>EMS Assist Self Dispatched: ' + (AS.length ? plural(AS.length, 'call') : 'none this month') + '</h2><div class="x">' + (AS.length ? 'We did respond to these. ' : '') + ' A 19-1 apparatus put itself on an EMS call. Counted in fire dispatches and fire responses.</div>' +
      (AS.length ? table('', ['Date and time', 'Call', 'What CAD shows'], [17, 33, 50], AS.map(function (r) { return tr([esc(r.when), esc(r.call) + '<br>' + esc(town(r.where)), esc(clean(r.text))]); })) : '');
    return b + '<div class="f">Yellow means CAD gives no reason, so a person adds one in Connect. Street names, names and phone numbers are left off to protect patient privacy.</div>';
  }
  function kenRows(M) {   // same lines as the Excel version (admin.html boardReport)
    var R = [], g = function (o, k) { return (o || {})[k] || 0; };
    var L = function (label, f, of, kind) { var v = M.map(f), r = { label: label, v: v, y: v.reduce(function (a, b) { return a + b; }, 0), of: of, kind: kind }; R.push(r); return r; }, H = function (t) { R.push({ head: t }); };
    var P = function (label, a, b) { R.push({ label: label, v: a.v.map(function (x, i) { return b.v[i] ? x / b.v[i] : null; }), y: b.y ? a.y / b.y : null, kind: 'p' }); };
    H('Fire');
    var F = L('Total fire dispatches', function (z) { return z.fire.total; });
    [['LM', 'Lower Moreland'], ['BA', 'Bryn Athyn'], ['MONT', 'Other Montgomery County'], ['BUCKS', 'Bucks County']].forEach(function (t) { L(t[1], function (z) { return g(z.fire, t[0]); }, F); });
    L('ANC / church locations (included in Bryn Athyn)', function (z) { return g(z.fire, 'anc'); }, F);
    L('EMS Assist Self Dispatched (included in total)', function (z) { return g(z.fire, 'assist'); }, F);
    H('EMS');
    L('EMS calls (each event once)', function (z) { return z.ems_calls; });
    var D = L('EMS dispatches (2nd 319 ambulance on a call counts again)', function (z) { return z.dispatches; });
    L('Less: disregarded (tones and print)', function (z) { return z.disregarded; }, D); L('Less: cancelled before a 319 ambulance responded', function (z) { return z.cancelled_before; }, D); L('Less: no 319 ambulance assigned', function (z) { return z.scratch; }, D);
    L('EMS responses', function (z) { return z.dispatches - z.disregarded - z.cancelled_before - z.scratch; }, D); L('Cancelled en route', function (z) { return z.cancelled_enroute; }, D);
    L('Recalled before arriving', function (z) { return z.recalled_before; }, D); L('Arrived, no transport', function (z) { return z.arrived_no_tx; }, D); L('Ambulance hours committed', function (z) { return +z.hours; }, null, 'h');
    var T6 = [['LM', 'Lower Moreland'], ['BA', 'Bryn Athyn'], ['AB', 'Abington'], ['UM', 'Upper Moreland'], ['MONT', 'Other Montgomery County'], ['BUCKS', 'Bucks County']];
    H('Dispatches by municipality'); T6.forEach(function (t) { L(t[1], function (z) { return g(z.dt_disp, t[0]); }, D); });
    L('Lower Moreland and Bryn Athyn', function (z) { return g(z.dt_disp, 'LM') + g(z.dt_disp, 'BA'); }, D); L('Outside Lower Moreland and Bryn Athyn', function (z) { return z.dispatches - g(z.dt_disp, 'LM') - g(z.dt_disp, 'BA'); }, D);
    H('Transports');
    var T = L('Transports (total patients transported)', function (z) { return z.transports; }); P('Transports as a share of dispatches', T, D);
    T6.forEach(function (t) { L(t[1], function (z) { return g(z.tx, t[0]); }, T); });
    H('Transports by hospital');
    [['HRH', 'Holy Redeemer'], ['AMH', 'Abington'], ['JNS', 'Jeanes'], ['JTH', 'Jefferson Torresdale (Aria)'], ['SMMC', 'St. Mary'], ['OTHER', 'Other'], ['NR', 'Not recorded in CAD']].forEach(function (t) { L(t[1], function (z) { return g(z.hosp, t[0]); }, T); });
    H('Availability and mutual aid');
    var U = L('BAFC unavailable (first due)', function (z) { return z.unavailable; }); P('Unavailable as a share of dispatches', U, D); L('Covering agency transported', function (z) { return z.unavailable_tx; }, U);
    var G = L('Mutual aid given (319 on scene outside LM/BA)', function (z) { return z.ma_given; }); L('319 transported', function (z) { return z.ma_given_tx; }, G);
    L('2nd ambulance dispatches', function (z) { return z.second.dispatched; }); L('2nd ambulance transported in LM/BA', function (z) { return z.second.tx_in; }); L('2nd ambulance transported outside LM/BA', function (z) { return z.second.tx_out; });
    L('2nd ambulance recalled or no transport', function (z) { return z.second.no_tx; }); L('3rd ambulance dispatches', function (z) { return z.second.third; }); L('3rd ambulance transported', function (z) { return z.second.third_tx; }); L('Calls needing 2 ambulances', function (z) { return z.needed_two; });
    H('Senior facilities and DUI');
    Object.keys(M[0].facilities || {}).forEach(function (f) { L(f, function (z) { return g(z.facilities, f); }); });
    L('DUI blood draws', function (z) { return z.dui; });
    return R;
  }
  function ken(d, Y, part) {
    var M = d.table, n = M.length, w = (100 - 33 - 6.5 - 5.5) / 12, i;
    var val = function (x, k) { return x === null || x === undefined ? '' : k === 'p' ? (100 * x).toFixed(1) + '%' : k === 'h' ? num(x) : num(x); };
    var h = '<table class="k"><thead><tr><th class="a" style="width:33%">' + Y + '</th>';
    for (i = 0; i < 12; i++) h += '<th style="width:' + w.toFixed(2) + '%">' + MON[i].slice(0, 3) + '</th>';
    h += '<th class="y" style="width:6.5%">YTD</th><th style="width:5.5%">%</th></tr></thead><tbody>';
    var on = true;
    kenRows(M).forEach(function (r) {
      if (r.head) on = (['Fire', 'EMS', 'Dispatches by municipality', 'Transports'].indexOf(r.head) >= 0) === (part === 1);
      if (!on) return;
      if (r.head) { h += '<tr class="h"><td colspan="15">' + esc(r.head) + '</td></tr>'; return; }
      h += '<tr><td class="a">' + esc(r.label) + '</td>';
      for (i = 0; i < 12; i++) h += '<td>' + (i < n ? val(r.v[i], r.kind) : '') + '</td>';
      h += '<td class="y">' + val(r.y, r.kind) + '</td><td>' + (r.of && r.of.y ? (100 * r.y / r.of.y).toFixed(1) + '%' : '') + '</td></tr>';
    });
    if (part === 1) return h + '</tbody></table>';
    return h + '</tbody></table><div class="f">Percent is of the total line above each group, year to date. 2nd ambulance: dispatched while another 319 ambulance was still assigned to an earlier call, counted even if recalled. Hours committed run from dispatch to back in service. ' +
      'The counting rules are on the next page. The Excel version is in Connect, Statistics.</div>';
  }
  // How we count: the one list of rules shown on the Board report and on Statistics. The public and Township reports use the
  // same rules in the same words (Fred 1/1/2027). Change a rule in the database, here, and in those reports together.
  function methods(Y) {
    return [
      ['Where the numbers come from', 'Montgomery County dispatch (CAD) reports. Calls missing from a county file are filled in from their CAD clear reports.'],
      ['EMS calls', 'Each EMS call dispatched to us counts once, even if two of our ambulances go. Canceled calls and calls another agency covered still count.'],
      ['EMS transports', 'Each patient trip to a hospital by one of our ambulances.'],
      ['EMS unavailable (no crew free)', 'A Lower Moreland or Bryn Athyn call where no ambulance crew of ours arrived, and another ambulance did or none of ours could be assigned.'],
      ['Second ambulance', 'One of our ambulances sent while another was still on an earlier call, counted even if it was then recalled.'],
      ['Fire dispatches', 'Every call dispatched to our fire station, including fire police calls and EMS calls our truck added itself to. A scene sent to both fire and EMS counts once on each side.'],
      ['Responded', 'At least one fire truck was logged on the road or on scene. Ambulances, fire police and officers in their own vehicles do not count as a truck.'],
      ['Recalled or canceled', 'Still counted as a call. Dispatch logged a recall or hold, or our trucks were released within 3 minutes without going on the road.'],
      ['When the clock starts', 'EMS: the first dispatch of one of our ambulances. Fire: the dispatch of Engine 19 or 19-1, whichever is first, for both stations.'],
      ['Turnout (dispatch to on the road)', 'First unit out. Every turnout counts, however slow, for both stations. Left out: under 5 seconds, when the unit was already moving as dispatch added it, and over 60 minutes, which is a logging error.'],
      ['Response time (dispatch to on scene)', 'First unit to arrive. Calls with no arrival time, or one over 60 minutes, are left out of the average.'],
      ['Call types', 'The reason 911 gave when it dispatched the call, not what crews found.']
    ].concat(Y === 2026 || Y === 2027 ? [['Corrections to 2026 records', 'Engine 19 did not run, so when the county shows it responding, it was our truck under the wrong number (35 shared calls). Tower 19 counts as ours on the 13 calls our crew staffed it. Our engine answered the August 28 alarm, which the county never logged. Four calls on December 31 came from clear reports.']] : []);
  }
  function methodsHtml(Y) {
    return '<table class="d"><thead><tr><th style="width:27%">What we report</th><th style="width:73%">How we count it</th></tr></thead><tbody>' + methods(Y).map(function (r) { return '<tr><td><b>' + esc(r[0]) + '</b></td><td>' + esc(r[1]) + '</td></tr>'; }).join('') + '</tbody></table>' +
      '<div class="f">The same rules are used for every month and year, on the Connect Statistics page, on the station displays, and in our public and Township reports.</div>';
  }
  function page(title, body, print) {
    return '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>' + esc(title) + '</title><style>' + CSS +
      (print ? '@media screen{html{background:#e7e9ec}body{width:8.5in;margin:0 auto 30px;padding:0.4in;background:#fff}.sec{margin-bottom:34px}.bar{position:sticky;top:0;margin:-0.4in -0.4in 0.3in;padding:10px 0.4in;background:#fff;border-bottom:1px solid #ccc;z-index:2}.bar button{font:bold 14px Arial;padding:9px 18px;background:#b3261e;color:#fff;border:0;border-radius:6px;cursor:pointer;margin-right:12px}}@media print{.bar{display:none}}' : '') +
      '</style></head><body>' + (print ? '<div class="bar"><button onclick="window.print()">Print or save as PDF</button>In the print window, choose &ldquo;Save as PDF&rdquo; to keep a copy.</div>' : '') + body + '</body></html>';
  }
  return {
    methods: methods,
    title: function (d) { return 'BAFC Fire and EMS Board Report ' + MON[d.month - 1] + ' ' + d.year; },
    needs: function (d) { return d.missed_ems.filter(function (r) { return r.needs_note; }).length + d.missed_fire.filter(function (r) { return r.needs_note; }).length; },
    html: function (d, print) {
      var M = MON[d.month - 1], Y = d.year, span = d.month === 1 ? 'January' : 'January through ' + M;
      return page(this.title(d),
        section('Bryn Athyn Fire Company: ' + M + ' ' + Y, 'Fire and EMS Board report, with ' + span + ' totals', summary(d, M, Y)) +
        (d.has_prev ? section('Year over year: ' + (Y - 1) + ' and ' + Y, M + ' against ' + M + ', and ' + span + ' (YTD) against the same months of ' + (Y - 1), yearOver(d, M, Y)) : '') +
        section('Calls we did not respond to: ' + M + ' ' + Y, 'EMS: where our crews were and what they were doing, from the county unit times', missed(d, 'ems')) +
        section('Fire calls we did not respond to, and EMS assists: ' + M + ' ' + Y, 'From the county unit times and CAD recall notes', missed(d, 'fire')) +
        section('Monthly statistics: ' + Y, 'Dispatches and transports, ' + span + ' ' + Y, ken(d, Y, 1)) +
        section('Monthly statistics: ' + Y, 'Hospitals, availability, mutual aid and facilities, ' + span + ' ' + Y, ken(d, Y, 2)) +
        section('How we count', 'The rules behind every number in this report', methodsHtml(Y), true), print);
    },
    naturesHtml: function (n, from, to, print) {
      var f = function (s) { var p = s.split('-'); return +p[1] + '/' + +p[2] + '/' + p[0]; }, W = [64, 18, 18];
      var t = function (rows, tot) { return table('r s', ['Nature', 'Calls', 'Percent'], W, rows.map(function (r) { return '<tr><td class="a">' + esc(r[0]) + '</td><td>' + num(r[1]) + '</td><td>' + (tot ? (100 * r[1] / tot < 0.1 ? '&lt;0.1' : (100 * r[1] / tot).toFixed(1)) + '%' : '') + '</td></tr>'; }).concat('<tr><td class="a"><b>Total</b></td><td><b>' + num(tot) + '</b></td><td></td></tr>')); };
      return page('BAFC Call Natures ' + from + ' to ' + to, section('Call natures', f(from) + ' to ' + f(to), two('<h2>EMS calls</h2>' + t(n.ems, n.ems_total), '<h2>Fire dispatches</h2>' + t(n.fire, n.fire_total)) +
        '<div class="f">Natures are the county dispatch type, not what crews found. A call toned to both fire and EMS counts once on each side. Source: county Detailed Incident Reports. Built by BAFC Connect.</div>', true), print);
    }
  };
})();
