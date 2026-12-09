
/* ============================== finder ============================== */
var LON0 = -90.30, LON1 = -89.65, LAT0 = 30.15, LAT1 = 30.68, MW = 1000, MH = 944, UPM = 25.8; // units per mile
function proj(lat, lon){ return [(lon - LON0) / (LON1 - LON0) * MW, (LAT1 - lat) / (LAT1 - LAT0) * MH]; }
function unproj(x, y){ return [LAT1 - y / MH * (LAT1 - LAT0), LON0 + x / MW * (LON1 - LON0)]; }
function miles(a, b, c, d){ var R = 3958.8, t = Math.PI / 180, dl = (c - a) * t, dn = (d - b) * t, x = Math.sin(dl / 2) * Math.sin(dl / 2) + Math.cos(a * t) * Math.cos(c * t) * Math.sin(dn / 2) * Math.sin(dn / 2); return 2 * R * Math.asin(Math.sqrt(x)); }
function path(pts){ return pts.map(function(p, i){ var q = proj(p[0], p[1]); return (i ? 'L' : 'M') + q[0].toFixed(1) + ' ' + q[1].toFixed(1); }).join(' '); }
var SHORE = [[30.335, -90.30], [30.352, -90.24], [30.362, -90.19], [30.368, -90.162], [30.366, -90.15], [30.362, -90.12], [30.358, -90.09], [30.352, -90.06], [30.345, -90.03], [30.33, -89.995], [30.305, -89.96],
  [30.285, -89.93], [30.262, -89.89], [30.24, -89.85], [30.225, -89.82], [30.215, -89.79], [30.2, -89.76], [30.18, -89.72], [30.165, -89.69], [30.155, -89.65]];
var PEARL = [[30.68, -89.73], [30.6, -89.712], [30.52, -89.695], [30.44, -89.705], [30.36, -89.69], [30.28, -89.678], [30.2, -89.668], [30.15, -89.662]];
var RIVERS = [[[30.68, -90.2], [30.6, -90.19], [30.52, -90.168], [30.46, -90.156], [30.42, -90.162], [30.385, -90.156], [30.366, -90.153]],
  [[30.62, -90.12], [30.54, -90.108], [30.49, -90.096], [30.46, -90.116], [30.43, -90.14], [30.412, -90.155]], [[30.56, -90.03], [30.5, -90.036], [30.46, -90.07], [30.435, -90.105]],
  [[30.43, -89.94], [30.37, -89.946], [30.3, -89.938]], [[30.5, -89.84], [30.4, -89.85], [30.32, -89.84], [30.25, -89.86]]];
var ROADS_BIG = [[[30.475, -90.3], [30.455, -90.2], [30.44, -90.12], [30.43, -90.08], [30.4, -90.02], [30.37, -89.96], [30.34, -89.89], [30.31, -89.82], [30.295, -89.78], [30.3, -89.72], [30.31, -89.65]],
  [[30.68, -89.722], [30.5, -89.732], [30.38, -89.745], [30.31, -89.77], [30.295, -89.785]], [[30.295, -89.78], [30.29, -89.7], [30.28, -89.65]]];
var ROADS = [[[30.48, -90.1], [30.44, -90.095], [30.4, -90.08], [30.37, -90.07], [30.36, -90.03], [30.33, -89.97], [30.31, -89.9], [30.29, -89.83], [30.28, -89.78]],
  [[30.68, -90.17], [30.6, -90.15], [30.52, -90.12], [30.48, -90.1], [30.44, -90.13], [30.41, -90.155]], [[30.49, -90.035], [30.43, -90.042], [30.38, -90.05]],
  [[30.6, -89.9], [30.52, -89.93], [30.45, -89.95], [30.4, -89.96], [30.34, -89.95]], [[30.63, -90.19], [30.55, -90.14], [30.49, -90.105]], [[30.408, -90.157], [30.4, -90.25], [30.39, -90.3]]];
var BRIDGES = [[[30.355, -90.085], [30.15, -90.133]], [[30.295, -89.785], [30.26, -89.8], [30.22, -89.83], [30.18, -89.86], [30.15, -89.88]]];
var F = { q: '', ws: 'all', cat: '', rating: 0, hideOut: false, mine: false, loc: 'Covington', lat: 30.475, lon: -90.100, r: 10, sort: 'dist', sel: null };
var MV = null, mapMoved = false;
(function(){ var s = store('finder'); if (s && s.loc) { F.loc = s.loc; F.lat = s.lat; F.lon = s.lon; F.r = s.r || 10; } })();
function wsIcon(b){ return '<div class="wsicon ws-' + b.ws + '" title="' + esc(WSL[b.ws]) + '">' + ic(b.ws === 'none' ? 'noglobe' : b.ws === 'has' ? 'globe' : 'q') + '</div>'; }
var WSL = { none: 'No website', has: 'Has website', check: 'Needs check' };
function qring(s, big){ var c = s >= 70 ? '#ffffff' : s >= 45 ? '#ff8a3d' : '#ff6600'; return '<div class="qs" title="Website score ' + s + ' of 100"' + (big ? ' style="width:64px;height:64px"' : '') + '>' + '<svg viewBox="0 0 40 40"' + (big ? ' style="width:64px;height:64px"' : '') + '><circle class="bgc" cx="20" cy="20" r="16" pathLength="100"/><circle class="fg" cx="20" cy="20" r="16" pathLength="100" stroke="' + c + '" stroke-dasharray="100" stroke-dashoffset="' + (100 - s) + '"/></svg><b' + (big ? ' style="font-size:1.5rem"' : '') + '>' + s + '</b></div>'; }
function stars(b){ var f = Math.round(b.rating); return '<span class="stars" aria-label="' + b.rating + ' stars">' + '★★★★★'.slice(0, f) + '<span style="color:rgba(255,255,255,.2);margin:0">' + '★★★★★'.slice(f) + '</span><span>' + b.rating + ' (' + b.reviews + ')</span></span>'; }
function statusTag(b){
  var t = '';
  if (b.status === 'client') t += '<span class="tag fl">Client</span>';
  else if (b.status === 'outreach') t += '<span class="tag wh">' + (b.replied ? b.replied : 'Email ' + b.step + ' sent') + '</span>';
  else if (b.status === 'queued') t += '<span class="tag wh">Queued for outreach</span>';
  if (b.assignee) t += '<span class="tag">' + esc(first(P(b.assignee).name)) + '</span>';
  return t;
}
function filtered(){
  var q = F.q.trim().toLowerCase(), terr = ROLE === 'staff' && F.mine ? ME : null;
  var r = D.biz.map(function(b){ b.dist = miles(F.lat, F.lon, b.lat, b.lon); return b; }).filter(function(b){
    if (b.dist > F.r) return false;
    if (q && (b.name + ' ' + b.cat + ' ' + b.town).toLowerCase().indexOf(q) < 0) return false;
    if (F.ws === 'weak') { if (!(b.ws === 'has' && b.q.score < 60)) return false; } else if (F.ws !== 'all' && b.ws !== F.ws) return false;
    if (F.cat && b.cat !== F.cat) return false;
    if (F.rating && b.rating < F.rating) return false;
    if (F.hideOut && b.status) return false;
    if (terr && !(terr.towns.indexOf(b.town) >= 0 && (!terr.cats.length || terr.cats.indexOf(b.cat) >= 0))) return false;
    return true;
  });
  r.sort(function(a, b){ return F.sort === 'rating' ? b.rating - a.rating : F.sort === 'reviews' ? b.reviews - a.reviews : F.sort === 'score' ? (a.ws === 'has' ? a.q.score : -1) - (b.ws === 'has' ? b.q.score : -1) : a.dist - b.dist; });
  return r;
}
var FWS = [['all', 'All'], ['none', 'No website'], ['check', 'Needs check'], ['weak', 'Weak website'], ['has', 'Has website']];
VIEWS.finder = function(){
  var list = filtered(), n = { none: 0, check: 0, has: 0 }; list.forEach(function(b){ n[b.ws]++; });
  var h = '<div class="pane-h rv"><div><div class="eyebrow">Business finder</div><h1 class="display">Finder</h1><p><span data-count="' + list.length + '">0</span> businesses within ' + F.r + ' miles · <b class="up">' + n.none + ' with no website</b></p></div>' +
    '<div class="note fmeter" style="text-align:right">Google searches: ' + D.google.used + ' of ' + fmtN(D.google.cap) + ' free<div class="meter" style="width:180px;margin-left:auto"><i style="--w:' + Math.round(D.google.used / D.google.cap * 100) + '"></i></div></div></div>';
  if (!can('work') && !isOwner()) h += lockMsg('You can look around, but adding businesses to outreach or assigning them is off for your account.');
  h += '<div class="fbar rv" style="--i:1"><form class="search" id="fSearch">' + ic('search', 2) + '<input class="txt" id="fq" type="search" placeholder="Search, e.g. bakery or roofer" autocomplete="off" aria-label="Search businesses" value="' + esc(F.q) + '"></form>' +
    '<button class="locbtn" type="button" data-act="loc">' + ic('locate', 2) + '<span>' + esc(F.loc) + '<span class="rad"> · ' + F.r + ' mi</span></span></button></div>';
  h += '<div class="chips rv" style="--i:2">' + FWS.map(function(w){ return '<button class="chip' + (F.ws === w[0] ? ' on' : '') + '" data-act="fws" data-w="' + w[0] + '" type="button">' + w[1] + '</button>'; }).join('') +
    (ROLE === 'staff' ? '<button class="chip' + (F.mine ? ' on' : '') + '" data-act="fmine" type="button">My territory</button>' : '') +
    '<button class="chip' + (F.hideOut ? ' on' : '') + '" data-act="fhide" type="button">Not contacted yet</button></div>';
  h += '<div class="fwrap"><div class="card mapcard rv" style="--i:3"><div class="map" id="map"><svg id="msvg" aria-label="Map of businesses"></svg><div class="mapui"><button data-act="zin" type="button" aria-label="Zoom in">' + ic('plus', 2) + '</button><button data-act="zout" type="button" aria-label="Zoom out">' + ic('minus', 2) + '</button><button data-act="recenter" type="button" aria-label="Back to my area">' + ic('locate', 2) + '</button></div>' +
    '<button class="btn sm solid" id="searchArea" data-act="area" type="button" style="position:absolute;left:50%;top:12px;transform:translateX(-50%);z-index:3;display:none">Search this area</button>' +
    '<div class="legend"><span><i class="lg-none"></i>No website</span><span><i class="lg-check"></i>Needs check</span><span><i class="lg-has"></i>Has website</span></div><div class="maptip" id="maptip"></div><div class="scan" id="scan"><div class="sweep"></div></div></div></div>';
  h += '<div class="card rv" style="--i:4"><div class="fhead"><div class="lab">' + list.length + ' results</div><select class="sel" id="fsort" aria-label="Sort"><option value="dist">Closest</option><option value="rating">Best rated</option><option value="reviews">Most reviews</option><option value="score">Weakest website first</option></select></div>' +
    '<div class="toolbar"><select class="sel" id="fcat" aria-label="Business type" style="flex:1"><option value="">All business types</option>' + D.CATS.map(function(c){ return '<option' + (F.cat === c ? ' selected' : '') + '>' + esc(c) + '</option>'; }).join('') + '</select>' +
    '<select class="sel" id="frate" aria-label="Rating"><option value="0">Any rating</option><option value="4"' + (F.rating === 4 ? ' selected' : '') + '>4.0+</option><option value="4.5"' + (F.rating === 4.5 ? ' selected' : '') + '>4.5+</option></select></div>' +
    '<div id="flist">' + (list.length ? list.slice(0, 60).map(bizRow).join('') : '<div class="empty-sm">No businesses match. Try a wider radius or fewer filters.</div>') + '</div></div></div>';
  return h;
};
function bizRow(b){ return '<div class="biz' + (F.sel === b.id ? ' sel' : '') + '" data-act="biz" data-id="' + b.id + '" tabindex="0" role="button">' + wsIcon(b) + '<div class="t"><b>' + esc(b.name) + '</b><small>' + esc(b.cat) + ' · ' + esc(b.town) + ' · ' + b.dist.toFixed(1) + ' mi</small>' + stars(b) + '<div class="row" style="margin-top:.35rem;gap:.3rem">' + statusTag(b) + '</div></div><div class="r">' + (b.ws === 'has' ? qring(b.q.score) : '<span class="tag ' + (b.ws === 'none' ? 'fl' : 'dash') + '">' + WSL[b.ws] + '</span>') + '</div></div>'; }
AFTER.finder = function(){
  $('fsort').value = F.sort;
  $('fsort').addEventListener('change', function(){ F.sort = this.value; refreshList(); });
  $('fcat').addEventListener('change', function(){ F.cat = this.value; refreshFinder(); });
  $('frate').addEventListener('change', function(){ F.rating = Number(this.value); refreshFinder(); });
  var t = null; $('fq').addEventListener('input', function(){ clearTimeout(t); var v = this.value; t = setTimeout(function(){ F.q = v; refreshList(); drawPins(); }, 200); });
  $('fSearch').addEventListener('submit', function(e){ e.preventDefault(); F.q = $('fq').value; googleSearch(); });
  drawMap(); wireMap();
};
function refreshFinder(){ rerender(); }
function refreshList(){ var l = filtered(); $('flist').innerHTML = l.length ? l.slice(0, 60).map(bizRow).join('') : '<div class="empty-sm">No businesses match.</div>'; drawPins(); }
function googleSearch(){
  if (D.google.used >= D.google.cap) { toast('Free monthly searches are used up. Search resumes on the 1st.', true); return; }
  D.google.used++; var s = $('scan'); s.classList.add('on');
  setTimeout(function(){ s.classList.remove('on'); refreshList(); toast('Google search done · ' + filtered().length + ' businesses · ' + (D.google.cap - D.google.used) + ' free searches left'); }, RM ? 50 : 1300);
}
ACT.fws = function(a){ F.ws = a.getAttribute('data-w'); refreshFinder(); };
ACT.fhide = function(){ F.hideOut = !F.hideOut; refreshFinder(); };
ACT.fmine = function(){ F.mine = !F.mine; refreshFinder(); };
function drawMap(){
  var svg = $('msvg'); if (!svg) return;
  var me = proj(F.lat, F.lon), water = path(SHORE) + ' L' + MW + ' ' + MH + ' L0 ' + MH + ' Z', ms = path(PEARL) + ' L' + MW + ' ' + MH + ' L' + MW + ' 0 Z';
  var g = '<rect class="land" x="-2000" y="-2000" width="5000" height="5000"/><path class="ms" d="' + ms + '"/><g class="grid">';
  for (var i = 0; i <= 10; i++) g += '<line x1="' + i * 100 + '" y1="-500" x2="' + i * 100 + '" y2="1500"/><line x1="-500" y1="' + i * 100 + '" x2="1500" y2="' + i * 100 + '"/>';
  g += '</g><path class="water" d="' + water + '"/><path class="shore" d="' + path(SHORE) + '"/>';
  RIVERS.forEach(function(r){ g += '<path class="river" d="' + path(r) + '"/>'; });
  ROADS.forEach(function(r){ g += '<path class="road" d="' + path(r) + '"/>'; });
  ROADS_BIG.forEach(function(r){ g += '<path class="road big" d="' + path(r) + '"/>'; });
  BRIDGES.forEach(function(r){ g += '<path class="bridge" d="' + path(r) + '"/>'; });
  var lk = proj(30.2, -90.0);
  g += '<text class="lakel" x="' + lk[0] + '" y="' + lk[1] + '" text-anchor="middle">LAKE PONTCHARTRAIN</text>';
  g += '<circle class="radius" id="mRad" cx="' + me[0] + '" cy="' + me[1] + '" r="' + F.r * UPM + '"/><g id="mPins"></g><g id="mLabels"></g>';
  g += '<g class="me" id="mMe" data-x="' + me[0] + '" data-y="' + me[1] + '"><circle class="h" r="12"/><circle class="p" r="6"/></g>';
  svg.innerHTML = g;
  if (!MV) fitMap();
  drawPins(); applyMap();
}
function fitMap(){
  var el = $('map'), a = el ? el.clientHeight / Math.max(1, el.clientWidth) : .7, me = proj(F.lat, F.lon), r = F.r * UPM * 1.15;
  var w = Math.max(2 * r, 2 * r / a); MV = { x: me[0] - w / 2, y: me[1] - w * a / 2, w: w, h: w * a }; mapMoved = false;
  var sa = $('searchArea'); if (sa) sa.style.display = 'none';
}
function drawPins(){
  var gp = $('mPins'); if (!gp) return;
  var list = filtered(), on = {}; list.forEach(function(b){ on[b.id] = 1; });
  var h = '';
  D.biz.forEach(function(b, i){
    if (!on[b.id]) return;
    var p = proj(b.lat, b.lon), cls = b.ws;
    h += '<g class="pin' + (F.sel === b.id ? ' sel' : '') + '" data-act="biz" data-id="' + b.id + '" data-x="' + p[0].toFixed(1) + '" data-y="' + p[1].toFixed(1) + '" style="--i:' + (i % 40) + '" tabindex="0" role="button" aria-label="' + esc(b.name + ', ' + WSL[b.ws]) + '">' +
      (F.sel === b.id ? '<circle class="ring" cy="-14" r="13"/>' : '') + '<g class="b"><path class="' + cls + '" d="M0 0 C-5 -7 -9 -11 -9 -16 A9 9 0 1 1 9 -16 C9 -11 5 -7 0 0Z"/><circle cy="-16" r="3.2" fill="' + (cls === 'none' ? '#0d0d0d' : cls === 'has' ? '#0d0d0d' : '#fff') + '"/></g></g>';
  });
  gp.innerHTML = h;
  var lb = '';
  D.TOWNS.forEach(function(t){ var p = proj(t[1], t[2]); lb += '<g data-x="' + p[0] + '" data-y="' + (p[1] - 30) + '"><text class="town" text-anchor="middle">' + esc(t[0].toUpperCase()) + '</text></g>'; });
  $('mLabels').innerHTML = lb;
  applyMap();
}
function applyMap(){
  var svg = $('msvg'), el = $('map'); if (!svg || !MV) return;
  var cw = el.clientWidth || 600, ch = el.clientHeight || 400, cy = MV.y + (MV.h || 0) / 2; MV.h = MV.w * ch / cw; MV.y = cy - MV.h / 2;
  svg.setAttribute('viewBox', MV.x.toFixed(2) + ' ' + MV.y.toFixed(2) + ' ' + MV.w.toFixed(2) + ' ' + MV.h.toFixed(2));
  var k = MV.w / cw;
  each(svg.querySelectorAll('[data-x]'), function(g){ g.setAttribute('transform', 'translate(' + g.getAttribute('data-x') + ' ' + g.getAttribute('data-y') + ') scale(' + k.toFixed(4) + ')'); });
}
function zoomAt(f, px, py){
  var el = $('map'), cw = el.clientWidth, ch = el.clientHeight; if (px == null) { px = cw / 2; py = ch / 2; }
  var nw = Math.min(1600, Math.max(40, MV.w * f)); if (nw === MV.w) return;
  var wx = MV.x + px / cw * MV.w, wy = MV.y + py / ch * MV.h;
  MV.x = wx - px / cw * nw; MV.h = nw * ch / cw; MV.y = wy - py / ch * MV.h; MV.w = nw; applyMap(); moved();
}
function moved(){ mapMoved = true; var sa = $('searchArea'); if (sa) sa.style.display = ''; }
ACT.zin = function(){ zoomAt(.7); }; ACT.zout = function(){ zoomAt(1.4); };
ACT.recenter = function(){ fitMap(); applyMap(); };
ACT.area = function(){
  var el = $('map'), c = unproj(MV.x + MV.w / 2, MV.y + MV.h / 2); F.lat = c[0]; F.lon = c[1]; F.loc = 'Map area';
  F.r = Math.max(2, Math.min(25, Math.round(Math.min(MV.w, MV.h) / 2 / UPM))); store('finder', { loc: F.loc, lat: F.lat, lon: F.lon, r: F.r });
  var keep = { x: MV.x, y: MV.y, w: MV.w }; rerender(); MV.x = keep.x; MV.y = keep.y; MV.w = keep.w; applyMap(); googleSearch();
};
function wireMap(){
  var el = $('map'), pts = {}, start = null, dragged = false, pinch = null;
  el.addEventListener('pointerdown', function(e){ pts[e.pointerId] = [e.clientX, e.clientY]; dragged = false; start = { x: e.clientX, y: e.clientY, mx: MV.x, my: MV.y };
    var ids = Object.keys(pts); if (ids.length === 2) { var a = pts[ids[0]], b = pts[ids[1]]; pinch = { d: Math.hypot(a[0] - b[0], a[1] - b[1]), w: MV.w }; } });
  el.addEventListener('pointermove', function(e){
    var tip = $('maptip'), pin = e.target.closest && e.target.closest('.pin');
    if (pin && !start) { var b = B(pin.getAttribute('data-id')), r = el.getBoundingClientRect(); tip.textContent = b.name + ' · ' + WSL[b.ws]; tip.style.left = (e.clientX - r.left) + 'px'; tip.style.top = (e.clientY - r.top) + 'px'; tip.classList.add('on'); } else tip.classList.remove('on');
    if (!start || !pts[e.pointerId]) return;
    pts[e.pointerId] = [e.clientX, e.clientY];
    var ids = Object.keys(pts);
    if (ids.length === 2 && pinch) { var a = pts[ids[0]], c = pts[ids[1]], d = Math.hypot(a[0] - c[0], a[1] - c[1]); var r2 = el.getBoundingClientRect(); zoomAt((pinch.w * pinch.d / d) / MV.w, (a[0] + c[0]) / 2 - r2.left, (a[1] + c[1]) / 2 - r2.top); dragged = true; return; }
    var dx = e.clientX - start.x, dy = e.clientY - start.y;
    if (!dragged && Math.hypot(dx, dy) < 5) return;
    if (!dragged) { dragged = true; try { el.setPointerCapture(e.pointerId); } catch (x) { } }
    var k = MV.w / el.clientWidth; MV.x = start.mx - dx * k; MV.y = start.my - dy * k; applyMap(); moved();
  });
  function up(e){ delete pts[e.pointerId]; if (Object.keys(pts).length < 2) pinch = null; if (!Object.keys(pts).length) start = null; }
  el.addEventListener('pointerup', up); el.addEventListener('pointercancel', up); el.addEventListener('pointerleave', function(){ $('maptip').classList.remove('on'); });
  el.addEventListener('click', function(e){ if (dragged) { e.stopPropagation(); e.preventDefault(); dragged = false; } }, true);
  el.addEventListener('wheel', function(e){ e.preventDefault(); var r = el.getBoundingClientRect(); zoomAt(e.deltaY > 0 ? 1.15 : .87, e.clientX - r.left, e.clientY - r.top); }, { passive: false });
}
window.addEventListener('resize', function(){ if (view === 'finder') applyMap(); markNav(); });
ACT.loc = function(){
  var p = openSheet('<h2>Search around</h2><p class="muted small">The installed app starts where you are. You can always pick another spot.</p>' +
    '<button class="btn flame block" data-act="nearme" type="button" style="margin-top:1rem">' + ic('locate', 2) + ' Use my location</button>' +
    '<label class="lb">Or pick a town</label><div class="chipset">' + D.TOWNS.map(function(t){ return '<button class="chip' + (F.loc === t[0] ? ' on' : '') + '" data-act="town" data-t="' + esc(t[0]) + '" type="button">' + esc(t[0]) + '</button>'; }).join('') + '</div>' +
    '<label class="lb">Radius</label><div class="chipset">' + [2, 5, 10, 15, 25].map(function(r){ return '<button class="chip' + (F.r === r ? ' on' : '') + '" data-act="rad" data-r="' + r + '" type="button">' + r + ' mi</button>'; }).join('') + '</div>' +
    '<button class="btn ghost block" data-act="close" type="button" style="margin-top:1.4rem">Done</button>');
};
function setLoc(name, lat, lon){ F.loc = name; F.lat = lat; F.lon = lon; MV = null; store('finder', { loc: F.loc, lat: F.lat, lon: F.lon, r: F.r }); }
ACT.town = function(a){ var t = D.TOWNS.filter(function(x){ return x[0] === a.getAttribute('data-t'); })[0]; setLoc(t[0], t[1], t[2]); closeSheet('sheet'); rerender(); };
ACT.rad = function(a){ F.r = Number(a.getAttribute('data-r')); MV = null; store('finder', { loc: F.loc, lat: F.lat, lon: F.lon, r: F.r }); closeSheet('sheet'); rerender(); };
ACT.nearme = function(){
  function fallback(){ closeSheet('sheet'); setLoc('Covington', 30.475, -90.100); rerender(); toast('Location isn’t available in this preview, so it’s showing Covington. The installed app asks for your location.'); }
  if (!navigator.geolocation) return fallback();
  try { navigator.geolocation.getCurrentPosition(function(pos){ var la = pos.coords.latitude, lo = pos.coords.longitude;
    if (la < LAT0 || la > LAT1 || lo < LON0 || lo > LON1) { closeSheet('sheet'); setLoc('Covington', 30.475, -90.100); rerender(); toast('You’re outside the sample area, so it’s showing Covington.'); return; }
    closeSheet('sheet'); setLoc('Near me', la, lo); rerender(); }, fallback, { timeout: 4000 }); } catch (e) { fallback(); }
};

/* ---------- business drawer ---------- */
var EVI = { ok: 'check', no: 'x', q: 'q' };
function evRows(b){ return b.ev.map(function(e){ return '<div>' + '<span class="' + e[0] + '">' + ic(EVI[e[0]], 2.4) + '</span><span><b>' + esc(e[1]) + '.</b> ' + esc(e[2]) + '</span></div>'; }).join(''); }
function pitch(b){ if (b.ws === 'none') return 'Lead with the free homepage mockup. They have nothing online but their Google listing.';
  if (b.ws === 'check') return 'Confirm the website first. Don’t pitch until the check is settled.';
  if (!b.q.mobile) return 'Lead with phones: their site is hard to use on a phone, where most local searches happen.';
  if (b.q.year < 2020) return 'Lead with a refresh: the site says ©' + b.q.year + ', which makes it look unmaintained.';
  if (!b.q.https) return 'Lead with trust: browsers label their site Not secure.';
  if (b.q.score >= 80) return 'Solid site. Pitch photos or Instagram instead of a new website.';
  return 'Lead with speed: the site takes ' + b.q.speed + 's to open.'; }
function bizHtml(b){
  var h = '<div class="row" style="flex-wrap:nowrap;gap:.9rem;align-items:flex-start">' + wsIcon(b) + '<div class="grow"><h2 id="bizName">' + esc(b.name) + '</h2><div class="muted small">' + esc(b.cat + ' · ' + b.address) + (b.dist != null ? ' · ' + b.dist.toFixed(1) + ' mi' : '') + '</div>' +
    '<div class="row" style="margin-top:.5rem;gap:.5rem">' + stars(b) + '<span class="faint small">' + esc(b.hours) + '</span></div><div class="row" style="margin-top:.5rem;gap:.35rem">' + statusTag(b) + '</div></div>' +
    '<button class="iconbtn" data-act="close" aria-label="Close" type="button">' + ic('x') + '</button></div>';
  h += '<div class="verdict ' + b.ws + '"><div class="vh"><div class="grow"><div class="lab">Website</div><div class="state">' + WSL[b.ws] + '</div>' + (b.site ? '<div class="small muted" style="margin-top:.2rem">' + esc(b.site) + '</div>' : '') + '</div>' +
    '<button class="btn sm ghost" data-act="recheck" data-id="' + b.id + '" type="button">Re-check</button></div><div class="lab" style="margin-top:1rem">How we know</div><div class="ev" id="evList">' + evRows(b) + '</div>' +
    '<div class="src" style="margin-top:.7rem" id="evWhen">Checked ' + esc(ago(b.checkedAt)) + '. We only say “No website” when every check agrees.</div></div>';
  if (b.ws === 'has') {
    var q = b.q;
    h += '<div class="dsec"><span class="lab">Website quality</span><div class="row" style="flex-wrap:nowrap;gap:1rem;align-items:center">' + qring(q.score, true) +
      '<div class="grow qrows" style="margin:0">' + [['Works on phones', q.mobile], ['Secure (https)', q.https], ['Opens fast', q.speed <= 2.5, q.speed + 's'], ['Recently updated', q.year >= 2022, '©' + q.year]].map(function(r){
        return '<div><span>' + r[0] + '</span><span class="' + (r[1] ? 'pass' : 'fail') + '">' + (r[2] ? r[2] + ' ' : '') + (r[1] ? '✓' : '✕') + '</span></div>'; }).join('') + '</div></div></div>';
  }
  h += '<div class="dsec"><span class="lab">How to pitch</span><div class="small" style="color:#fff">' + esc(pitch(b)) + '</div></div>';
  h += '<div class="dsec"><span class="lab">Contact</span><dl class="kv2"><dt>Phone</dt><dd>' + esc(b.phone) + ' <span class="src">· Google</span></dd>' +
    '<dt>Email</dt><dd>' + (b.email ? esc(b.email.addr) + ' <span class="src">· ' + esc(b.email.src) + '</span>' : '<span class="faint">Not found on their site or social pages</span>') + '</dd>' +
    '<dt>Owner</dt><dd>' + (b.owner ? esc(b.owner.name) + ' <span class="src">· ' + esc(b.owner.src) + '</span>' : '<span class="faint">Not listed publicly.</span> <a href="https://coraweb.sos.la.gov/commercialsearch/commercialsearch.aspx" target="_blank" rel="noopener" style="color:var(--ember)">Look up on LA Secretary of State ↗</a>') + '</dd></dl></div>';
  h += '<div class="dsec"><span class="lab">Social</span><dl class="kv2"><dt>Instagram</dt><dd>' + (b.ig ? esc(b.ig.handle) + ' · ' + fmtN(b.ig.followers) + ' followers · ' + (b.ig.last <= 14 ? '<span class="up">posted ' + b.ig.last + 'd ago</span>' : 'last post ' + b.ig.last + 'd ago') : '<span class="faint">None found</span>') + '</dd>' +
    '<dt>Facebook</dt><dd>' + (b.fb ? 'Page found' : '<span class="faint">None found</span>') + '</dd></dl></div>';
  var acts = '';
  if (can('outreach') && !b.status) acts += '<button class="btn sm flame" data-act="addout" data-id="' + b.id + '" type="button">Add to outreach</button>';
  if (isOwner()) acts += '<button class="btn sm ghost" data-act="assign" data-id="' + b.id + '" type="button">' + (b.assignee ? 'Reassign' : 'Assign') + '</button>';
  if (can('work')) acts += '<button class="btn sm ghost" data-act="logcall" data-id="' + b.id + '" type="button">Log a call or visit</button>';
  if (can('book')) acts += '<button class="btn sm ghost" data-act="book" data-id="' + b.id + '" type="button">Book</button>';
  acts += '<button class="btn sm ghost" data-act="copybiz" data-id="' + b.id + '" type="button">Copy details</button>';
  acts += '<a class="btn sm ghost" href="https://www.google.com/maps/search/?api=1&query=' + encodeURIComponent(b.name + ' ' + b.town + ' LA') + '" target="_blank" rel="noopener">Google Maps ↗</a>';
  h += '<div class="dsec"><span class="lab">Actions</span><div class="row">' + acts + '</div>' + (!can('outreach') && !can('work') && !isOwner() ? '<p class="note" style="margin-top:.6rem">More actions appear when Robert turns them on for you.</p>' : '') + '</div>';
  return h;
}
ACT.biz = function(a){
  var id = a.getAttribute('data-id'), b = B(id); F.sel = id;
  if (b.dist == null) b.dist = miles(F.lat, F.lon, b.lat, b.lon);
  each(document.querySelectorAll('.biz.sel'), function(x){ x.classList.remove('sel'); }); each(document.querySelectorAll('.biz[data-id="' + id + '"]'), function(x){ x.classList.add('sel'); });
  if (view === 'finder') drawPins();
  openSheet(bizHtml(b), 'bizSheet');
};
ACT.recheck = function(a){
  var b = B(a.getAttribute('data-id')), box = $('evList'), i = 0; a.disabled = true; a.innerHTML = '<span class="spin"></span>Checking';
  box.innerHTML = b.ev.map(function(e){ return '<div><span class="q"><span class="spin" style="display:inline-block;width:14px;height:14px;border:2px solid currentColor;border-right-color:transparent;border-radius:50%"></span></span><span><b>' + esc(e[1]) + '.</b> <span class="faint">checking…</span></span></div>'; }).join('');
  (function nx(){ var rows = box.children; if (i >= b.ev.length) { b.checkedAt = Date.now(); $('evWhen').textContent = 'Checked just now. We only say “No website” when every check agrees.'; a.disabled = false; a.textContent = 'Re-check'; toast('Website check finished: ' + WSL[b.ws]); return; }
    var e = b.ev[i]; rows[i].innerHTML = '<span class="' + e[0] + '">' + ic(EVI[e[0]], 2.4) + '</span><span><b>' + esc(e[1]) + '.</b> ' + esc(e[2]) + '</span>'; i++; setTimeout(nx, RM ? 10 : 550); })();
};
ACT.addout = function(a){ var b = B(a.getAttribute('data-id')); b.status = 'queued'; pushFeed({ who: ME.id, kind: 'email', text: 'added to outreach', biz: b.id }); toast(b.name + ' is queued. The AI writes its email in the next run.'); openSheet(bizHtml(b), 'bizSheet'); if (view === 'finder') refreshList(); };
ACT.copybiz = function(a){ var b = B(a.getAttribute('data-id')); copyText([b.name, b.cat, b.address, b.phone, b.email ? b.email.addr : '', b.site ? b.site : 'No website'].filter(Boolean).join('\n')).then(function(ok){ toast(ok ? 'Details copied' : 'Could not copy', !ok); }); };
ACT.assign = function(a){
  var b = B(a.getAttribute('data-id'));
  openSheet('<h2>Assign ' + esc(b.name) + '</h2><p class="muted small">They get a notification and it shows in their work list.</p><div class="list" style="margin-top:.6rem">' +
    D.TEAM.filter(function(p){ return p.role !== 'owner'; }).map(function(p){ var ok = p.perms.work, terr = p.towns.indexOf(b.town) >= 0;
      return '<div class="li"><div class="av">' + initials(p.name) + '</div><div class="t"><b>' + esc(p.name) + '</b><small>' + (ok ? (terr ? 'Their territory' : 'Outside their territory') : 'Can’t work leads yet') + '</small></div><button class="btn sm ' + (b.assignee === p.id ? 'solid flame' : 'ghost') + '" data-act="doassign" data-id="' + b.id + '" data-p="' + p.id + '" type="button"' + (ok ? '' : ' disabled') + '>' + (b.assignee === p.id ? 'Assigned' : 'Assign') + '</button></div>'; }).join('') +
    '</div><button class="btn ghost block" data-act="close" type="button" style="margin-top:1rem">Cancel</button>');
};
ACT.doassign = function(a){ var b = B(a.getAttribute('data-id')), p = P(a.getAttribute('data-p')); b.assignee = p.id; pushFeed({ who: 'robert', kind: 'assign', text: 'assigned ' + first(p.name), biz: b.id }); closeSheet('sheet'); toast(b.name + ' assigned to ' + first(p.name)); if ($('bizSheet').classList.contains('on')) openSheet(bizHtml(b), 'bizSheet'); if (view === 'finder') refreshList(); else if (view === 'leads') rerender(); };
ACT.logcall = function(a){
  var b = B(a.getAttribute('data-id'));
  openSheet('<h2>Log for ' + esc(b.name) + '</h2><div class="seg" id="logSeg" style="margin-top:.8rem"><i class="knob"></i><button class="on" data-s="called" type="button">Call</button><button data-s="visited" type="button">Visit</button><button data-s="emailed" type="button">Email</button></div>' +
    '<label class="lb" for="logRes">What happened</label><select class="sel" id="logRes" style="width:100%"><option>Talked to the owner</option><option>Left a message</option><option>Not interested</option><option>Wants a mockup</option><option>Call back later</option></select>' +
    '<label class="lb" for="logNote">Notes</label><textarea class="txt" id="logNote" placeholder="Anything worth remembering"></textarea>' +
    '<div class="row" style="margin-top:1rem;flex-wrap:nowrap"><button class="btn ghost" data-act="close" style="flex:1" type="button">Cancel</button><button class="btn flame" data-act="savelog" data-id="' + b.id + '" style="flex:2" type="button">Save</button></div>');
  var sg = $('logSeg'); setTimeout(function(){ segKnob(sg); }, 30);
  sg.addEventListener('click', function(e){ var x = e.target.closest('button[data-s]'); if (!x) return; each(sg.querySelectorAll('button'), function(y){ y.classList.toggle('on', y === x); }); segKnob(sg); });
};
ACT.savelog = function(a){ var b = B(a.getAttribute('data-id')), k = $('logSeg').querySelector('button.on').getAttribute('data-s'); pushFeed({ who: ME.id, kind: 'call', text: k + ' (' + $('logRes').value.toLowerCase() + ')', biz: b.id }); closeSheet('sheet'); toast('Logged'); };
