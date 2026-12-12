(() => {
'use strict';
const KEY = 'studysprint.v1';
const $ = id => document.getElementById(id);
const pad = n => String(n).padStart(2, '0');
const ymd = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const today = () => ymd(new Date());
const toD = s => new Date(s + 'T12:00:00');
const addDays = (s, n) => { const d = toD(s); d.setDate(d.getDate() + n); return ymd(d); };
const diff = (a, b) => Math.round((toD(a) - toD(b)) / 864e5);
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
const norm = s => s.trim().replace(/\s+/g, ' ');
const same = (a, b) => a.toLowerCase() === b.toLowerCase();

function sample() {
  const t = today(), d = n => addDays(t, -n);
  const S = (n, subject, topic, minutes, confidence) => ({ id: uid(), date: d(n), subject, topic, minutes, confidence, notes: '', created: Date.now() - n * 1e5 });
  return {
    sessions: [S(0, 'Maths', 'Quadratic equations', 60, 3), S(1, 'English', 'Essay structure', 45, 4), S(2, 'Maths', 'Algebra practice', 50, 3),
      S(3, 'History', 'Fictional Empire of Aldoria', 40, 2), S(4, 'Science', 'Fictional Zeta-cell biology', 55, 2), S(5, 'English', 'Poetry themes', 30, 5), S(6, 'Maths', 'Geometry', 70, 4)],
    cards: [{ id: uid(), subject: 'Science', q: 'What is the powerhouse of a Zeta-cell?', a: 'The Zeta-mitochondrion' },
      { id: uid(), subject: 'Maths', q: 'Solve x² = 49', a: 'x = 7 or x = −7' }, { id: uid(), subject: 'History', q: 'Who founded Aldoria?', a: 'Queen Mira I (fictional)' }],
    exams: [{ id: uid(), subject: 'Science', topic: 'Zeta-cell biology', date: addDays(t, 9), duration: 45 }, { id: uid(), subject: 'Maths', topic: 'Algebra paper', date: addDays(t, 16), duration: 60 }],
    tests: [{ id: uid(), subject: 'Maths', pct: 100, date: d(1) }], target: 8, claimed: {}
  };
}
function load() {
  try { const s = JSON.parse(localStorage.getItem(KEY)); if (s && Array.isArray(s.sessions)) return Object.assign({ cards: [], exams: [], tests: [], target: 8, claimed: {} }, s); } catch (e) {}
  return sample();
}
let st = load();
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(st)); } catch (e) { alert('Could not save: browser storage unavailable or full.'); } };

/* ---------- validation ---------- */
function validDate(v, allowFuture) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(v)) return 'Please enter a valid date.';
  const d = toD(v); if (isNaN(d) || ymd(d) !== v) return 'Please enter a valid date.';
  const y = +v.slice(0, 4); if (y < 2020 || y > 2100) return 'Year must be between 2020 and 2100.';
  if (!allowFuture && v > today()) return 'Date cannot be in the future.';
  return '';
}
function validMin(v) {
  if (v === '' || !/^\d+$/.test(String(v).trim())) return 'Minutes must be a whole number from 1 to 600.';
  const n = +v; return n < 1 || n > 600 ? 'Minutes must be between 1 and 600.' : '';
}

/* ---------- helpers ---------- */
const subjects = () => [...new Set([...st.sessions, ...st.cards, ...st.exams].map(x => x.subject))].sort((a, b) => a.localeCompare(b));
const minutesOn = date => st.sessions.filter(s => s.date === date).reduce((a, s) => a + s.minutes, 0);
function streak() {
  const days = new Set(st.sessions.map(s => s.date)); const t = today(); const active = days.has(t);
  let d = active ? t : addDays(t, -1), n = 0; while (days.has(d)) { n++; d = addDays(d, -1); }
  return { n, active };
}
function weekStart() { const d = new Date(); d.setDate(d.getDate() - ((d.getDay() + 6) % 7)); return ymd(d); }
function quests() {
  const t = today();
  return [{ id: 'q1', text: 'Study 30+ minutes today', done: minutesOn(t) >= 30, xp: 20 },
    { id: 'q2', text: 'Log 2 sessions today', done: st.sessions.filter(s => s.date === t).length >= 2, xp: 20 },
    { id: 'q3', text: 'Finish a flashcard self-test today', done: st.tests.some(x => x.date === t), xp: 30 }];
}
function claimQuests() {
  let changed = false; quests().forEach(q => { const k = today() + q.id; if (q.done && !st.claimed[k]) { st.claimed[k] = q.xp; changed = true; } });
  if (changed) save();
}
const RANKS = [[0, 'Rookie'], [200, 'Learner'], [500, 'Scholar'], [1000, 'Achiever'], [2000, 'Master'], [4000, 'Legend']];
function xp() {
  return st.sessions.reduce((a, s) => a + s.minutes + 10, 0) + st.tests.reduce((a, t) => a + Math.round(t.pct / 10), 0) + Object.values(st.claimed).reduce((a, b) => a + b, 0);
}

/* ---------- render ---------- */
let chart;
function renderAll() {
  claimQuests();
  const t = today(), sub = subjects();
  $('subjectList').innerHTML = sub.map(s => `<option value="${esc(s)}">`).join('');
  const opt = first => `<option value="">${first}</option>` + sub.map(s => `<option>${esc(s)}</option>`).join('');
  const keepQ = $('qSubject').value, keepT = $('testSubject').value;
  $('qSubject').innerHTML = opt('All subjects'); $('qSubject').value = sub.includes(keepQ) ? keepQ : '';
  $('testSubject').innerHTML = opt('All subjects'); $('testSubject').value = sub.includes(keepT) ? keepT : '';

  // HUD
  const sk = streak(); $('streakNum').textContent = sk.n; $('flame').className = 'flame ' + (sk.active ? 'on' : 'off');
  $('flame').title = sk.active ? 'Streak active today!' : 'Study today to ignite your flame';
  const X = xp(); $('xpNum').textContent = X; $('rank').textContent = RANKS.filter(r => X >= r[0]).pop()[1];
  const nx = st.exams.filter(e => e.date >= t).sort((a, b) => a.date.localeCompare(b.date))[0];
  $('countdown').textContent = nx ? `⏳ ${esc(nx.subject)} exam: ${diff(nx.date, t) === 0 ? 'TODAY' : diff(nx.date, t) + ' day(s)'}` : 'No upcoming exam';
  $('milestones').innerHTML = [3, 7, 14, 30].map(m => `<span class="mile ${sk.n >= m ? 'hit' : ''}">${sk.n >= m ? '🔥' : '🔒'} ${m}d</span>`).join('');
  const nm = [3, 7, 14, 30].find(m => sk.n < m);
  $('milestones').insertAdjacentHTML('beforeend', `<p class="muted" style="width:100%">${nm ? `${nm - sk.n} more day(s) to the ${nm}-day goal.` : 'All milestones reached! 🏆'}</p>`);
  $('quests').innerHTML = quests().map(q => `<li class="${q.done ? 'done' : ''}"><span>${q.done ? '✅' : '⬜'} ${q.text}</span><span>+${q.xp} XP</span></li>`).join('');

  // Dashboard (last 7 days)
  const from = addDays(t, -6), last7 = st.sessions.filter(s => s.date >= from && s.date <= t);
  $('totalHours').textContent = (last7.reduce((a, s) => a + s.minutes, 0) / 60).toFixed(1) + ' h';
  const by = {}; last7.forEach(s => { (by[s.subject] = by[s.subject] || { m: 0, c: 0, n: 0 }); by[s.subject].m += s.minutes; by[s.subject].c += s.confidence; by[s.subject].n++; });
  const names = Object.keys(by).sort();
  let weak = null; names.forEach(n => { const avg = by[n].c / by[n].n; if (!weak || avg < weak.avg) weak = { n, avg }; });
  $('weakest').textContent = weak ? `${weak.n} (${weak.avg.toFixed(1)}/5)` : '—';
  const hrs = names.map(n => +(by[n].m / 60).toFixed(2));
  if (window.Chart) {
    $('chartFallback').hidden = true;
    if (chart) { chart.data.labels = names; chart.data.datasets[0].data = hrs; chart.update(); }
    else chart = new Chart($('chart'), { type: 'bar', data: { labels: names, datasets: [{ label: 'Hours (last 7 days)', data: hrs, backgroundColor: '#58cc02', borderRadius: 8 }] },
      options: { responsive: true, maintainAspectRatio: false, scales: { y: { beginAtZero: true, title: { display: true, text: 'Hours' } } } } });
  } else { $('chartFallback').hidden = false; $('chartText').textContent = names.map((n, i) => `${n} ${hrs[i]}h`).join(', ') || 'none'; }

  // Weekly target
  $('target').value = st.target;
  const wk = st.sessions.filter(s => s.date >= weekStart() && s.date <= t).reduce((a, s) => a + s.minutes, 0) / 60;
  const pct = Math.min(100, wk / st.target * 100); $('barFill').style.width = pct + '%';
  $('barText').textContent = `${wk.toFixed(1)} / ${st.target} h this week (${Math.round(pct)}%)`;

  // Alerts
  const al = [];
  sub.forEach(s => {
    const ds = st.sessions.filter(x => same(x.subject, s)).map(x => x.date).sort();
    if (!ds.length) return; const gap = diff(t, ds[ds.length - 1]);
    if (gap >= 3) al.push(`You haven’t studied ${esc(s)} for ${gap} days. Time to revise it!`);
  });
  const short = st.target - wk;
  al.push(short > 0 ? `You’re ${short.toFixed(1)} hours short of this week’s target.` : '🎉 Weekly target reached. Great work!');
  $('alerts').innerHTML = al.map((a, i) => `<li class="${i === al.length - 1 && short <= 0 ? 'good' : ''}">${a}</li>`).join('');

  renderReadiness(); renderExams(); renderCards(); renderHistory();
}
function readiness(sub) {
  const mins = st.sessions.filter(s => same(s.subject, sub)).reduce((a, s) => a + s.minutes, 0);
  const study = Math.min(60, mins / 600 * 60);
  const ts = st.tests.filter(x => same(x.subject, sub)).slice(-3);
  const bonus = ts.length ? ts.reduce((a, x) => a + x.pct, 0) / ts.length * 0.4 : 0;
  return { study, bonus, total: Math.round(study + bonus), tests: ts.length };
}
function renderReadiness() {
  const sub = subjects();
  $('readiness').innerHTML = sub.length ? sub.map(s => { const r = readiness(s);
    return `<div class="rd"><b>${esc(s)}</b> — ${r.total}% <small class="muted">(study ${r.study.toFixed(0)} + test bonus ${r.bonus.toFixed(0)}${r.tests ? '' : ', no test yet'})</small><div class="bar"><div style="width:${r.total}%;height:100%"></div></div></div>`; }).join('') : '<p class="muted">Log a session to see readiness.</p>';
}
function renderExams() {
  const t = today(), ex = [...st.exams].sort((a, b) => a.date.localeCompare(b.date));
  $('exams').innerHTML = ex.length ? ex.map(e => { const dd = diff(e.date, t);
    return `<li><span class="meta"><b>${esc(e.subject)}</b> – ${esc(e.topic)}<br><small>${e.date} · ${dd < 0 ? 'passed' : dd === 0 ? 'today' : dd + ' days left'} · ${e.duration} min</small></span>
    <span><button class="mini" data-focus="${e.id}">🎯 Focus Now</button> <button class="mini" data-delex="${e.id}">Delete</button></span></li>`; }).join('') : '<li class="muted">No exams yet.</li>';
}
function renderCards() {
  $('cardCount').textContent = st.cards.length;
  $('cards').innerHTML = st.cards.map(c => `<li><span class="meta"><b>${esc(c.subject)}</b>: ${esc(c.q)}<br><small>${esc(c.a)}</small></span><button class="mini" data-delcard="${c.id}">Delete</button></li>`).join('') || '<li class="muted">No cards yet.</li>';
}
function filtered() {
  const q = $('qSearch').value.trim().toLowerCase(), sb = $('qSubject').value, f = $('qFrom').value, to = $('qTo').value;
  $('filterErr').textContent = f && to && f > to ? 'From date must not be after To date.' : '';
  if ($('filterErr').textContent) return [];
  return st.sessions.filter(s => (!sb || s.subject === sb) && (!f || s.date >= f) && (!to || s.date <= to) &&
    (!q || [s.subject, s.topic, s.notes, s.date].join(' ').toLowerCase().includes(q)))
    .sort((a, b) => b.date.localeCompare(a.date) || b.created - a.created);
}
function renderHistory() {
  const r = filtered();
  $('history').innerHTML = r.length ? r.map(s => `<li><span class="meta"><b>${esc(s.subject)}</b> – ${esc(s.topic)}<br><small>${s.date} · ${s.minutes} min · confidence ${s.confidence}/5${s.notes ? ' · ' + esc(s.notes) : ''}</small></span>
    <span><button class="mini" data-edit="${s.id}">Edit</button> <button class="mini" data-del="${s.id}">Delete</button></span></li>`).join('') : '<li class="muted">No sessions match.</li>';
}

/* ---------- session form ---------- */
let editId = null;
function resetForm() {
  editId = null; $('sessionForm').reset(); $('fDate').value = today(); $('formErr').textContent = '';
  $('formTitle').textContent = '➕ Log Study Session'; $('saveBtn').textContent = 'Save Session'; $('cancelBtn').hidden = true;
}
$('sessionForm').addEventListener('submit', e => {
  e.preventDefault();
  const subject = norm($('fSubject').value), topic = norm($('fTopic').value), mv = $('fMinutes').value, date = $('fDate').value, conf = $('fConf').value;
  let err = '';
  if (!subject) err = 'Subject is required.'; else if (!topic) err = 'Topic is required.';
  else if ((err = validMin(mv))) {} else if (!date) err = 'Date is required.';
  else if ((err = validDate(date, false))) {} else if (!conf) err = 'Please choose a confidence level.';
  $('formErr').textContent = err; if (err) return;
  const ex = subjects().find(s => same(s, subject));
  const rec = { subject: ex || subject, topic, minutes: +mv, date, confidence: +conf, notes: norm($('fNotes').value) };
  if (editId) Object.assign(st.sessions.find(s => s.id === editId), rec); else st.sessions.push({ id: uid(), created: Date.now(), ...rec });
  save(); resetForm(); renderAll();
});
$('cancelBtn').onclick = resetForm;
$('fDate').max = today();
$('history').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.del && confirm('Delete this session?')) { st.sessions = st.sessions.filter(s => s.id !== b.dataset.del); if (editId === b.dataset.del) resetForm(); save(); renderAll(); }
  if (b.dataset.edit) { const s = st.sessions.find(x => x.id === b.dataset.edit); editId = s.id;
    $('fSubject').value = s.subject; $('fTopic').value = s.topic; $('fMinutes').value = s.minutes; $('fDate').value = s.date; $('fConf').value = s.confidence; $('fNotes').value = s.notes;
    $('formTitle').textContent = '✏️ Edit Session'; $('saveBtn').textContent = 'Update Session'; $('cancelBtn').hidden = false; $('formErr').textContent = '';
    $('formCard').scrollIntoView({ behavior: 'smooth' }); }
});
['qSearch', 'qSubject', 'qFrom', 'qTo'].forEach(i => $(i).addEventListener('input', renderHistory));
$('clearF').onclick = () => { ['qSearch', 'qSubject', 'qFrom', 'qTo'].forEach(i => $(i).value = ''); renderHistory(); };
$('target').addEventListener('change', () => { const v = +$('target').value; if (Number.isInteger(v) && v >= 1 && v <= 100) { st.target = v; save(); } renderAll(); });

/* ---------- exams ---------- */
$('examForm').addEventListener('submit', e => {
  e.preventDefault();
  const subject = norm($('eSubject').value), topic = norm($('eTopic').value), date = $('eDate').value, dur = $('eDur').value;
  let err = !subject ? 'Subject is required.' : !topic ? 'Topic is required.' : !date ? 'Exam date is required.' : validDate(date, true) || validMin(dur);
  if (!err && date < today()) err = 'Exam date cannot be in the past.';
  $('examErr').textContent = err; if (err) return;
  st.exams.push({ id: uid(), subject: subjects().find(s => same(s, subject)) || subject, topic, date, duration: +dur });
  save(); $('examForm').reset(); renderAll();
});
$('exams').addEventListener('click', e => {
  const b = e.target.closest('button'); if (!b) return;
  if (b.dataset.delex) { st.exams = st.exams.filter(x => x.id !== b.dataset.delex); save(); renderAll(); }
  if (b.dataset.focus) { const x = st.exams.find(i => i.id === b.dataset.focus); resetForm();
    $('fSubject').value = x.subject; $('fTopic').value = x.topic; $('fMinutes').value = x.duration; $('timerMin').value = Math.min(180, x.duration); setTimer(Math.min(180, x.duration) * 60);
    $('formCard').scrollIntoView({ behavior: 'smooth' }); $('fConf').focus(); }
});

/* ---------- flashcards ---------- */
$('cardForm').addEventListener('submit', e => {
  e.preventDefault();
  const subject = norm($('cSubject').value), q = norm($('cQ').value), a = norm($('cA').value);
  const err = !subject ? 'Subject is required.' : !q ? 'Question is required.' : !a ? 'Answer is required.' : '';
  $('cardErr').textContent = err; if (err) return;
  st.cards.push({ id: uid(), subject: subjects().find(s => same(s, subject)) || subject, q, a }); save(); $('cardForm').reset(); renderAll();
});
$('cards').addEventListener('click', e => { const b = e.target.closest('button'); if (b && b.dataset.delcard) { st.cards = st.cards.filter(c => c.id !== b.dataset.delcard); save(); renderAll(); } });
let deck = [], idx = 0, right = 0, shown = false, tSub = '';
function showCard() {
  shown = false; const c = deck[idx]; $('testProg').textContent = `Card ${idx + 1} of ${deck.length} · ${c.subject}`;
  $('flash').textContent = c.q; $('flash').classList.remove('back'); $('gotIt').disabled = $('missed').disabled = true;
}
$('startTest').onclick = () => {
  const s = $('testSubject').value; deck = st.cards.filter(c => !s || c.subject === s).sort(() => Math.random() - .5);
  $('testResult').textContent = ''; if (!deck.length) { $('testResult').textContent = 'No cards for that subject yet.'; return; }
  idx = 0; right = 0; tSub = s; $('testArea').hidden = false; showCard();
};
$('reveal').onclick = () => { if (!deck.length) return; shown = !shown; const c = deck[idx]; $('flash').textContent = shown ? c.a : c.q; $('flash').classList.toggle('back', shown); $('gotIt').disabled = $('missed').disabled = false; };
function answer(ok) {
  if (ok) right++; idx++;
  if (idx < deck.length) return showCard();
  const pct = Math.round(right / deck.length * 100); $('testArea').hidden = true;
  $('testResult').textContent = `Score: ${right}/${deck.length} (${pct}%)`;
  const subs = tSub ? [tSub] : [...new Set(deck.map(c => c.subject))];
  subs.forEach(s => { const cs = deck.filter(c => c.subject === s); st.tests.push({ id: uid(), subject: s, pct: tSub ? pct : pct, date: today(), n: cs.length }); });
  save(); renderAll(); $('testResult').textContent = `Score: ${right}/${deck.length} (${pct}%) — saved to readiness!`;
}
$('gotIt').onclick = () => answer(true); $('missed').onclick = () => answer(false);

/* ---------- focus timer ---------- */
let left = 1500, total = 1500, iv = null;
function setTimer(sec) { left = total = sec; draw(); }
const draw = () => $('timeLeft').textContent = `${pad(Math.floor(left / 60))}:${pad(left % 60)}`;
$('tStart').onclick = () => {
  if (iv) return; if (left === total || left <= 0) { const m = +$('timerMin').value; if (!Number.isInteger(m) || m < 1 || m > 180) return alert('Timer minutes must be 1–180.'); setTimer(m * 60); }
  iv = setInterval(() => { left--; draw(); if (left <= 0) { clearInterval(iv); iv = null; document.title = '✅ Done! StudySprint'; alert('Focus session complete! Log it below.'); logTimer(); } }, 1000);
};
$('tPause').onclick = () => { clearInterval(iv); iv = null; };
$('tReset').onclick = () => { clearInterval(iv); iv = null; setTimer((+$('timerMin').value || 25) * 60); document.title = 'StudySprint – Study Planner & Revision Tracker'; };
function logTimer() {
  const m = Math.max(1, Math.round((total - left) / 60)); $('fMinutes').value = Math.min(600, m); $('formCard').scrollIntoView({ behavior: 'smooth' });
}
$('tLog').onclick = logTimer;

$('resetAll').onclick = () => { if (confirm('Erase all data and reload fictional sample data?')) { localStorage.removeItem(KEY); st = sample(); save(); resetForm(); renderAll(); } };

resetForm(); renderAll(); draw(); save();
})();
