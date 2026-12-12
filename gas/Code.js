// 하늘 끝까지 — 유언·랭킹 서버
// 저장소: 스크립트 속성. 유언은 고도 100m 구간(w_<n>)마다 최신 4개, 랭킹은 rank 키에 상위 5명.
var BUCKET_M = 100, PER_BUCKET = 4, TOP = 5, MAX_MPS = 56;

function props() { return PropertiesService.getScriptProperties(); }

function out(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

function clean(s, n) {
  return String(s == null ? '' : s).replace(/[\u0000-\u001f\u007f]/g, ' ').replace(/\s+/g, ' ').trim().slice(0, n);
}

function state() {
  var all = props().getProperties(), wills = [], rank = [];
  for (var k in all) {
    try {
      if (k === 'rank') rank = JSON.parse(all[k]);
      else if (k.indexOf('w_') === 0) wills = wills.concat(JSON.parse(all[k]));
    } catch (e) {}
  }
  return { ok: true, rank: rank, wills: wills };
}

function doGet() { return out(state()); }

function doPost(e) {
  var d;
  try { d = JSON.parse(e.postData.contents); } catch (err) { return out({ ok: false }); }
  var name = clean(d.name, 10) || '익명', msg = clean(d.msg, 30);
  var alt = Math.floor(Number(d.alt)), t = Number(d.t);
  var x = Math.min(1, Math.max(0, Number(d.x) || 0.5));
  // 비행 시간으로 낼 수 있는 최대 고도를 넘으면 거부
  if (!(alt >= 0) || !(t > 0) || alt > t * MAX_MPS + 30) return out({ ok: false });

  var lock = LockService.getScriptLock();
  lock.waitLock(10000);
  try {
    var p = props();
    if (msg) {
      var key = 'w_' + Math.floor(alt / BUCKET_M), arr = [];
      try { arr = JSON.parse(p.getProperty(key) || '[]'); } catch (err) {}
      arr.push({ a: alt, x: Math.round(x * 100) / 100, n: name, m: msg });
      p.setProperty(key, JSON.stringify(arr.slice(-PER_BUCKET)));
    }
    var rank = [];
    try { rank = JSON.parse(p.getProperty('rank') || '[]'); } catch (err) {}
    var mine = null;
    for (var i = 0; i < rank.length; i++) if (rank[i].n === name) mine = rank[i];
    if (!mine || alt > mine.a) {
      rank = rank.filter(function (r) { return r.n !== name; });
      rank.push({ n: name, a: alt, m: msg, d: Date.now() });
      rank.sort(function (p1, p2) { return p2.a - p1.a || p1.d - p2.d; });
      p.setProperty('rank', JSON.stringify(rank.slice(0, TOP)));
    }
  } finally {
    lock.releaseLock();
  }
  return out(state());
}
