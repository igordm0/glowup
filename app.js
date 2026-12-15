// ===== Glow Up – strona progresu (dane zapisuje bot na Discordzie) =====
const firebaseConfig = {
  apiKey: 'AIzaSyBreFp1ZUyvBb-KhK8VKbHpws3nHxK9DM8',
  authDomain: 'finanse-tracker-bd864.firebaseapp.com',
  projectId: 'finanse-tracker-bd864',
};
const FB = 'https://www.gstatic.com/firebasejs/11.0.2/';
const DEMO = new URLSearchParams(location.search).has('demo');

const $ = (s) => document.querySelector(s);
const pad = (n) => String(n).padStart(2, '0');
const iso = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const todayISO = () => iso(new Date());
const addDays = (s, n) => { const d = new Date(s + 'T12:00:00'); d.setDate(d.getDate() + n); return iso(d); };
const fmt = (n, dec = 0) => (n ?? 0).toLocaleString('pl-PL', { maximumFractionDigits: dec, minimumFractionDigits: dec });
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);

const S = { days: {}, profile: {}, date: todayISO(), range: 30, charts: {}, fb: null };

// ---------- Faza: beta do końca 2026, od 1.01.2027 liczymy dni ----------
const startDate = () => S.profile.start_date || '2027-01-01';
const isLive = () => todayISO() >= startDate();
const dayNumber = (d = todayISO()) => Math.round((new Date(d + 'T12:00:00') - new Date(startDate() + 'T12:00:00')) / 864e5) + 1;
/** Dni brane do progresu: po starcie tylko od dnia 1, w becie wszystko. */
const counts = (d) => !isLive() || d >= startDate();

function renderPhase() {
  const el = $('#phase'), banner = $('#beta-banner');
  if (isLive()) {
    el.textContent = `Dzień ${dayNumber()}`;
    el.classList.add('live');
    banner.classList.add('hidden');
  } else {
    const left = 1 - dayNumber();
    el.textContent = 'Beta';
    el.classList.remove('live');
    banner.innerHTML = `🧪 <span>Wersja <b>beta</b> – testujesz bota i stronę. Prawdziwy glow up startuje <b>1 stycznia</b> (za ${left} ${left === 1 ? 'dzień' : 'dni'}) – wtedy liczymy od dnia 1, a dane z bety znikną z wykresów (zostaną w historii).</span>`;
    banner.classList.toggle('hidden', DEMO);
  }
}

// ---------- Cele i wynik dnia ----------
function goals() {
  const p = S.profile;
  return {
    water: p.water_goal_ml || 2500,
    kcal: p.kcal_goal || null,
    protein: p.protein_goal_g || null,
    perWeek: p.workouts_per_week || 3,
  };
}

function score(d) {
  if (!d) return { total: 0, parts: [] };
  const g = goals();
  const water = Math.min(1, (d.waterMl || 0) / g.water) * 30;
  const protein = g.protein ? Math.min(1, (d.protein || 0) / g.protein) * 25 : (d.protein ? 25 * Math.min(1, d.protein / 120) : 0);
  let kcal = 0;
  if (d.kcal > 0) kcal = g.kcal ? Math.max(0, 1 - Math.abs(d.kcal - g.kcal) / (g.kcal * 0.25)) * 20 : 20;
  const train = (d.workouts?.length ? 15 : 0);
  const sleep = d.sleepH ? Math.min(1, d.sleepH / 7.5) * 10 : 0;
  const parts = [['💧', water, 30], ['🥩', protein, 25], ['🍽️', kcal, 20], ['🏋️', train, 15], ['😴', sleep, 10]];
  return { total: Math.round(water + protein + kcal + train + sleep), parts };
}

function streak() {
  let n = 0;
  let d = todayISO();
  if (score(S.days[d]).total < 60) d = addDays(d, -1); // dzisiejszy dzień jeszcze trwa
  while (counts(d) && score(S.days[d]).total >= 60) { n++; d = addDays(d, -1); }
  return n;
}

// ---------- Render: dzień ----------
const DAYNAMES = { [todayISO()]: 'Dziś', [addDays(todayISO(), -1)]: 'Wczoraj' };

function renderDay() {
  const d = S.days[S.date] || { meals: [], workouts: [], notes: [] };
  const g = goals();
  const dt = new Date(S.date + 'T12:00:00');
  $('#day-title').textContent = DAYNAMES[S.date] || dt.toLocaleDateString('pl-PL', { weekday: 'long' });
  const tag = S.date >= startDate() ? `Dzień ${dayNumber(S.date)}` : 'beta';
  $('#day-sub').innerHTML = dt.toLocaleDateString('pl-PL', { day: 'numeric', month: 'long', year: 'numeric' }) + `<span class="tag">${tag}</span>`;
  $('#next-day').disabled = S.date >= todayISO();
  $('#btn-water').classList.toggle('hidden', DEMO);

  const sc = score(S.days[S.date]);
  $('#score').textContent = sc.total;
  $('#ring-fg').style.strokeDashoffset = 326.7 * (1 - sc.total / 100);
  $('#score-title').textContent = sc.total >= 85 ? 'Dzień jak z bajki 🔥' : sc.total >= 60 ? 'Dobry dzień 💪' : sc.total > 0 ? 'Jeszcze da się dobić' : 'Brak danych';
  $('#score-hint').textContent = hint(d, g);
  $('#score-parts').innerHTML = sc.parts.map(([e, v, max]) => `<span class="chip">${e} <b>${Math.round(v)}</b>/${max}</span>`).join('');

  const bar = (id, v, goal, over = false) => {
    const el = $(id);
    el.style.width = goal ? Math.min(100, (v / goal) * 100) + '%' : (v ? '100%' : '0');
    el.classList.toggle('over', over && goal && v > goal * 1.15);
  };
  $('#v-water').textContent = fmt((d.waterMl || 0) / 1000, 1).replace(/,0$/, '') + ' l';
  $('#g-water').textContent = `/ ${fmt(g.water / 1000, 1)} l`;
  bar('#b-water', d.waterMl || 0, g.water);
  $('#v-kcal').textContent = fmt(d.kcal);
  $('#g-kcal').textContent = g.kcal ? `/ ${fmt(g.kcal)} kcal` : 'kcal';
  bar('#b-kcal', d.kcal || 0, g.kcal, true);
  $('#v-protein').textContent = fmt(d.protein);
  $('#g-protein').textContent = g.protein ? `/ ${g.protein} g` : 'g';
  bar('#b-protein', d.protein || 0, g.protein);

  const weekStart = addDays(S.date, -((new Date(S.date + 'T12:00:00').getDay() + 6) % 7));
  let weekCount = 0;
  for (let i = 0; i < 7; i++) weekCount += S.days[addDays(weekStart, i)]?.workouts?.length ? 1 : 0;
  $('#v-train').textContent = d.workouts?.length ? '✓' : '—';
  $('#g-train').textContent = `${weekCount} / ${g.perWeek} w tygodniu`;
  bar('#b-train', weekCount, g.perWeek);

  const meals = d.meals || [];
  $('#meals').innerHTML = meals.length
    ? meals.map((m) => `<li><div><div class="t">${esc(m.name)}</div><div class="s">${esc(m.type || '')}${m.carbs != null ? ` · W ${fmt(m.carbs)} g · T ${fmt(m.fat)} g` : ''}</div></div>
        <div class="r">${fmt(m.kcal)} kcal<small>${fmt(m.protein)} g białka</small></div></li>`).join('')
    : '<li class="empty">Brak posiłków. Napisz botowi, co dziś zjadłeś.</li>';

  const ws = d.workouts || [];
  $('#workouts').innerHTML = ws.length
    ? ws.map((w) => `<li><div><div class="t">${esc(w.title)}</div><div class="s">${esc(w.type)}${w.intensity ? ' · ' + esc(w.intensity) : ''}${w.distanceKm ? ` · ${fmt(w.distanceKm, 1)} km` : ''}</div>
        ${w.exercises?.length ? `<ul class="ex">${w.exercises.map((e) => `<li>${esc(e.name)}${e.sets ? ` – ${e.sets}×${e.reps ?? '?'}` : ''}${e.weightKg ? ` @ ${fmt(e.weightKg, 1)} kg` : ''}</li>`).join('')}</ul>` : ''}</div>
        <div class="r">${w.durationMin ? w.durationMin + ' min' : ''}</div></li>`).join('')
    : '<li class="empty">Brak treningu tego dnia.</li>';

  const moods = ['', '😣', '😕', '😐', '🙂', '😄'];
  const kv = [
    d.weightKg != null && ['Waga', `${fmt(d.weightKg, 1)} kg`],
    d.sleepH != null && ['Sen' + (d.sleepSource === 'iPhone' ? ' 📱' : ''), `${fmt(d.sleepH, 1)} h${d.sleepStart ? `<small>${d.sleepStart}–${d.sleepEnd}</small>` : ''}`],
    d.mood != null && ['Nastrój', `${moods[d.mood] || ''} ${d.mood}/5`],
    d.energy != null && ['Energia', `${d.energy}/5`],
    d.steps != null && ['Kroki', fmt(d.steps)],
  ].filter(Boolean);
  $('#body').innerHTML = kv.length ? kv.map(([k, v]) => `<div><small>${k}</small><b>${v}</b></div>`).join('') : '<p class="empty">Brak pomiarów.</p>';
  const notes = d.notes || [];
  $('#notes').innerHTML = notes.length ? notes.map((n) => `<li>${esc(n.text)}</li>`).join('') : '<li class="empty">Brak notatek.</li>';

  $('#streak b').textContent = streak();
}

function hint(d, g) {
  if (S.date !== todayISO()) return '';
  const tips = [];
  const h = new Date().getHours();
  const waterLeft = g.water - (d.waterMl || 0);
  if (waterLeft > 0) tips.push(`brakuje ${fmt(waterLeft / 1000, 1)} l wody`);
  if (g.protein && (d.protein || 0) < g.protein) tips.push(`${g.protein - (d.protein || 0)} g białka`);
  if (!d.workouts?.length && h < 21) tips.push('trening jeszcze przed Tobą');
  return tips.length ? 'Do celu: ' + tips.join(', ') + '.' : 'Wszystkie cele dnia odhaczone. Szacun!';
}

// ---------- Render: progres ----------
function series(key, days) {
  const labels = [], values = [];
  for (let i = days - 1; i >= 0; i--) {
    const d = addDays(todayISO(), -i);
    if (!counts(d)) continue;
    labels.push(d);
    const v = key(S.days[d]);
    values.push(v ?? null);
  }
  return { labels, values };
}
const avg = (arr) => { const a = arr.filter((v) => v != null && v > 0); return a.length ? a.reduce((s, v) => s + v, 0) / a.length : 0; };
const short = (s) => new Date(s + 'T12:00:00').toLocaleDateString('pl-PL', { day: 'numeric', month: 'short' });

function baseOpts(unit, goal) {
  return {
    responsive: true, maintainAspectRatio: false, animation: { duration: 400 },
    interaction: { mode: 'index', intersect: false },
    plugins: {
      legend: { display: false },
      tooltip: {
        backgroundColor: '#0b0d10', borderColor: '#262b33', borderWidth: 1, padding: 10, displayColors: false,
        titleColor: '#8d939c', bodyColor: '#f1f2ee', bodyFont: { weight: '700' },
        callbacks: { title: (it) => short(it[0].label), label: (it) => it.raw == null ? 'brak' : `${fmt(it.raw, unit === 'kg' ? 1 : 0)} ${unit}` },
      },
      goalLine: { value: goal },
    },
    scales: {
      x: { grid: { display: false }, border: { color: '#262b33' }, ticks: { color: '#8d939c', font: { size: 11 }, maxTicksLimit: 6, maxRotation: 0, callback(v) { return short(this.getLabelForValue(v)); } } },
      y: { grid: { color: 'rgba(255,255,255,.05)' }, border: { display: false }, ticks: { color: '#8d939c', font: { size: 11 }, maxTicksLimit: 5 } },
    },
  };
}

// Linia celu (przerywana) jako mały plugin
const goalLinePlugin = {
  id: 'goalLine',
  afterDatasetsDraw(chart, _a, opts) {
    if (opts?.value == null) return;
    const { ctx, chartArea: a, scales: { y } } = chart;
    const py = y.getPixelForValue(opts.value);
    if (py < a.top || py > a.bottom) return;
    ctx.save();
    ctx.strokeStyle = 'rgba(241,242,238,.45)'; ctx.setLineDash([4, 4]); ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(a.left, py); ctx.lineTo(a.right, py); ctx.stroke();
    ctx.setLineDash([]); ctx.fillStyle = 'rgba(241,242,238,.7)'; ctx.font = '600 11px Manrope'; ctx.textAlign = 'right';
    ctx.fillText('cel', a.right, py - 4);
    ctx.restore();
  },
};

function drawChart(id, type, s, color, unit, goal) {
  const ds = type === 'bar'
    ? { data: s.values, backgroundColor: color, borderRadius: { topLeft: 4, topRight: 4 }, borderSkipped: 'bottom', maxBarThickness: 18 }
    : { data: s.values, borderColor: color, borderWidth: 2, pointRadius: (c) => (c.raw != null ? 3 : 0), pointBackgroundColor: color, pointBorderColor: '#15181d', pointBorderWidth: 2, pointHoverRadius: 5, spanGaps: true, tension: .3, fill: { target: 'origin', above: color + '14' } };
  const cfg = { type, data: { labels: s.labels, datasets: [ds] }, options: baseOpts(unit, goal), plugins: [goalLinePlugin] };
  if (type === 'line') cfg.options.scales.y.grace = '5%';
  if (S.charts[id]) S.charts[id].destroy();
  S.charts[id] = new Chart($(id), cfg);
}

function renderProgress() {
  if (!window.Chart) return;
  Chart.defaults.locale = 'pl-PL';
  Chart.defaults.font.family = 'Manrope, system-ui, sans-serif';
  const g = goals(), n = S.range;
  const w = series((d) => d?.weightKg, n);
  const wv = w.values.filter((v) => v != null);
  $('#weight-empty').classList.toggle('hidden', wv.length > 0);
  $('#weight-delta').textContent = wv.length > 1 ? `${wv.at(-1) - wv[0] > 0 ? '+' : ''}${fmt(wv.at(-1) - wv[0], 1)} kg w tym okresie` : '';
  drawChart('#c-weight', 'line', w, '#c8f53c', 'kg', S.profile.target_weight_kg);

  const wa = series((d) => d?.waterMl, n);
  $('#water-avg').textContent = `śr. ${fmt(avg(wa.values) / 1000, 1)} l`;
  drawChart('#c-water', 'bar', wa, '#5cc3f5', 'ml', g.water);
  const k = series((d) => d?.kcal, n);
  $('#kcal-avg').textContent = `śr. ${fmt(avg(k.values))} kcal`;
  drawChart('#c-kcal', 'bar', k, '#f5a54a', 'kcal', g.kcal);
  const p = series((d) => d?.protein, n);
  $('#protein-avg').textContent = `śr. ${fmt(avg(p.values))} g`;
  drawChart('#c-protein', 'bar', p, '#b896ff', 'g', g.protein);

  renderHeatmap();
  renderPRs();
  renderGoals();
}

function renderHeatmap() {
  const today = todayISO();
  const year = isLive();
  const anchor = year ? startDate() : today;
  const dow = (new Date(anchor + 'T12:00:00').getDay() + 6) % 7; // pon = 0
  const start = year ? addDays(anchor, -dow) : addDays(today, -(11 * 7 + dow));
  const cells = year ? 53 * 7 : 84;
  $('#heat-title').textContent = year ? `📅 Rok ${startDate().slice(0, 4)}` : '📅 Ostatnie 12 tygodni';
  $('#heatmap').classList.toggle('year', year);
  const tip = $('#tip');
  let html = '';
  for (let i = 0; i < cells; i++) {
    const d = addDays(start, i);
    if (year && d > today && d >= startDate()) { html += '<i class="fut"></i>'; continue; }
    if (d > today || !counts(d)) { html += '<i class="future"></i>'; continue; }
    const sc = score(S.days[d]).total;
    const lvl = sc === 0 ? 0 : sc < 40 ? 1 : sc < 60 ? 2 : sc < 80 ? 3 : 4;
    html += `<i class="l${lvl}${d === today ? ' today' : ''}" data-d="${d}" data-s="${sc}"></i>`;
  }
  const hm = $('#heatmap');
  hm.innerHTML = html;
  hm.onmousemove = (e) => {
    const t = e.target.closest('i[data-d]');
    if (!t) return tip.classList.add('hidden');
    tip.textContent = `${short(t.dataset.d)}: ${t.dataset.s}/100`;
    tip.style.left = e.clientX + 12 + 'px'; tip.style.top = e.clientY - 30 + 'px';
    tip.classList.remove('hidden');
  };
  hm.onmouseleave = () => tip.classList.add('hidden');
  hm.onclick = (e) => {
    const t = e.target.closest('i[data-d]');
    if (t) { S.date = t.dataset.d; renderDay(); renderHabits(); window.scrollTo({ top: 0, behavior: 'smooth' }); }
  };
}

function renderPRs() {
  const best = {};
  Object.values(S.days).filter((d) => counts(d.date)).forEach((d) => (d.workouts || []).forEach((w) => (w.exercises || []).forEach((e) => {
    if (!e.weightKg) return;
    const k = e.name.trim().toLowerCase();
    if (!best[k] || e.weightKg > best[k].w) best[k] = { name: e.name, w: e.weightKg, reps: e.reps, date: d.date };
  })));
  const list = Object.values(best).sort((a, b) => b.w - a.w).slice(0, 8);
  $('#prs').innerHTML = list.length
    ? list.map((r) => `<li><div><div class="t">${esc(r.name)}</div><div class="s">${short(r.date)}</div></div><div class="r">${fmt(r.w, 1)} kg<small>${r.reps ? r.reps + ' powt.' : ''}</small></div></li>`).join('')
    : '<li class="empty">Podawaj botowi ciężary (np. „wyciskanie 4×8 70 kg”), a pojawią się tu rekordy.</li>';
}

function renderGoals() {
  const p = S.profile;
  const kv = [
    ['Cel', p.main_goal], ['Waga docelowa', p.target_weight_kg && `${fmt(p.target_weight_kg, 1)} kg`],
    ['Woda', p.water_goal_ml && `${fmt(p.water_goal_ml / 1000, 1)} l`], ['Kalorie', p.kcal_goal && `${fmt(p.kcal_goal)} kcal`],
    ['Białko', p.protein_goal_g && `${p.protein_goal_g} g`], ['Treningi', p.workouts_per_week && `${p.workouts_per_week}× w tygodniu`],
    ['Plan', p.training_plan],
  ].filter(([, v]) => v);
  $('#goals').innerHTML = kv.length ? kv.map(([k, v]) => `<div><small>${k}</small><b>${esc(v)}</b></div>`).join('') : '<p class="empty">Bot zapyta Cię o cele przy pierwszej rozmowie.</p>';
}

function renderAll() { renderPhase(); renderDay(); renderProgress(); renderV2(); }

// ---------- Interakcje ----------
$('#prev-day').onclick = () => { S.date = addDays(S.date, -1); renderDay(); renderHabits(); };
$('#next-day').onclick = () => { if (S.date < todayISO()) { S.date = addDays(S.date, 1); renderDay(); renderHabits(); } };
$('#range').onclick = (e) => {
  const b = e.target.closest('button[data-r]');
  if (!b) return;
  S.range = +b.dataset.r;
  $('#range').querySelectorAll('button').forEach((x) => x.classList.toggle('on', x === b));
  renderProgress();
  renderExtraCharts();
};
document.addEventListener('keydown', (e) => {
  if (e.target.closest && e.target.closest('select,input')) return;
  if (e.key === 'ArrowLeft') $('#prev-day').click();
  if (e.key === 'ArrowRight') $('#next-day').click();
});
$('#btn-water').onclick = async () => {
  if (!S.fb) return;
  const { fs, db, uid } = S.fb;
  const btn = $('#btn-water');
  btn.disabled = true;
  try {
    await fs.setDoc(fs.doc(db, 'users', uid, 'glowup_days', S.date), { date: S.date, waterMl: fs.increment(250), updatedAt: new Date().toISOString() }, { merge: true });
  } finally { btn.disabled = false; }
};

// =====================================================================
// ===== Glow Up 2.0: nawyki, wyzwanie, cele roczne, wykresy, odznaki =====
// =====================================================================
const norm = (s) => String(s || '').trim().toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ł/g, 'l');
const countedDays = () => Object.values(S.days).filter((d) => d?.date && counts(d.date) && d.date <= todayISO()).sort((a, b) => (a.date < b.date ? -1 : 1));

// ---------- Nawyki ----------
function habitDone(date, id) { return !!S.days[date]?.habits?.[id]; }
function habitStreak(id, from) {
  let d = from, n = 0;
  if (!habitDone(d, id) && d === todayISO()) d = addDays(d, -1);
  while (habitDone(d, id) && counts(d)) { n++; d = addDays(d, -1); }
  return n;
}
function renderHabits() {
  const hs = S.profile.habits || [];
  const el = $('#habits');
  if (!hs.length) {
    el.innerHTML = '<li class="readonly empty">Napisz botowi, jakie nawyki chcesz codziennie robić (np. kreatyna, skincare, czytanie), a pojawią się tutaj do odhaczania.</li>';
    $('#habits-sum').textContent = '';
    return;
  }
  const done = hs.filter((h) => habitDone(S.date, h.id)).length;
  $('#habits-sum').textContent = `${done} / ${hs.length}`;
  el.innerHTML = hs.map((h) => {
    const on = habitDone(S.date, h.id), st = habitStreak(h.id, S.date);
    return `<li class="${on ? 'on' : ''}" data-id="${esc(h.id)}"><span class="box">${on ? '✓' : ''}</span><span class="n">${esc(h.emoji || '')} ${esc(h.name)}</span><span class="st">${st ? `🔥 ${st}` : ''}</span></li>`;
  }).join('');
}
$('#habits').onclick = async (e) => {
  const li = e.target.closest('li[data-id]');
  if (!li) return;
  const id = li.dataset.id, val = !habitDone(S.date, id);
  if (DEMO || !S.fb) {
    S.days[S.date] = S.days[S.date] || { date: S.date, meals: [], workouts: [], notes: [] };
    S.days[S.date].habits = { ...(S.days[S.date].habits || {}), [id]: val };
    renderAll();
    return;
  }
  const { fs, db, uid } = S.fb;
  li.classList.toggle('on', val);
  await fs.setDoc(fs.doc(db, 'users', uid, 'glowup_days', S.date), { date: S.date, habits: { [id]: val }, updatedAt: new Date().toISOString() }, { merge: true });
};

// ---------- Wyzwanie tygodnia ----------
function challengeDayOk(c, date) {
  const d = S.days[date];
  if (!d) return false;
  const t = c.dailyTarget;
  switch (c.metric) {
    case 'woda': return (d.waterMl || 0) >= (t || goals().water);
    case 'białko': return (d.protein || 0) >= (t || goals().protein || 120);
    case 'kroki': return (d.steps || 0) >= (t || 8000);
    case 'sen': return (d.sleepH || 0) >= (t || 7);
    case 'treningi': return (d.workouts || []).length > 0;
    case 'nawyk': {
      const h = (S.profile.habits || []).find((x) => norm(x.name).includes(norm(c.habit)) || norm(c.habit).includes(norm(x.name)));
      return h ? !!d.habits?.[h.id] : false;
    }
    default: return false;
  }
}
function renderChallenge() {
  const c = S.profile.challenge, el = $('#challenge');
  if (!c) {
    el.innerHTML = '<p class="muted">Bot ustawi Ci wyzwanie w niedzielnym podsumowaniu. Możesz też napisać: „daj mi wyzwanie na ten tydzień”.</p>';
    $('#challenge-left').textContent = '';
    return;
  }
  const today = todayISO();
  const days = Array.from({ length: 7 }, (_, i) => addDays(c.start, i));
  const auto = c.metric && c.metric !== 'inne';
  const ok = days.filter((d) => d <= today && challengeDayOk(c, d)).length;
  const target = c.targetDays || 7;
  const left = Math.max(0, Math.round((new Date(c.end + 'T12:00:00') - new Date(today + 'T12:00:00')) / 864e5));
  $('#challenge-left').textContent = today > c.end ? 'zakończone' : left === 0 ? 'ostatni dzień' : `${left} ${left === 1 ? 'dzień' : 'dni'} do końca`;
  el.innerHTML = `<div class="challenge-title">${esc(c.title)}</div>
    ${c.description ? `<p class="muted small" style="margin:0">${esc(c.description)}</p>` : ''}
    ${auto ? `<div class="dots">${days.map((d) => `<i class="${d > today ? '' : challengeDayOk(c, d) ? 'ok' : d < today ? 'fail' : ''}${d === today ? ' today' : ''}" title="${short(d)}"></i>`).join('')}</div>
    <div class="tile-val" style="margin:0"><b>${ok}</b><span>/ ${target} ${c.metric === 'treningi' ? 'treningów' : 'dni'} ${ok >= target ? '· zaliczone 🎉' : ''}</span></div>` : ''}`;
}

// ---------- Cele roczne ----------
function latestWeight() { const w = countedDays().filter((d) => d.weightKg); return w.length ? w.at(-1).weightKg : null; }
function firstWeight() { const w = Object.values(S.days).filter((d) => d.weightKg).sort((a, b) => (a.date < b.date ? -1 : 1)); return w.length ? w[0].weightKg : null; }
function bestFor(exercise) {
  let best = 0;
  const k = norm(exercise);
  countedDays().forEach((d) => (d.workouts || []).forEach((w) => (w.exercises || []).forEach((e) => {
    const n = norm(e.name);
    if ((n.includes(k) || k.includes(n)) && e.weightKg > best) best = e.weightKg;
  })));
  return best || null;
}
function workoutCount() { return countedDays().filter((d) => (d.workouts || []).length).length; }
function goalProgress(g) {
  let cur = g.current ?? null, pct = 0;
  if (g.kind === 'waga') {
    cur = latestWeight();
    const start = g.start ?? firstWeight();
    if (cur != null && start != null && g.target != null && start !== g.target) pct = (start - cur) / (start - g.target);
  } else if (g.kind === 'ciężar') {
    cur = bestFor(g.exercise || g.title);
    if (cur && g.target) pct = cur / g.target;
  } else if (g.kind === 'treningi') {
    cur = workoutCount();
    if (g.target) pct = cur / g.target;
  } else if (g.kind === 'tak/nie') {
    pct = g.done ? 1 : 0;
  } else if (g.target) {
    pct = (cur || 0) / g.target;
  }
  if (g.done) pct = 1;
  return { cur, pct: Math.max(0, Math.min(1, pct || 0)) };
}
function renderYearGoals() {
  const gs = S.profile.year_goals || [];
  const el = $('#year-goals');
  if (!gs.length) {
    el.innerHTML = '<div class="goal"><div class="t">Nie masz jeszcze celów na 2027</div><div class="k">Napisz botowi np.: „moje cele na 2027: zejść do 76 kg, wycisnąć 100 kg, 150 treningów” – pojawią się tutaj z paskami postępu.</div></div>';
    $('#year-progress').textContent = '';
    return;
  }
  const rows = gs.map((g) => ({ g, ...goalProgress(g) }));
  const avgPct = rows.reduce((s, r) => s + r.pct, 0) / rows.length;
  $('#year-progress').textContent = `średnio ${Math.round(avgPct * 100)}%`;
  const unit = (g) => g.unit || (g.kind === 'waga' || g.kind === 'ciężar' ? 'kg' : '');
  el.innerHTML = rows.map(({ g, cur, pct }) => `<div class="goal${pct >= 1 ? ' done' : ''}">
      <div class="top"><span class="t">${pct >= 1 ? '✅ ' : ''}${esc(g.title)}</span><span class="v">${g.kind === 'tak/nie' ? (g.done ? 'zrobione' : 'w trakcie') : `${cur != null ? fmt(cur, 1).replace(/,0$/, '') : '—'} / ${g.target != null ? fmt(g.target, 1).replace(/,0$/, '') : '?'} ${esc(unit(g))}`}</span></div>
      <div class="bar"><i style="width:${Math.round(pct * 100)}%"></i></div>
      <div class="k">${Math.round(pct * 100)}%${g.kind === 'waga' ? ' · liczone z Twoich ważeń' : g.kind === 'ciężar' ? ' · z rekordów na treningach' : g.kind === 'treningi' ? ' · liczone automatycznie' : ''}</div>
    </div>`).join('');
}

// ---------- Dodatkowe wykresy ----------
let liftChoice = null;
function exerciseList() {
  const cnt = {};
  countedDays().forEach((d) => (d.workouts || []).forEach((w) => (w.exercises || []).forEach((e) => {
    if (!e.weightKg) return;
    const k = norm(e.name);
    cnt[k] = cnt[k] || { name: e.name, n: 0 };
    cnt[k].n++;
  })));
  return Object.entries(cnt).sort((a, b) => b[1].n - a[1].n);
}
function renderExtraCharts() {
  const n = S.range;
  const sl = series((d) => d?.sleepH, n);
  $('#sleep-avg').textContent = `śr. ${fmt(avg(sl.values), 1)} h`;
  drawChart('#c-sleep', 'bar', sl, '#7c8cff', 'h', S.profile.sleep_goal_h || 7.5);

  const wl = series((d) => d?.measurements?.waistCm, Math.max(n, 90));
  const wv = wl.values.filter((v) => v != null);
  $('#waist-empty').classList.toggle('hidden', wv.length > 0);
  $('#waist-delta').textContent = wv.length > 1 ? `${wv.at(-1) - wv[0] > 0 ? '+' : ''}${fmt(wv.at(-1) - wv[0], 1)} cm` : '';
  drawChart('#c-waist', 'line', wl, '#f5a54a', 'cm', null);

  const list = exerciseList(), sel = $('#lift-select');
  if (!liftChoice || !list.some(([k]) => k === liftChoice)) liftChoice = list[0]?.[0] || null;
  sel.innerHTML = list.map(([k, v]) => `<option value="${esc(k)}"${k === liftChoice ? ' selected' : ''}>${esc(v.name)}</option>`).join('');
  sel.classList.toggle('hidden', !list.length);
  $('#lift-empty').classList.toggle('hidden', list.length > 0);
  const pts = [];
  countedDays().forEach((d) => {
    let best = 0;
    (d.workouts || []).forEach((w) => (w.exercises || []).forEach((e) => { if (norm(e.name) === liftChoice && e.weightKg > best) best = e.weightKg; }));
    if (best) pts.push([d.date, best]);
  });
  drawChart('#c-lift', 'line', { labels: pts.map((p) => p[0]), values: pts.map((p) => p[1]) }, '#c8f53c', 'kg', null);
}
$('#lift-select').onchange = (e) => { liftChoice = e.target.value; renderExtraCharts(); };

// ---------- Odznaki ----------
function maxRun(pred) {
  let best = 0, cur = 0, prev = null;
  countedDays().forEach((d) => {
    if (prev && addDays(prev, 1) !== d.date) cur = 0;
    cur = pred(d) ? cur + 1 : 0;
    best = Math.max(best, cur);
    prev = d.date;
  });
  return best;
}
function renderBadges() {
  const g = goals();
  const days = countedDays();
  const wc = workoutCount();
  const hs = S.profile.habits || [];
  const scoreRun = maxRun((d) => score(d).total >= 60);
  const fw = firstWeight(), lw = latestWeight();
  const waists = days.filter((d) => d.measurements?.waistCm).map((d) => d.measurements.waistCm);
  const allHabitsDays = hs.length ? days.filter((d) => hs.every((h) => d.habits?.[h.id])).length : 0;
  const lifts = exerciseList().length;
  const list = [
    ['🌱', 'Pierwszy krok', 'pierwszy zapisany dzień', days.length >= 1],
    ['🔥', 'Tydzień ognia', '7 dni z rzędu 60+', scoreRun >= 7],
    ['☄️', 'Miesiąc ognia', '30 dni z rzędu 60+', scoreRun >= 30],
    ['💯', 'Perfekcyjny dzień', 'wynik 100/100', days.some((d) => score(d).total >= 100)],
    ['💧', 'Nawodniony', '7 dni z rzędu cel wody', maxRun((d) => (d.waterMl || 0) >= g.water) >= 7],
    ['🥩', 'Białkowy tydzień', '7 dni z rzędu cel białka', g.protein ? maxRun((d) => (d.protein || 0) >= g.protein) >= 7 : false],
    ['😴', 'Wyspany', '7 nocy z rzędu 7 h+', maxRun((d) => (d.sleepH || 0) >= 7) >= 7],
    ['🏋️', '10 treningów', '', wc >= 10],
    ['💪', '50 treningów', '', wc >= 50],
    ['🦾', '100 treningów', '', wc >= 100],
    ['🏆', 'Siłacz', '5 ćwiczeń z ciężarem', lifts >= 5],
    ['✅', 'Nawykowiec', '30 dni wszystkich nawyków', allHabitsDays >= 30],
    ['⚖️', '−5 kg', 'od pierwszego ważenia', fw != null && lw != null && fw - lw >= 5],
    ['📏', '−5 cm talii', '', waists.length > 1 && waists[0] - waists.at(-1) >= 5],
    ['🗓️', '100 dni', 'glow upu od startu', isLive() && dayNumber() >= 100],
    ['👑', 'Cały rok', '365 dni glow upu', isLive() && dayNumber() >= 365],
  ];
  const got = list.filter((b) => b[3]).length;
  $('#badges-sum').textContent = `${got} / ${list.length}`;
  $('#badges').innerHTML = list.map(([e, n, d, ok]) => `<div class="badge${ok ? ' got' : ''}" title="${esc(d || n)}"><div class="e">${e}</div><div class="n">${esc(n)}</div>${d ? `<div class="d">${esc(d)}</div>` : ''}</div>`).join('');
}

function renderV2() {
  renderHabits();
  renderChallenge();
  renderYearGoals();
  if (window.Chart) renderExtraCharts();
  renderBadges();
}

// ---------- Dane: demo ----------
function demoData() {
  let seed = 7;
  const rnd = () => ((seed = (seed * 16807) % 2147483647) / 2147483647);
  S.profile = {
    main_goal: 'Zbudować formę na lato', target_weight_kg: 76, water_goal_ml: 3000, kcal_goal: 2400, protein_goal_g: 150, workouts_per_week: 4, training_plan: 'PN góra, WT dół, CZW góra, PT dół',
    habits: [{ id: 'h1', name: 'Kreatyna', emoji: '💊' }, { id: 'h2', name: 'Skincare wieczorem', emoji: '🧴' }, { id: 'h3', name: '10 min rozciągania', emoji: '🧘' }, { id: 'h4', name: 'Bez słodyczy', emoji: '🍫' }],
    year_goals: [
      { id: 'g1', title: 'Zejść do 76 kg', kind: 'waga', target: 76, start: 81.2, unit: 'kg' },
      { id: 'g2', title: 'Wycisnąć 80 kg na klatę', kind: 'ciężar', exercise: 'Wyciskanie sztangi', target: 80 },
      { id: 'g3', title: '150 treningów', kind: 'treningi', target: 150, unit: 'treningów' },
      { id: 'g4', title: 'Przeczytać 12 książek', kind: 'liczba', target: 12, current: 3, unit: 'książek' },
    ],
    challenge: { title: '3 litry wody codziennie', description: 'Nawodnienie = energia i lepsza skóra. Liczy się każdy dzień z 3 l.', metric: 'woda', dailyTarget: 3000, targetDays: 6, start: addDays(todayISO(), -3), end: addDays(todayISO(), 3) },
  };
  let weight = 81.2, bench = 60;
  const plan = { 1: 'Góra – klata, plecy', 2: 'Dół – nogi', 4: 'Góra – barki, ręce', 5: 'Dół + brzuch' };
  for (let i = 89; i >= 0; i--) {
    const date = addDays(todayISO(), -i);
    if (i > 70 && rnd() < .5) continue;
    const dow = new Date(date + 'T12:00:00').getDay();
    const meals = [
      { name: 'Owsianka z odżywką i bananem', type: 'śniadanie', kcal: 520, protein: 38 },
      { name: 'Kurczak, ryż, brokuł', type: 'obiad', kcal: 700 + Math.round(rnd() * 150), protein: 52 },
      { name: rnd() < .3 ? 'Kebab w bułce' : 'Twarożek z pieczywem', type: 'kolacja', kcal: 450 + Math.round(rnd() * 450), protein: 30 },
      { name: 'Skyr + orzechy', type: 'przekąska', kcal: 280, protein: 22 },
    ].slice(0, i === 0 ? 2 : 4);
    const workouts = plan[dow] && rnd() < .85 ? [{ type: 'siłownia', title: plan[dow], durationMin: 60 + Math.round(rnd() * 25), exercises: dow === 1 ? [{ name: 'Wyciskanie sztangi', sets: 4, reps: 8, weightKg: (bench += .4 * rnd()) }, { name: 'Wiosłowanie', sets: 4, reps: 10, weightKg: 55 }] : dow === 2 ? [{ name: 'Przysiad', sets: 4, reps: 6, weightKg: 80 + Math.round((89 - i) / 6) }] : [] }] : [];
    weight -= 0.06 + (rnd() - .5) * .25;
    S.days[date] = {
      date, meals, workouts, notes: rnd() < .2 ? [{ text: 'Dobry dzień, dużo energii na treningu.' }] : [],
      waterMl: i === 0 ? 1250 : 1800 + Math.round(rnd() * 1400 / 250) * 250,
      kcal: meals.reduce((s, m) => s + m.kcal, 0), protein: meals.reduce((s, m) => s + m.protein, 0),
      weightKg: rnd() < .6 ? Math.round(weight * 10) / 10 : undefined, sleepH: Math.round((6 + rnd() * 2.5) * 2) / 2, mood: 3 + Math.round(rnd() * 2),
      habits: { h1: rnd() < .9, h2: rnd() < .75, h3: rnd() < .5, h4: rnd() < .7 },
      measurements: dow === 0 ? { waistCm: Math.round((88 - (89 - i) / 18 + rnd() * .6) * 10) / 10 } : undefined,
    };
  }
}

// ---------- Dane: Firebase ----------
async function startFirebase() {
  const [{ initializeApp }, A, fs] = await Promise.all([
    import(FB + 'firebase-app.js'), import(FB + 'firebase-auth.js'), import(FB + 'firebase-firestore.js'),
  ]);
  const app = initializeApp(firebaseConfig);
  const auth = A.getAuth(app);
  const db = fs.initializeFirestore(app, { localCache: fs.persistentLocalCache({ tabManager: fs.persistentMultipleTabManager() }) });
  const provider = new A.GoogleAuthProvider();

  $('#btn-login').onclick = async () => {
    try { await A.signInWithPopup(auth, provider); } catch (e) {
      if (['auth/popup-blocked', 'auth/operation-not-supported-in-this-environment', 'auth/cancelled-popup-request'].includes(e.code)) await A.signInWithRedirect(auth, provider);
      else if (e.code !== 'auth/popup-closed-by-user') showErr('Nie udało się zalogować: ' + (e.message || e.code));
    }
  };
  A.getRedirectResult(auth).catch((e) => showErr('Błąd logowania: ' + (e.message || e.code)));
  $('#btn-logout').onclick = () => A.signOut(auth);

  let unsub = [];
  A.onAuthStateChanged(auth, (user) => {
    unsub.forEach((u) => u()); unsub = [];
    $('#splash').classList.add('hidden');
    if (!user) { $('#login').classList.remove('hidden'); $('#app').classList.add('hidden'); return; }
    $('#login').classList.add('hidden'); $('#app').classList.remove('hidden');
    S.fb = { fs, db, uid: user.uid };
    console.log('Twój Firebase UID (do .env bota):', user.uid);
    const from = addDays(todayISO(), -400);
    unsub.push(fs.onSnapshot(fs.query(fs.collection(db, 'users', user.uid, 'glowup_days'), fs.where('date', '>=', from)), (snap) => {
      S.days = {}; snap.docs.forEach((d) => { S.days[d.id] = d.data(); }); renderAll();
    }, (e) => showFatal(e)));
    unsub.push(fs.onSnapshot(fs.doc(db, 'users', user.uid, 'glowup_meta', 'profile'), (snap) => {
      S.profile = snap.exists() ? snap.data() : {}; renderAll();
    }, (e) => showFatal(e)));
  });
}

function showErr(msg) { const el = $('#login-error'); el.textContent = msg; el.classList.remove('hidden'); }
function showFatal(e) {
  console.error(e);
  $('#score-hint').textContent = e.code === 'permission-denied' ? 'Brak dostępu do danych – to konto nie ma uprawnień w regułach Firebase.' : 'Błąd ładowania danych: ' + (e.message || e.code);
}

if (DEMO) {
  demoData();
  $('#splash').classList.add('hidden');
  $('#app').classList.remove('hidden');
  $('#demo-banner').classList.remove('hidden');
  $('#btn-logout').classList.add('hidden');
  renderAll();
} else {
  startFirebase().catch((e) => { $('#splash').classList.add('hidden'); $('#login').classList.remove('hidden'); showErr('Nie udało się załadować Firebase: ' + e.message); });
}

if ('serviceWorker' in navigator && !DEMO) navigator.serviceWorker.register('sw.js').catch(() => {});
