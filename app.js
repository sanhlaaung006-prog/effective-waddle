/* ============================================================
   NovaDash — app.js
   Vanilla JavaScript: state in localStorage, DOM rendering,
   SVG progress rings, a timestamp-based Pomodoro timer,
   Web Audio beeps, and the Intl API for Mandalay time.
   ============================================================ */
"use strict";

/* ---------- Tiny storage helpers (never crash on bad data) ---------- */
const store = {
  get(key, fallback) {
    try {
      const raw = localStorage.getItem(key);
      return raw === null ? fallback : JSON.parse(raw);
    } catch {
      return fallback;
    }
  },
  set(key, value) {
    try { localStorage.setItem(key, JSON.stringify(value)); } catch { /* storage full/blocked */ }
  },
};

/* Escape user text before injecting into HTML (XSS-safe rendering) */
function esc(text) {
  const div = document.createElement("div");
  div.textContent = String(text);
  return div.innerHTML;
}

const $ = (id) => document.getElementById(id);
const fmtMoney = (n) => new Intl.NumberFormat("en-US").format(Math.round(n));
const RING_C = 2 * Math.PI * 52; // circumference of the r=52 SVG circles

/* ---------- Dates in Asia/Yangon (Mandalay) ---------- */
function yangonNow() {
  return new Date(new Date().toLocaleString("en-US", { timeZone: "Asia/Yangon" }));
}
function todayKey() {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Yangon" }).format(new Date());
}

/* ============================================================
   Theme
   ============================================================ */
const themeToggle = $("themeToggle");
function applyTheme(theme) {
  document.documentElement.dataset.theme = theme;
  themeToggle.textContent = theme === "dark" ? "☀️" : "🌙";
  themeToggle.setAttribute("aria-label", theme === "dark" ? "Switch to light theme" : "Switch to dark theme");
}
applyTheme(
  store.get("novadash_theme", window.matchMedia("(prefers-color-scheme: light)").matches ? "light" : "dark")
);
themeToggle.addEventListener("click", () => {
  const next = document.documentElement.dataset.theme === "dark" ? "light" : "dark";
  store.set("novadash_theme", next);
  applyTheme(next);
});

/* ============================================================
   Clock + greeting + daily quote
   ============================================================ */
const QUOTES = [
  "Small steps every day beat big plans once a month.",
  "Focus is saying no to a hundred good ideas.",
  "Done is better than perfect — ship it, then improve it.",
  "Your future self is watching you right now. Make them proud.",
  "Discipline is choosing what you want most over what you want now.",
  "Start where you are. Use what you have. Do what you can.",
  "Progress, not perfection.",
];

function tickClock() {
  const now = new Date();
  $("clockTime").textContent = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon", hour: "2-digit", minute: "2-digit", second: "2-digit", hour12: true,
  }).format(now);
  $("clockDate").textContent = new Intl.DateTimeFormat("en-GB", {
    timeZone: "Asia/Yangon", weekday: "short", day: "numeric", month: "short",
  }).format(now) + " · Mandalay";

  const hour = yangonNow().getHours();
  const name = hour < 12 ? "Good morning" : hour < 17 ? "Good afternoon" : "Good evening";
  $("greeting").textContent = `${name} 👋`;

  const start = new Date(now.getFullYear(), 0, 0);
  const dayOfYear = Math.floor((now - start) / 86400000);
  $("quote").textContent = "“" + QUOTES[dayOfYear % QUOTES.length] + "”";
}
tickClock();
setInterval(tickClock, 1000);

/* ============================================================
   Tasks
   ============================================================ */
const SEED_TASKS = [
  { id: 1, text: "Design the homepage hero section", prio: "high", done: false },
  { id: 2, text: "Review this month's budget report", prio: "medium", done: false },
  { id: 3, text: "Morning workout — 30 minutes", prio: "medium", done: true },
  { id: 4, text: "Call the printer about the flyers", prio: "low", done: false },
  { id: 5, text: "Water the plants 🌿", prio: "low", done: true },
];

let tasks = store.get("novadash_tasks_v1", null);
if (!Array.isArray(tasks)) { tasks = SEED_TASKS; store.set("novadash_tasks_v1", tasks); }

let taskFilter = "all";

function saveTasks() { store.set("novadash_tasks_v1", tasks); }

function renderTasks() {
  const list = $("taskList");
  const visible = tasks.filter((t) =>
    taskFilter === "all" ? true : taskFilter === "active" ? !t.done : t.done
  );

  list.innerHTML = visible.map((t) => `
    <li class="task-item ${t.done ? "done" : ""}" data-id="${t.id}">
      <button type="button" class="task-check" data-action="toggle" aria-label="Toggle task">${t.done ? "✓" : ""}</button>
      <span class="task-text">${esc(t.text)}</span>
      <span class="prio prio-${esc(t.prio)}">${esc(t.prio)}</span>
      <button type="button" class="icon-delete" data-action="delete" aria-label="Delete task">✕</button>
    </li>`).join("");

  $("taskEmpty").classList.toggle("hidden", visible.length > 0);

  const doneCount = tasks.filter((t) => t.done).length;
  const pct = tasks.length ? Math.round((doneCount / tasks.length) * 100) : 0;

  $("taskSummary").textContent =
    `${doneCount} of ${tasks.length} done` + (tasks.length ? ` · ${pct}% complete` : "");
  $("heroPct").textContent = pct + "%";
  $("heroDone").textContent = `${doneCount} of ${tasks.length} done`;
  $("heroRing").style.strokeDashoffset = String(RING_C * (1 - pct / 100));
  $("heroBar").style.width = pct + "%";
  $("statDone").textContent = String(doneCount);
}

$("taskList").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action]");
  if (!btn) return;
  const id = Number(btn.closest(".task-item").dataset.id);
  if (btn.dataset.action === "toggle") {
    tasks = tasks.map((t) => (t.id === id ? { ...t, done: !t.done } : t));
  } else if (btn.dataset.action === "delete") {
    tasks = tasks.filter((t) => t.id !== id);
  }
  saveTasks();
  renderTasks();
});

$("taskForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const text = $("taskInput").value.trim();
  if (!text) return;
  tasks.unshift({ id: Date.now(), text, prio: $("taskPriority").value, done: false });
  $("taskInput").value = "";
  saveTasks();
  renderTasks();
  $("taskInput").focus();
});

document.querySelectorAll("[data-filter]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-filter]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    taskFilter = btn.dataset.filter;
    renderTasks();
  });
});

$("clearDone").addEventListener("click", () => {
  tasks = tasks.filter((t) => !t.done);
  saveTasks();
  renderTasks();
});

/* ============================================================
   Pomodoro timer (timestamp-based, so it stays accurate
   even if the browser tab throttles setInterval)
   ============================================================ */
const MODES = {
  focus: { label: "Focus", seconds: 25 * 60 },
  short: { label: "Break", seconds: 5 * 60 },
  long:  { label: "Long break", seconds: 15 * 60 },
};

let timerMode = "focus";
let timerTotal = MODES.focus.seconds;
let timerEndAt = null;      // epoch ms when the running timer finishes
let timerRemaining = timerTotal; // seconds left while paused
let timerId = null;

const focusKey = "novadash_focus_" + todayKey();
let focusToday = store.get(focusKey, { minutes: 0, sessions: 0 });

function saveFocus() { store.set(focusKey, focusToday); }
function renderFocusStat() {
  $("statFocus").textContent = focusToday.minutes + "m";
  $("sessionCount").textContent = `${focusToday.sessions} session${focusToday.sessions === 1 ? "" : "s"} today`;
}

function fmtTime(totalSeconds) {
  const m = Math.floor(totalSeconds / 60);
  const s = totalSeconds % 60;
  return `${String(m).padStart(2, "0")}:${String(s).padStart(2, "0")}`;
}

function renderTimer() {
  $("timerDisplay").textContent = fmtTime(timerRemaining);
  $("timerRing").style.strokeDashoffset =
    String(RING_C * (1 - timerRemaining / timerTotal));
  $("timerToggle").textContent = timerId ? "⏸ Pause" : timerRemaining < timerTotal ? "▶ Resume" : "▶ Start";
  $("timerState").textContent = timerId ? "Running…" : timerRemaining === 0 ? "Finished 🎉" : "Ready";
  document.title = timerId ? `${fmtTime(timerRemaining)} · ${MODES[timerMode].label} — NovaDash` : "NovaDash — Personal Command Center";
}

function beep(times = 3) {
  try {
    const ctx = new (window.AudioContext || window.webkitAudioContext)();
    for (let i = 0; i < times; i++) {
      const osc = ctx.createOscillator();
      const gain = ctx.createGain();
      osc.frequency.value = 880;
      gain.gain.value = 0.12;
      osc.connect(gain).connect(ctx.destination);
      osc.start(ctx.currentTime + i * 0.22);
      osc.stop(ctx.currentTime + i * 0.22 + 0.16);
    }
  } catch { /* audio not available — visual state still updates */ }
}

function stopTimerInterval() {
  clearInterval(timerId);
  timerId = null;
}

function onTimerFinish() {
  stopTimerInterval();
  timerRemaining = 0;
  beep(3);
  if (timerMode === "focus") {
    focusToday.minutes += Math.round(timerTotal / 60);
    focusToday.sessions += 1;
    saveFocus();
    renderFocusStat();
  }
  renderTimer();
}

function timerTick() {
  timerRemaining = Math.max(0, Math.round((timerEndAt - Date.now()) / 1000));
  if (timerRemaining <= 0) { onTimerFinish(); return; }
  renderTimer();
}

$("timerToggle").addEventListener("click", () => {
  if (timerId) {
    stopTimerInterval();
    timerRemaining = Math.max(0, Math.round((timerEndAt - Date.now()) / 1000));
  } else {
    if (timerRemaining <= 0) timerRemaining = timerTotal;
    timerEndAt = Date.now() + timerRemaining * 1000;
    timerId = setInterval(timerTick, 250);
  }
  renderTimer();
});

$("timerReset").addEventListener("click", () => {
  stopTimerInterval();
  timerRemaining = timerTotal;
  renderTimer();
});

document.querySelectorAll("[data-mode]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll("[data-mode]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    timerMode = btn.dataset.mode;
    timerTotal = MODES[timerMode].seconds;
    $("modeBadge").textContent = MODES[timerMode].label;
    stopTimerInterval();
    timerRemaining = timerTotal;
    renderTimer();
  });
});

/* ============================================================
   Expenses + category chart (pure CSS bars)
   ============================================================ */
const CAT_COLORS = {
  Food: "#5b8cff", Transport: "#a06bff", Bills: "#ffb340",
  Shopping: "#ff6b7a", Health: "#3ddc97", Other: "#9aa5c7",
};

const SEED_EXPENSES = [
  { id: 1, label: "Morning coffee", amount: 4500, cat: "Food" },
  { id: 2, label: "Bus fare to office", amount: 8000, cat: "Transport" },
  { id: 3, label: "Groceries at the market", amount: 25000, cat: "Food" },
  { id: 4, label: "Internet bill", amount: 15000, cat: "Bills" },
];

let expenses = store.get("novadash_expenses_v1", null);
if (!Array.isArray(expenses)) { expenses = SEED_EXPENSES; store.set("novadash_expenses_v1", expenses); }

function saveExpenses() { store.set("novadash_expenses_v1", expenses); }

function renderExpenses() {
  const total = expenses.reduce((sum, e) => sum + Number(e.amount || 0), 0);
  $("expenseTotal").textContent = fmtMoney(total) + " MMK";
  $("expenseCount").textContent = `${expenses.length} item${expenses.length === 1 ? "" : "s"}`;
  $("statSpent").textContent = fmtMoney(total);

  /* Category totals → bar widths relative to the biggest category */
  const byCat = {};
  expenses.forEach((e) => { byCat[e.cat] = (byCat[e.cat] || 0) + Number(e.amount || 0); });
  const entries = Object.entries(byCat).sort((a, b) => b[1] - a[1]);
  const max = entries.length ? entries[0][1] : 1;

  $("categoryChart").innerHTML = entries.map(([cat, amt]) => `
    <div class="chart-row">
      <span class="chart-label">${esc(cat)}</span>
      <div class="chart-track"><div class="chart-fill" style="width:${Math.max(3, (amt / max) * 100)}%; background:${CAT_COLORS[esc(cat)] || CAT_COLORS.Other}"></div></div>
      <span class="chart-amount">${fmtMoney(amt)}</span>
    </div>`).join("");

  $("expenseList").innerHTML = expenses.map((e) => `
    <li class="expense-item" data-id="${e.id}">
      <span class="dot" style="background:${CAT_COLORS[esc(e.cat)] || CAT_COLORS.Other}"></span>
      <span class="expense-label">${esc(e.label)} <span class="expense-cat">· ${esc(e.cat)}</span></span>
      <span class="expense-amount">${fmtMoney(e.amount)}</span>
      <button type="button" class="icon-delete" data-action="delete-exp" aria-label="Delete expense">✕</button>
    </li>`).join("");

  $("expenseEmpty").classList.toggle("hidden", expenses.length > 0);
}

$("expenseForm").addEventListener("submit", (e) => {
  e.preventDefault();
  const label = $("expLabel").value.trim();
  const amount = Number($("expAmount").value);
  if (!label || !amount || amount <= 0) return;
  expenses.unshift({ id: Date.now(), label, amount, cat: $("expCategory").value });
  $("expLabel").value = "";
  $("expAmount").value = "";
  saveExpenses();
  renderExpenses();
  $("expLabel").focus();
});

$("expenseList").addEventListener("click", (e) => {
  const btn = e.target.closest("[data-action='delete-exp']");
  if (!btn) return;
  const id = Number(btn.closest(".expense-item").dataset.id);
  expenses = expenses.filter((x) => x.id !== id);
  saveExpenses();
  renderExpenses();
});

/* ============================================================
   Habits (reset daily) + autosaving notes
   ============================================================ */
const HABITS = ["Exercise / move for 20 minutes", "Read 10 pages", "No sugary drinks", "Plan tomorrow before bed"];

const habitKey = "novadash_habits_" + todayKey();
let habitsDone = store.get(habitKey, {});
if (typeof habitsDone !== "object" || habitsDone === null) habitsDone = {};

function renderHabits() {
  $("habitList").innerHTML = HABITS.map((h, i) => `
    <li>
      <label class="habit-item ${habitsDone[i] ? "checked" : ""}">
        <input type="checkbox" data-habit="${i}" ${habitsDone[i] ? "checked" : ""} />
        <span>${esc(h)}</span>
      </label>
    </li>`).join("");
  const count = HABITS.filter((_, i) => habitsDone[i]).length;
  $("statStreak").textContent = `${count}/${HABITS.length}`;
}

$("habitList").addEventListener("change", (e) => {
  const box = e.target.closest("[data-habit]");
  if (!box) return;
  habitsDone[box.dataset.habit] = box.checked;
  store.set(habitKey, habitsDone);
  renderHabits();
});

const notesArea = $("notesArea");
notesArea.value = store.get("novadash_notes_v1", "");

function renderNotesMeta() {
  const words = notesArea.value.trim() ? notesArea.value.trim().split(/\s+/).length : 0;
  $("wordCount").textContent = String(words);
}
let notesSaveTimer = null;
notesArea.addEventListener("input", () => {
  renderNotesMeta();
  $("notesStatus").textContent = "Saving…";
  clearTimeout(notesSaveTimer);
  notesSaveTimer = setTimeout(() => {
    store.set("novadash_notes_v1", notesArea.value);
    $("notesStatus").textContent = "Saved ✓ " + new Date().toLocaleTimeString("en-GB", { hour: "2-digit", minute: "2-digit" });
  }, 400);
});
renderNotesMeta();
if (notesArea.value) $("notesStatus").textContent = "Restored from last visit ✓";

/* ---------- First render ---------- */
renderTasks();
renderTimer();
renderFocusStat();
renderExpenses();
renderHabits();
