const DAYS = ['Minggu','Senin','Selasa','Rabu','Kamis','Jumat','Sabtu'];
const STORAGE_KEY = 'habit-tracker-pro-v1';
const MONTH = 7; // Agustus
const YEAR = 2026;

const plan = {
  Senin: ['SKD + 1-2 Try Out', 'Lari 5 km', 'Angkat beban 50 kanan+kiri', 'Pull up beban 20x'],
  Selasa: ['SKB (materi sering keluar)', 'Lari 5 km', 'Angkat beban 50 kanan+kiri', 'Pull up beban 20x'],
  Rabu: ['SKD + 1-2 Try Out', 'Lari 5 km', 'Angkat beban 50 kanan+kiri', 'Pull up beban 20x'],
  Kamis: ['SKB (materi sering keluar)', 'Lari 5 km', 'Angkat beban 50 kanan+kiri', 'Pull up beban 20x'],
  Jumat: ['SKD + 1-2 Try Out', 'Lari 5 km', 'Angkat beban 50 kanan+kiri', 'Pull up beban 20x'],
  Sabtu: ['SKB (materi sering keluar)', 'Lari 5 km', 'Angkat beban 50 kanan+kiri', 'Pull up beban 20x'],
  Minggu: ['FULL ISTIRAHAT / REST DAY']
};

const achievementDefs = [
  { id: 'first-day', title: 'Hari Pertama', desc: 'Selesaikan 1 checklist', target: 1 },
  { id: 'xp-100', title: 'XP 100', desc: 'Kumpulkan 100 XP', target: 100 },
  { id: 'streak-7', title: 'Streak 7', desc: '7 hari berturut-turut', target: 7 },
  { id: 'streak-14', title: 'Streak 14', desc: '14 hari berturut-turut', target: 14 },
  { id: 'streak-30', title: 'Streak 30', desc: '30 hari berturut-turut', target: 30 },
];

function defaultState() {
  const days = [];
  for (let day = 1; day <= 30; day++) {
    const date = new Date(YEAR, MONTH, day);
    const weekday = DAYS[date.getDay()];
    const tasks = plan[weekday] || [];
    days.push({
      day,
      weekday,
      tasks: tasks.map((task, index) => ({ id: `${day}-${index}`, label: task, done: false })),
    });
  }
  return {
    xp: 0,
    level: 1,
    days,
    unlocked: [],
    lastCelebrated: null,
  };
}

function loadState() {
  const raw = localStorage.getItem(STORAGE_KEY);
  if (!raw) return defaultState();
  try {
    const parsed = JSON.parse(raw);
    const base = defaultState();
    base.xp = parsed.xp ?? 0;
    base.level = parsed.level ?? 1;
    base.unlocked = Array.isArray(parsed.unlocked) ? parsed.unlocked : [];
    base.lastCelebrated = parsed.lastCelebrated ?? null;
    if (Array.isArray(parsed.days)) {
      parsed.days.forEach((savedDay) => {
        const idx = base.days.findIndex((d) => d.day === savedDay.day);
        if (idx >= 0 && Array.isArray(savedDay.tasks)) {
          base.days[idx].tasks = base.days[idx].tasks.map((task) => {
            const match = savedDay.tasks.find((t) => t.id === task.id);
            return match ? { ...task, done: !!match.done } : task;
          });
        }
      });
    }
    return base;
  } catch {
    return defaultState();
  }
}

let state = loadState();
let chart = null;
let activeView = 'dashboard';

const tbody = document.querySelector('#habitTable tbody');
const calendarGrid = document.getElementById('calendarGrid');
const badgeList = document.getElementById('badgeList');
const achievementGrid = document.getElementById('achievementGrid');

function saveState() {
  localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
}

function dayCompletion(day) {
  if (!day.tasks.length) return 100;
  return Math.round((day.tasks.filter((t) => t.done).length / day.tasks.length) * 100);
}

function monthlyProgress() {
  const totalTasks = state.days.reduce((sum, d) => sum + d.tasks.length, 0);
  const doneTasks = state.days.reduce((sum, d) => sum + d.tasks.filter((t) => t.done).length, 0);
  return { totalTasks, doneTasks, pct: totalTasks ? Math.round((doneTasks / totalTasks) * 100) : 0 };
}

function currentStreak() {
  let streak = 0;
  for (const day of state.days) {
    if (day.tasks.length === 0) {
      streak += 1;
      continue;
    }
    if (dayCompletion(day) === 100) streak += 1;
    else streak = 0;
  }
  return streak;
}

function xpForCompletedTasks() {
  return state.days.reduce((sum, d) => sum + d.tasks.filter((t) => t.done).length * 10, 0);
}

function levelFromXp(xp) {
  return Math.max(1, Math.floor(xp / 100) + 1);
}

function updateBadgeState() {
  const streak = currentStreak();
  const xp = xpForCompletedTasks();
  const newlyUnlocked = [];
  const checks = [
    { id: 'first-day', met: state.days.some((d) => d.tasks.some((t) => t.done)) },
    { id: 'xp-100', met: xp >= 100 },
    { id: 'streak-7', met: streak >= 7 },
    { id: 'streak-14', met: streak >= 14 },
    { id: 'streak-30', met: streak >= 30 },
  ];
  checks.forEach(({ id, met }) => {
    if (met && !state.unlocked.includes(id)) newlyUnlocked.push(id);
  });
  state.unlocked = Array.from(new Set([...state.unlocked, ...newlyUnlocked]));
  return newlyUnlocked;
}

function renderTable() {
  tbody.innerHTML = '';
  state.days.forEach((day) => {
    const tr = document.createElement('tr');
    const cells = [
      `<td>${day.day} Agustus</td>`,
      `<td>${day.weekday}</td>`,
    ];
    const tasks = day.tasks.length ? day.tasks : [{ label: 'REST DAY', done: true, id: `${day.day}-rest` }];
    for (let i = 0; i < 4; i++) {
      const task = tasks[i];
      if (!task) {
        cells.push('<td>-</td>');
        continue;
      }
      if (day.weekday === 'Minggu') {
        cells.push('<td class="rest">REST</td>');
        continue;
      }
      cells.push(`
        <td>
          <label class="check-wrap">
            <input type="checkbox" data-day="${day.day}" data-task="${task.id}" ${task.done ? 'checked' : ''}>
            <span>${task.label}</span>
          </label>
        </td>
      `);
    }
    tr.innerHTML = cells.join('');
    tbody.appendChild(tr);
  });

  tbody.querySelectorAll('input[type="checkbox"]').forEach((input) => {
    input.addEventListener('change', (e) => {
      const dayNum = Number(e.target.dataset.day);
      const taskId = e.target.dataset.task;
      const day = state.days.find((d) => d.day === dayNum);
      const task = day?.tasks.find((t) => t.id === taskId);
      if (!task) return;
      task.done = e.target.checked;
      state.xp = xpForCompletedTasks();
      state.level = levelFromXp(state.xp);
      const newlyUnlocked = updateBadgeState();
      saveState();
      renderAll(newlyUnlocked);
    });
  });
}

function renderCalendar() {
  calendarGrid.innerHTML = '';
  state.days.forEach((day) => {
    const completion = dayCompletion(day);
    const card = document.createElement('div');
    card.className = `calendar-day ${completion === 100 ? 'done' : completion > 0 ? 'partial' : ''}`;
    card.innerHTML = `
      <div class="day-top"><strong>${day.day}</strong><span>${completion}%</span></div>
      <div class="muted">${day.weekday}</div>
      <div class="mini-bar"><span style="width:${completion}%"></span></div>
    `;
    calendarGrid.appendChild(card);
  });
}

function renderAchievements() {
  achievementGrid.innerHTML = '';
  achievementDefs.forEach((ach) => {
    const unlocked = state.unlocked.includes(ach.id);
    const el = document.createElement('div');
    el.className = `achievement-card ${unlocked ? 'unlocked' : ''}`;
    el.innerHTML = `
      <div class="badge-icon">${unlocked ? '🏅' : '🔒'}</div>
      <div><strong>${ach.title}</strong></div>
      <div class="muted">${ach.desc}</div>
    `;
    achievementGrid.appendChild(el);
  });

  badgeList.innerHTML = state.unlocked.length
    ? state.unlocked.map((id) => `<div class="badge-pill">${achievementDefs.find((a) => a.id === id)?.title || id}</div>`).join('')
    : '<div class="muted">Belum ada badge.</div>';
}

function updateChart() {
  const ctx = document.getElementById('progressChart');
  const data = state.days.map((d) => dayCompletion(d));
  if (chart) chart.destroy();
  chart = new Chart(ctx, {
    type: 'line',
    data: {
      labels: state.days.map((d) => d.day),
      datasets: [{
        label: 'Progress %',
        data,
        borderColor: '#22c55e',
        backgroundColor: 'rgba(34,197,94,0.2)',
        fill: true,
        tension: 0.35,
      }]
    },
    options: {
      responsive: true,
      plugins: { legend: { display: false } },
      scales: {
        y: { min: 0, max: 100, ticks: { color: '#94a3b8' }, grid: { color: '#1f2937' } },
        x: { ticks: { color: '#94a3b8' }, grid: { color: '#1f2937' } },
      }
    }
  });
}

function updateSummary() {
  const progress = monthlyProgress();
  const streak = currentStreak();
  const xp = xpForCompletedTasks();
  const level = levelFromXp(xp);
  const xpIntoLevel = xp % 100;

  document.getElementById('dailyProgress').textContent = `${Math.round(state.days.find(d => d.day === new Date().getDate()) ? dayCompletion(state.days.find(d => d.day === new Date().getDate())) : 0)}%`;
  document.getElementById('monthlyProgress').textContent = `${progress.pct}%`;
  document.getElementById('doneCount').textContent = `${progress.doneTasks}/${progress.totalTasks}`;
  document.getElementById('xpValue').textContent = xp;
  document.getElementById('levelValue').textContent = level;
  document.getElementById('streakValue').textContent = streak;
  document.getElementById('xpPercent').textContent = `${xpIntoLevel}%`;
  document.querySelector('.xp-ring').style.background = `conic-gradient(#22c55e ${xpIntoLevel * 3.6}deg, #1f2937 0deg)`;
  document.getElementById('monthPill').textContent = `${progress.pct}%`;
  document.getElementById('streakBadge').textContent = streak >= 30 ? 'Badge 30 hari' : streak >= 14 ? 'Badge 14 hari' : streak >= 7 ? 'Badge 7 hari' : 'Belum ada badge';
}

function celebrateIfNeeded() {
  const today = new Date().getDate();
  const day = state.days.find((d) => d.day === today);
  if (!day || day.tasks.length === 0) return;
  const key = `${today}-${dayCompletion(day)}`;
  if (dayCompletion(day) === 100 && state.lastCelebrated !== key) {
    state.lastCelebrated = key;
    saveState();
    if (window.confetti) {
      confetti({ particleCount: 140, spread: 90, origin: { y: 0.65 } });
    }
  }
}

function setView(view) {
  activeView = view;
  document.querySelectorAll('.view, #dashboardView').forEach((el) => {
    el.style.display = 'none';
  });
  const map = {
    dashboard: document.getElementById('dashboardView'),
    calendar: document.getElementById('calendarView'),
    achievements: document.getElementById('achievementsView'),
  };
  map[view].style.display = view === 'dashboard' ? 'grid' : 'block';
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.classList.toggle('active', btn.dataset.view === view);
  });
}

function renderAll(newlyUnlocked = []) {
  renderTable();
  renderCalendar();
  renderAchievements();
  updateChart();
  updateSummary();
  celebrateIfNeeded();
  if (newlyUnlocked.length && window.confetti) confetti({ particleCount: 80, spread: 70 });
}

function initNav() {
  document.querySelectorAll('.nav-item').forEach((btn) => {
    btn.addEventListener('click', () => setView(btn.dataset.view));
  });
  document.getElementById('printBtn').addEventListener('click', () => window.print());
}

initNav();
updateBadgeState();
renderAll();
setView('dashboard');
