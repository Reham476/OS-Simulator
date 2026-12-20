const PROC_PALETTE = [
  "#2563eb",
  "#4f46e5",
  "#0891b2",
  "#10b981",
  "#7c3aed",
  "#f59e0b",
  "#ec4899",
  "#0284c7"
];

const SUN_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="4"></circle><path d="M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41"></path></svg>`;
const MOON_SVG = `<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round"><path d="M21 12.79A9 9 0 1 1 11.21 3 7 7 0 0 0 21 12.79z"></path></svg>`;

const LEVEL_ICONS = {
  good: `<svg class="insight-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M22 11.08V12a10 10 0 1 1-5.93-9.14"></path><polyline points="22 4 12 14.01 9 11.01"></polyline></svg>`,
  info: `<svg class="insight-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="12" y1="16" x2="12" y2="12"></line><line x1="12" y1="8" x2="12.01" y2="8"></line></svg>`,
  tip: `<svg class="insight-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><polygon points="13 2 3 14 12 14 11 22 21 10 12 10 13 2"></polygon></svg>`,
  warn: `<svg class="insight-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><path d="M10.29 3.86L1.82 18a2 2 0 0 0 1.71 3h16.94a2 2 0 0 0 1.71-3L13.71 3.86a2 2 0 0 0-3.42 0z"></path><line x1="12" y1="9" x2="12" y2="13"></line><line x1="12" y1="17" x2="12.01" y2="17"></line></svg>`,
  alert: `<svg class="insight-ico" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.3" stroke-linecap="round" stroke-linejoin="round"><circle cx="12" cy="12" r="10"></circle><line x1="15" y1="9" x2="9" y2="15"></line><line x1="9" y1="9" x2="15" y2="15"></line></svg>`
};

const state = {
  cpu: {
    processes: [],
    data: null,
    tick: 0,
    playing: false,
    timer: null,
    comparing: false,
    recMode: "batch"
  },
  memory: {
    processes: [],
    data: null,
    step: 0,
    playing: false,
    timer: null,
    comparing: false
  },
  paging: {
    data: null,
    step: 0,
    playing: false,
    timer: null,
    comparing: false
  }
};

function showToast(msg) {
  const container = document.getElementById("toast-container");
  const el = document.createElement("div");
  el.className = "toast";
  el.textContent = msg;
  container.appendChild(el);
  setTimeout(() => {
    el.style.opacity = "0";
    el.style.transform = "translateX(20px)";
    el.style.transition = "all 0.25s ease";
    setTimeout(() => el.remove(), 260);
  }, 2800);
}

function attachRipple() {
  document.addEventListener("click", (e) => {
    const btn = e.target.closest(".btn, .btn-chip");
    if (!btn) return;
    const rect = btn.getBoundingClientRect();
    const size = Math.max(rect.width, rect.height);
    const span = document.createElement("span");
    span.className = "ripple";
    span.style.width = size + "px";
    span.style.height = size + "px";
    span.style.left = e.clientX - rect.left - size / 2 + "px";
    span.style.top = e.clientY - rect.top - size / 2 + "px";
    btn.appendChild(span);
    setTimeout(() => span.remove(), 540);
  });
}

function bumpKpi(id, value) {
  const el = document.getElementById(id);
  el.textContent = value;
  el.classList.remove("kpi-pop");
  void el.offsetWidth;
  el.classList.add("kpi-pop");
}

function updateNavIndicator() {
  const nav = document.getElementById("main-nav");
  const active = nav.querySelector(".nav-tab.active");
  const indicator = document.getElementById("nav-indicator");
  if (!active || !indicator) return;
  indicator.style.width = active.offsetWidth + "px";
  indicator.style.transform = `translateX(${active.offsetLeft - 4}px)`;
}

function applyTheme(theme) {
  document.documentElement.setAttribute("data-theme", theme);
  localStorage.setItem("os_visualizer_theme_v3", theme);
  const iconEl = document.getElementById("theme-icon");
  iconEl.innerHTML = theme === "dark" ? SUN_SVG : MOON_SVG;
}

function initThemeToggle() {
  const saved = localStorage.getItem("os_visualizer_theme_v3") || "light";
  applyTheme(saved);
  document.getElementById("theme-toggle").addEventListener("click", () => {
    const current = document.documentElement.getAttribute("data-theme");
    applyTheme(current === "dark" ? "light" : "dark");
  });
}

function colorForPid(pid, list) {
  const idx = list.findIndex((p) => p.pid === pid);
  return PROC_PALETTE[(idx >= 0 ? idx : 0) % PROC_PALETTE.length];
}

async function postJson(url, payload) {
  const res = await fetch(url, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(payload)
  });
  const body = await res.json();
  if (!res.ok) {
    throw new Error(body.error || "Request failed");
  }
  return body;
}

function renderAdvisor(gridId, countId, items) {
  const grid = document.getElementById(gridId);
  const counter = document.getElementById(countId);
  grid.innerHTML = "";
  const list = items || [];
  counter.textContent = `${list.length} ${list.length === 1 ? "Insight" : "Insights"}`;
  list.forEach((item) => {
    const level = item.level || "info";
    const card = document.createElement("div");
    card.className = `insight-card level-${level}`;
    card.innerHTML =
      `<div class="insight-top">` +
      `<div class="insight-head-left">${LEVEL_ICONS[level] || LEVEL_ICONS.info}<span class="insight-title">${item.title}</span></div>` +
      `<span class="insight-tag">${item.tag}</span>` +
      `</div>` +
      `<p class="insight-detail">${item.detail}</p>`;
    grid.appendChild(card);
  });
}

function updateRecommendationBanner() {
  if (!state.cpu.data || !state.cpu.data.recommendations) return;
  const rec = state.cpu.data.recommendations[state.cpu.recMode];
  document.getElementById("rec-algo-name").textContent = rec.algo;
  document.getElementById("rec-algo-metric").textContent = `(${rec.metric})`;
}

function setupMainTabs() {
  document.querySelectorAll(".nav-tab").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll(".nav-tab").forEach((b) => b.classList.remove("active"));
      document.querySelectorAll(".tab-panel").forEach((p) => p.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("tab-" + btn.dataset.tab).classList.add("active");
      updateNavIndicator();
    });
  });

  window.addEventListener("resize", updateNavIndicator);
  setTimeout(updateNavIndicator, 40);

  document.querySelectorAll("[data-cpu-sub]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-cpu-sub]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("cpu-sub-debug").classList.toggle("active", btn.dataset.cpuSub === "debug");
      document.getElementById("cpu-sub-metrics").classList.toggle("active", btn.dataset.cpuSub === "metrics");
    });
  });

  document.querySelectorAll("[data-mem-sub]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-mem-sub]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      document.getElementById("mem-sub-debug").classList.toggle("active", btn.dataset.memSub === "debug");
      document.getElementById("mem-sub-results").classList.toggle("active", btn.dataset.memSub === "results");
    });
  });
}


function stopCpuPlay() {
  state.cpu.playing = false;
  if (state.cpu.timer) {
    clearTimeout(state.cpu.timer);
    state.cpu.timer = null;
  }
  document.getElementById("cpu-toggle-play").textContent = "Play";
}

function getCpuDelay() {
  const spd = Math.max(0.25, parseFloat(document.getElementById("cpu-speed").value));
  return Math.max(90, Math.round(600 / spd));
}

function renderCpuInputTable() {
  const tbody = document.getElementById("cpu-input-tbody");
  tbody.innerHTML = "";
  state.cpu.processes.forEach((p, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML =
      `<td><strong>${p.pid}</strong></td>` +
      `<td>${p.arrival}</td>` +
      `<td>${p.burst}</td>` +
      `<td>${p.priority}</td>` +
      `<td><button class="del-btn" data-idx="${idx}" type="button">&times;</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll(".del-btn").forEach((b) => {
    b.addEventListener("click", () => {
      state.cpu.processes.splice(parseInt(b.dataset.idx, 10), 1);
      renderCpuInputTable();
    });
  });
  document.getElementById("cpu-pid").value = "P" + (state.cpu.processes.length + 1);
}

function loadCpuPreset(key) {
  stopCpuPlay();
  document.querySelectorAll("[data-cpu-preset]").forEach((b) => {
    b.classList.toggle("active", b.dataset.cpuPreset === key);
  });
  const algoSel = document.getElementById("cpu-algo");
  if (key === "fcfs") {
    algoSel.value = "FCFS";
    state.cpu.processes = [
      { pid: "P1", arrival: 0, burst: 24, priority: 2 },
      { pid: "P2", arrival: 0, burst: 3, priority: 1 },
      { pid: "P3", arrival: 0, burst: 3, priority: 3 }
    ];
  } else if (key === "sjf") {
    algoSel.value = "SJF (Non-Preemptive)";
    state.cpu.processes = [
      { pid: "P1", arrival: 0, burst: 1, priority: 2 },
      { pid: "P2", arrival: 1, burst: 4, priority: 1 },
      { pid: "P3", arrival: 2, burst: 7, priority: 3 },
      { pid: "P4", arrival: 3, burst: 5, priority: 4 }
    ];
  } else if (key === "srtf") {
    algoSel.value = "SRTF (Preemptive)";
    state.cpu.processes = [
      { pid: "P1", arrival: 0, burst: 8, priority: 2 },
      { pid: "P2", arrival: 1, burst: 4, priority: 1 },
      { pid: "P3", arrival: 2, burst: 9, priority: 3 },
      { pid: "P4", arrival: 3, burst: 5, priority: 4 }
    ];
  } else if (key === "prio") {
    algoSel.value = "Priority (Non-Preemptive)";
    state.cpu.processes = [
      { pid: "P1", arrival: 0, burst: 10, priority: 3 },
      { pid: "P2", arrival: 0, burst: 1, priority: 1 },
      { pid: "P3", arrival: 0, burst: 2, priority: 4 },
      { pid: "P4", arrival: 0, burst: 1, priority: 5 },
      { pid: "P5", arrival: 0, burst: 5, priority: 2 }
    ];
  } else if (key === "rr") {
    algoSel.value = "Round Robin";
    document.getElementById("cpu-quantum").value = 4;
    state.cpu.processes = [
      { pid: "P1", arrival: 0, burst: 24, priority: 2 },
      { pid: "P2", arrival: 0, burst: 3, priority: 1 },
      { pid: "P3", arrival: 0, burst: 3, priority: 3 }
    ];
  }
  renderCpuInputTable();
  runCpuSimulation(false);
}

function generateRandomCpu() {
  stopCpuPlay();
  const count = 4 + Math.floor(Math.random() * 4);
  const list = [];
  for (let i = 0; i < count; i += 1) {
    list.push({
      pid: "P" + (i + 1),
      arrival: i === 0 ? 0 : Math.floor(Math.random() * 6),
      burst: 2 + Math.floor(Math.random() * 11),
      priority: 1 + Math.floor(Math.random() * 5)
    });
  }
  state.cpu.processes = list;
  renderCpuInputTable();
  runCpuSimulation(false);
  showToast(`Generated ${count} random CPU processes.`);
}

async function fetchCpuSimulation() {
  if (!state.cpu.processes.length) {
    showToast("Please add at least one process first.");
    return false;
  }
  const algo = document.getElementById("cpu-algo").value;
  const quantum = parseInt(document.getElementById("cpu-quantum").value, 10);
  const agingEnabled = document.getElementById("cpu-aging-enabled").checked;
  const agingStep = parseInt(document.getElementById("cpu-aging-step").value, 10) || 2;
  if (isNaN(quantum) || quantum <= 0) {
    showToast("Time Quantum must be a positive integer.");
    return false;
  }
  const resp = await postJson("/api/cpu", {
    algorithm: algo,
    quantum: quantum,
    aging_enabled: agingEnabled,
    aging_step: Math.max(1, agingStep),
    processes: state.cpu.processes
  });
  state.cpu.data = resp;
  state.cpu.comparing = false;

  const sel = resp.selected;
  bumpKpi("kpi-cpu-wt", sel.avg_waiting + " ms");
  bumpKpi("kpi-cpu-tat", sel.avg_turnaround + " ms");
  bumpKpi("kpi-cpu-rt", sel.avg_response + " ms");
  bumpKpi("kpi-cpu-sw", sel.context_switches);
  bumpKpi("kpi-cpu-ut", sel.cpu_utilization + "%");
  updateRecommendationBanner();

  const mBody = document.getElementById("cpu-metrics-tbody");
  mBody.innerHTML = "";
  sel.rows.forEach((r) => {
    const tr = document.createElement("tr");
    tr.innerHTML =
      `<td><strong>${r.pid}</strong></td>` +
      `<td>${r.arrival}</td>` +
      `<td>${r.burst}</td>` +
      `<td>${r.priority}</td>` +
      `<td>${r.completion}</td>` +
      `<td>${r.turnaround}</td>` +
      `<td>${r.waiting}</td>` +
      `<td>${r.response}</td>`;
    mBody.appendChild(tr);
  });
  const avgRow = document.createElement("tr");
  avgRow.className = "summary-row";
  avgRow.innerHTML =
    `<td>AVERAGE</td><td>-</td><td>-</td><td>-</td>` +
    `<td>${sel.total_time}</td>` +
    `<td>${sel.avg_turnaround}</td>` +
    `<td>${sel.avg_waiting}</td>` +
    `<td>${sel.avg_response}</td>`;
  mBody.appendChild(avgRow);

  const dBody = document.getElementById("cpu-debug-tbody");
  dBody.innerHTML = "";
  sel.timeline.forEach((t, idx) => {
    const tr = document.createElement("tr");
    tr.className = "clickable";
    tr.dataset.tick = idx;
    const qText = t.ready_queue.length ? t.ready_queue.join(" → ") : "Empty";
    const arrText = t.arrivals.length ? t.arrivals.join(", ") : "-";
    const doneText = t.completed.length ? t.completed.join(", ") : "-";
    tr.innerHTML =
      `<td><strong>${t.time} &rarr; ${t.end_time}</strong></td>` +
      `<td><strong>${t.running}</strong></td>` +
      `<td class="left-cell">${qText}</td>` +
      `<td>${arrText}</td>` +
      `<td>${doneText}</td>` +
      `<td class="left-cell">${t.event}</td>`;
    tr.addEventListener("click", () => {
      stopCpuPlay();
      state.cpu.tick = idx;
      renderCpuTick(idx, idx === sel.timeline.length - 1);
    });
    dBody.appendChild(tr);
  });

  const finalTr = document.createElement("tr");
  finalTr.className = "summary-row clickable";
  finalTr.dataset.tick = "final";
  finalTr.innerHTML =
    `<td>FINAL (${sel.total_time}s)</td>` +
    `<td>DONE</td>` +
    `<td class="left-cell">All Processes Finished</td>` +
    `<td>-</td>` +
    `<td>${sel.rows.length} Procs</td>` +
    `<td class="left-cell">Avg Wait=${sel.avg_waiting}ms | Avg TAT=${sel.avg_turnaround}ms | Avg RT=${sel.avg_response}ms | Switches=${sel.context_switches}</td>`;
  finalTr.addEventListener("click", () => {
    stopCpuPlay();
    state.cpu.tick = Math.max(0, sel.timeline.length - 1);
    renderCpuTick(state.cpu.tick, true);
  });
  dBody.appendChild(finalTr);

  let titleSuffix = algo === "Round Robin" ? ` (q=${quantum})` : "";
  if (algo.includes("Priority") && agingEnabled) titleSuffix += ` (Aging/${agingStep}s)`;
  document.getElementById("cpu-viz-title").textContent = "Live CPU, Ready Queue & Gantt — " + algo + titleSuffix;
  document.getElementById("cpu-live-view").classList.remove("hidden");
  document.getElementById("cpu-compare-view").classList.add("hidden");
  renderAdvisor("cpu-advisor-list", "cpu-advisor-count", resp.advisor);
  return true;
}

function renderCpuTick(tickIdx, showFinal) {
  const sel = state.cpu.data.selected;
  const tl = sel.timeline;
  if (!tl.length) return;
  const t = tl[Math.min(tickIdx, tl.length - 1)];
  const totalT = sel.total_time;

  document.getElementById("cpu-clock-pill").textContent = `Clock: t = ${t.end_time} / ${totalT} s`;
  document.getElementById("cpu-live-event").textContent = showFinal
    ? `FINAL: Avg Wait ${sel.avg_waiting} ms | Avg TAT ${sel.avg_turnaround} ms`
    : `t=${t.time}→${t.end_time}s: ${t.event}`;

  const coreBox = document.getElementById("cpu-core-box");
  const corePid = document.getElementById("cpu-core-pid");
  const coreRem = document.getElementById("cpu-core-rem");

  if (showFinal) {
    coreBox.className = "cpu-box";
    coreBox.style.background = "linear-gradient(135deg, #10b981, #059669)";
    corePid.textContent = "DONE";
    coreRem.textContent = "All Completed";
  } else if (t.running === "IDLE") {
    coreBox.className = "cpu-box idle";
    coreBox.style.background = "";
    corePid.textContent = "IDLE";
    coreRem.textContent = "Queue Empty";
  } else {
    coreBox.className = "cpu-box";
    const col = colorForPid(t.running, state.cpu.processes);
    coreBox.style.background = `linear-gradient(135deg, ${col}, #4f46e5)`;
    corePid.textContent = t.running;
    coreRem.textContent = `Remaining: ${t.running_rem} s`;
  }

  const qWrap = document.getElementById("cpu-queue-pills");
  qWrap.innerHTML = "";
  const qItems = showFinal ? [] : t.ready_queue;
  if (!qItems.length) {
    const sp = document.createElement("span");
    sp.className = "q-empty";
    sp.textContent = showFinal ? "All processes finished execution" : "Ready queue is currently empty";
    qWrap.appendChild(sp);
  } else {
    qItems.forEach((item) => {
      const base = item.split("(")[0];
      const pill = document.createElement("span");
      pill.className = "q-pill";
      pill.style.background = colorForPid(base, state.cpu.processes);
      pill.textContent = item;
      qWrap.appendChild(pill);
    });
  }

  const track = document.getElementById("cpu-gantt-track");
  const axis = document.getElementById("cpu-gantt-axis");
  track.innerHTML = "";
  axis.innerHTML = "";
  const blocks = showFinal ? sel.gantt : t.gantt_snapshot;
  const ticksSeen = new Set();

  blocks.forEach((b) => {
    const pid = b[0];
    const st = b[1];
    const en = b[2];
    const leftPct = (st / totalT) * 100;
    const widthPct = ((en - st) / totalT) * 100;
    const div = document.createElement("div");
    div.className = "gantt-block" + (pid === "IDLE" ? " idle-block" : "");
    div.style.left = leftPct + "%";
    div.style.width = widthPct + "%";
    if (pid !== "IDLE") div.style.background = colorForPid(pid, state.cpu.processes);
    if (widthPct >= 3.5) div.textContent = pid;
    track.appendChild(div);
    ticksSeen.add(st);
    ticksSeen.add(en);
  });

  if (!showFinal && blocks.length) {
    const endPct = (blocks[blocks.length - 1][2] / totalT) * 100;
    const cur = document.createElement("div");
    cur.className = "gantt-cursor";
    cur.style.left = endPct + "%";
    track.appendChild(cur);
  }

  Array.from(ticksSeen).sort((a, b) => a - b).forEach((val) => {
    const tk = document.createElement("span");
    tk.className = "gantt-tick";
    tk.style.left = (val / totalT) * 100 + "%";
    tk.textContent = val;
    axis.appendChild(tk);
  });

  const dBody = document.getElementById("cpu-debug-tbody");
  dBody.querySelectorAll("tr").forEach((r) => r.classList.remove("active-row"));
  const selector = showFinal ? 'tr[data-tick="final"]' : `tr[data-tick="${tickIdx}"]`;
  const activeRow = dBody.querySelector(selector);
  if (activeRow) {
    activeRow.classList.add("active-row");
    activeRow.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

async function runCpuSimulation(startLive) {
  stopCpuPlay();
  const ok = await fetchCpuSimulation();
  if (!ok) return;
  const tl = state.cpu.data.selected.timeline;
  if (startLive) {
    document.querySelector('[data-cpu-sub="debug"]').click();
    state.cpu.tick = 0;
    state.cpu.playing = true;
    document.getElementById("cpu-toggle-play").textContent = "Pause";
    cpuLoop();
  } else {
    state.cpu.tick = Math.max(0, tl.length - 1);
    renderCpuTick(state.cpu.tick, true);
  }
}

function cpuLoop() {
  if (!state.cpu.playing || !state.cpu.data) return;
  const tl = state.cpu.data.selected.timeline;
  const isLast = state.cpu.tick >= tl.length - 1;
  renderCpuTick(state.cpu.tick, isLast);
  if (isLast) {
    stopCpuPlay();
    return;
  }
  state.cpu.tick += 1;
  state.cpu.timer = setTimeout(cpuLoop, getCpuDelay());
}

async function compareAllCpu() {
  stopCpuPlay();
  const ok = await fetchCpuSimulation();
  if (!ok) return;
  state.cpu.comparing = true;
  const comp = state.cpu.data.comparison;
  const q = document.getElementById("cpu-quantum").value;
  document.getElementById("cpu-viz-title").textContent = `All 6 CPU Algorithms Comparison (q=${q})`;
  document.getElementById("cpu-live-event").textContent = "Comparison Mode";
  document.getElementById("cpu-live-view").classList.add("hidden");
  document.getElementById("cpu-compare-view").classList.remove("hidden");

  const container = document.getElementById("cpu-compare-bars");
  container.innerHTML = "";
  const names = Object.keys(comp);
  const shortLabels = ["FCFS", "SJF", "SRTF", "Prio-NP", "Prio-P", "RR"];
  const maxVal = Math.max(...names.map((n) => Math.max(comp[n].avg_waiting, comp[n].avg_turnaround, 1)));

  names.forEach((name, i) => {
    const item = comp[name];
    const wtH = Math.max(6, (item.avg_waiting / maxVal) * 116);
    const tatH = Math.max(6, (item.avg_turnaround / maxVal) * 116);
    const grp = document.createElement("div");
    grp.className = "bar-group";
    grp.innerHTML =
      `<div class="bar-pair">` +
      `<div class="bar-col bar-a" style="height:${wtH}px"><span>${item.avg_waiting}</span></div>` +
      `<div class="bar-col bar-b" style="height:${tatH}px"><span>${item.avg_turnaround}</span></div>` +
      `</div>` +
      `<div class="bar-label">${shortLabels[i]}</div>`;
    container.appendChild(grp);
  });

  renderAdvisor("cpu-advisor-list", "cpu-advisor-count", state.cpu.data.compare_advisor);
}

function stopMemPlay() {
  state.memory.playing = false;
  if (state.memory.timer) {
    clearTimeout(state.memory.timer);
    state.memory.timer = null;
  }
  document.getElementById("mem-toggle-play").textContent = "Play";
}

function getMemDelay() {
  const spd = Math.max(0.25, parseFloat(document.getElementById("mem-speed").value));
  return Math.max(110, Math.round(700 / spd));
}

function renderMemInputTable() {
  const tbody = document.getElementById("mem-input-tbody");
  tbody.innerHTML = "";
  state.memory.processes.forEach((p, idx) => {
    const tr = document.createElement("tr");
    tr.innerHTML =
      `<td><strong>${p.pid}</strong></td>` +
      `<td>${p.size} KB</td>` +
      `<td><button class="del-btn" data-idx="${idx}" type="button">&times;</button></td>`;
    tbody.appendChild(tr);
  });
  tbody.querySelectorAll(".del-btn").forEach((b) => {
    b.addEventListener("click", () => {
      state.memory.processes.splice(parseInt(b.dataset.idx, 10), 1);
      renderMemInputTable();
    });
  });
  document.getElementById("mem-pid").value = "P" + (state.memory.processes.length + 1);
}

function loadMemPreset(key) {
  stopMemPlay();
  document.querySelectorAll("[data-mem-preset]").forEach((b) => {
    b.classList.toggle("active", b.dataset.memPreset === key);
  });
  if (key === "classic") {
    document.getElementById("mem-blocks").value = "100, 500, 200, 300, 600";
    state.memory.processes = [
      { pid: "P1", size: 212 },
      { pid: "P2", size: 417 },
      { pid: "P3", size: 112 },
      { pid: "P4", size: 426 }
    ];
  } else {
    document.getElementById("mem-blocks").value = "200, 300, 250, 150";
    state.memory.processes = [
      { pid: "P1", size: 180 },
      { pid: "P2", size: 120 },
      { pid: "P3", size: 130 },
      { pid: "P4", size: 280 }
    ];
  }
  renderMemInputTable();
  runMemSimulation(false);
}

function generateRandomMem() {
  stopMemPlay();
  const blocks = Array.from({ length: 5 }, () => 100 + Math.floor(Math.random() * 11) * 50);
  const procs = Array.from({ length: 4 }, (_, i) => ({
    pid: "P" + (i + 1),
    size: 80 + Math.floor(Math.random() * 9) * 45
  }));
  document.getElementById("mem-blocks").value = blocks.join(", ");
  state.memory.processes = procs;
  renderMemInputTable();
  runMemSimulation(false);
  showToast("Generated random memory blocks & requests.");
}

async function fetchMemSimulation() {
  const blocks = document.getElementById("mem-blocks").value
    .split(",")
    .map((x) => parseInt(x.trim(), 10))
    .filter((x) => !isNaN(x) && x > 0);
  if (!blocks.length || !state.memory.processes.length) {
    showToast("Provide valid memory blocks and at least one process.");
    return false;
  }
  const resp = await postJson("/api/memory", {
    algorithm: document.getElementById("mem-algo").value,
    blocks: blocks,
    dynamic_split: document.getElementById("mem-dynamic").checked,
    processes: state.memory.processes
  });
  state.memory.data = resp;
  state.memory.comparing = false;

  const sel = resp.selected;
  bumpKpi("kpi-mem-alloc", `${sel.allocated_count} / ${state.memory.processes.length}`);
  bumpKpi("kpi-mem-util", sel.utilization + "%");
  bumpKpi("kpi-mem-int", sel.internal_frag + " KB");
  bumpKpi("kpi-mem-ext", sel.external_frag + " KB");
  bumpKpi("kpi-mem-free", sel.total_free + " KB");

  const dBody = document.getElementById("mem-debug-tbody");
  dBody.innerHTML = "";
  sel.steps.forEach((st, idx) => {
    const tr = document.createElement("tr");
    tr.className = "clickable";
    tr.dataset.mstep = idx;
    tr.innerHTML =
      `<td><strong>${st.step}</strong></td>` +
      `<td><strong>${st.pid}</strong></td>` +
      `<td>${st.size}</td>` +
      `<td>${st.chosen_block}</td>` +
      `<td class="left-cell">${st.event}</td>`;
    tr.addEventListener("click", () => {
      stopMemPlay();
      state.memory.step = idx;
      renderMemStep(idx);
    });
    dBody.appendChild(tr);
  });

  const rBody = document.getElementById("mem-results-tbody");
  rBody.innerHTML = "";
  sel.results.forEach((r) => {
    const badgeCls = r.status === "Allocated" ? "badge-hit" : "badge-fault";
    const tr = document.createElement("tr");
    tr.innerHTML =
      `<td><strong>${r.pid}</strong></td>` +
      `<td>${r.size}</td>` +
      `<td>${r.block}</td>` +
      `<td><span class="status-badge ${badgeCls}">${r.status}</span></td>` +
      `<td>${r.remaining_in_block}</td>`;
    rBody.appendChild(tr);
  });

  document.getElementById("mem-blocks-stage").classList.remove("hidden");
  document.getElementById("mem-compare-view").classList.add("hidden");
  renderAdvisor("mem-advisor-list", "mem-advisor-count", resp.advisor);
  return true;
}

function renderMemStep(idx) {
  const sel = state.memory.data.selected;
  const st = sel.steps[idx];
  document.getElementById("mem-step-pill").textContent = `Step: ${idx + 1} / ${sel.steps.length}`;
  document.getElementById("mem-viz-title").textContent = `Memory Partitions Map — ${sel.algorithm}`;
  document.getElementById("mem-live-event").textContent = st.event;

  const stage = document.getElementById("mem-blocks-stage");
  stage.innerHTML = "";
  const maxCap = Math.max(...st.blocks.map((b) => b.capacity));

  st.blocks.forEach((b) => {
    const col = document.createElement("div");
    col.className = "mem-block-col";
    const totalH = Math.max(54, Math.round((b.capacity / maxCap) * 148));
    const lbl = document.createElement("div");
    lbl.className = "mem-block-label";
    lbl.textContent = `${b.id} (${b.capacity}K)`;
    const box = document.createElement("div");
    box.className = "mem-block-box" + (b.id === st.chosen_block ? " highlight" : "");
    box.style.height = totalH + "px";

    b.allocations.forEach((al) => {
      const seg = document.createElement("div");
      seg.className = "mem-seg";
      seg.style.height = Math.max(20, Math.round((al[1] / b.capacity) * totalH)) + "px";
      seg.style.background = colorForPid(al[0], state.memory.processes);
      seg.textContent = `${al[0]} (${al[1]}K)`;
      box.appendChild(seg);
    });

    if (b.free > 0) {
      const fr = document.createElement("div");
      fr.className = "mem-free";
      fr.textContent = `Free ${b.free}K`;
      box.appendChild(fr);
    }

    col.appendChild(lbl);
    col.appendChild(box);
    stage.appendChild(col);
  });

  const dBody = document.getElementById("mem-debug-tbody");
  dBody.querySelectorAll("tr").forEach((r) => r.classList.remove("active-row"));
  const row = dBody.querySelector(`tr[data-mstep="${idx}"]`);
  if (row) {
    row.classList.add("active-row");
    row.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

async function runMemSimulation(startPlay) {
  stopMemPlay();
  const ok = await fetchMemSimulation();
  if (!ok) return;
  const steps = state.memory.data.selected.steps;
  if (startPlay) {
    document.querySelector('[data-mem-sub="debug"]').click();
    state.memory.step = 0;
    state.memory.playing = true;
    document.getElementById("mem-toggle-play").textContent = "Pause";
    memLoop();
  } else {
    state.memory.step = Math.max(0, steps.length - 1);
    renderMemStep(state.memory.step);
  }
}

function memLoop() {
  if (!state.memory.playing || !state.memory.data) return;
  const steps = state.memory.data.selected.steps;
  renderMemStep(state.memory.step);
  if (state.memory.step >= steps.length - 1) {
    stopMemPlay();
    return;
  }
  state.memory.step += 1;
  state.memory.timer = setTimeout(memLoop, getMemDelay());
}

async function compareAllMem() {
  stopMemPlay();
  const ok = await fetchMemSimulation();
  if (!ok) return;
  state.memory.comparing = true;
  const comp = state.memory.data.comparison;
  document.getElementById("mem-viz-title").textContent = "Memory Strategy Comparison (Utilization %)";
  document.getElementById("mem-live-event").textContent = "Comparison Mode";
  document.getElementById("mem-blocks-stage").classList.add("hidden");
  document.getElementById("mem-compare-view").classList.remove("hidden");

  const container = document.getElementById("mem-compare-bars");
  container.innerHTML = "";
  Object.keys(comp).forEach((name) => {
    const item = comp[name];
    const h = Math.max(10, (item.utilization / 100) * 120);
    const cls = item.unallocated_count === 0 ? "bar-a" : "bar-b";
    const grp = document.createElement("div");
    grp.className = "bar-group";
    grp.innerHTML =
      `<div class="bar-pair">` +
      `<div class="bar-col single ${cls}" style="height:${h}px"><span>${item.utilization}% (${item.allocated_count}/${state.memory.processes.length})</span></div>` +
      `</div>` +
      `<div class="bar-label">${name}</div>`;
    container.appendChild(grp);
  });
  renderAdvisor("mem-advisor-list", "mem-advisor-count", state.memory.data.compare_advisor);
}

function stopPgPlay() {
  state.paging.playing = false;
  if (state.paging.timer) {
    clearTimeout(state.paging.timer);
    state.paging.timer = null;
  }
  document.getElementById("pg-toggle-play").textContent = "Play";
}

function getPgDelay() {
  const spd = Math.max(0.25, parseFloat(document.getElementById("pg-speed").value));
  return Math.max(90, Math.round(450 / spd));
}

function loadPgPreset(key) {
  stopPgPlay();
  document.querySelectorAll("[data-pg-preset]").forEach((b) => {
    b.classList.toggle("active", b.dataset.pgPreset === key);
  });
  if (key === "classic") {
    document.getElementById("pg-ref").value = "7, 0, 1, 2, 0, 3, 0, 4, 2, 3, 0, 3, 2";
    document.getElementById("pg-frames").value = 3;
    document.getElementById("pg-algo").value = "LRU";
  } else if (key === "locality") {
    document.getElementById("pg-ref").value = "1, 2, 3, 4, 1, 2, 5, 1, 2, 3, 4, 5";
    document.getElementById("pg-frames").value = 3;
    document.getElementById("pg-algo").value = "LRU";
  } else {
    document.getElementById("pg-ref").value = "1, 2, 3, 4, 5, 1, 2, 3, 4, 5";
    document.getElementById("pg-frames").value = 2;
    document.getElementById("pg-algo").value = "FIFO";
  }
  runPgSimulation(false);
}

function generateRandomPg() {
  stopPgPlay();
  const seq = Array.from({ length: 14 }, () => Math.floor(Math.random() * 6));
  document.getElementById("pg-ref").value = seq.join(", ");
  runPgSimulation(false);
  showToast("Generated random 14-page reference string.");
}

async function fetchPgSimulation() {
  const pages = document.getElementById("pg-ref").value
    .replace(/,/g, " ")
    .split(/\s+/)
    .map((x) => parseInt(x, 10))
    .filter((x) => !isNaN(x));
  const frames = parseInt(document.getElementById("pg-frames").value, 10);
  if (!pages.length || isNaN(frames) || frames <= 0) {
    showToast("Provide valid integer pages and positive frame count.");
    return false;
  }
  const resp = await postJson("/api/paging", {
    algorithm: document.getElementById("pg-algo").value,
    pages: pages,
    frames: frames
  });
  state.paging.data = resp;
  state.paging.comparing = false;

  const sel = resp.selected;
  bumpKpi("kpi-pg-faults", sel.faults);
  bumpKpi("kpi-pg-hits", sel.hits);
  bumpKpi("kpi-pg-frate", sel.fault_rate + "%");
  bumpKpi("kpi-pg-hrate", sel.hit_rate + "%");

  const dBody = document.getElementById("pg-debug-tbody");
  dBody.innerHTML = "";
  sel.steps.forEach((st, idx) => {
    const tr = document.createElement("tr");
    tr.className = "clickable";
    tr.dataset.pstep = idx;
    const fStr = st.frames.map((v) => (v === null ? "-" : v)).join(" | ");
    const ev = st.evicted === null ? "-" : st.evicted;
    const badgeCls = st.status === "HIT" ? "badge-hit" : "badge-fault";
    tr.innerHTML =
      `<td><strong>${st.step}</strong></td>` +
      `<td><strong>${st.page}</strong></td>` +
      `<td>${fStr}</td>` +
      `<td><span class="status-badge ${badgeCls}">${st.status}</span></td>` +
      `<td>${ev}</td>` +
      `<td class="left-cell">${st.event}</td>`;
    tr.addEventListener("click", () => {
      stopPgPlay();
      state.paging.step = idx;
      renderPgStep(idx);
    });
    dBody.appendChild(tr);
  });

  document.getElementById("pg-grid-stage").classList.remove("hidden");
  document.getElementById("pg-compare-view").classList.add("hidden");
  renderAdvisor("pg-advisor-list", "pg-advisor-count", resp.advisor);
  return true;
}

function renderPgStep(idx) {
  const sel = state.paging.data.selected;
  const st = sel.steps[idx];
  document.getElementById("pg-step-pill").textContent = `Step: ${idx + 1} / ${sel.steps.length}`;
  document.getElementById("pg-viz-title").textContent = `Page Frames Matrix — ${sel.algorithm} (${sel.num_frames} Frames)`;
  document.getElementById("pg-live-event").textContent = st.event;

  const wrap = document.getElementById("pg-grid-stage");
  wrap.innerHTML = "";
  const matrix = document.createElement("div");
  matrix.className = "paging-matrix";

  const labels = document.createElement("div");
  labels.className = "pg-labels";
  for (let r = 0; r < sel.num_frames; r += 1) {
    const sp = document.createElement("span");
    sp.textContent = "F" + (r + 1);
    labels.appendChild(sp);
  }
  matrix.appendChild(labels);

  sel.steps.slice(0, idx + 1).forEach((colStep) => {
    const col = document.createElement("div");
    col.className = "pg-col";
    const req = document.createElement("div");
    req.className = "pg-req";
    req.textContent = colStep.page;
    col.appendChild(req);

    colStep.frames.forEach((val, r) => {
      const cell = document.createElement("div");
      cell.className = "pg-cell";
      if (r === colStep.slot) {
        cell.classList.add(colStep.status === "HIT" ? "hit-cell" : "fault-cell");
      }
      cell.textContent = val === null ? "-" : val;
      col.appendChild(cell);
    });

    const tag = document.createElement("div");
    tag.className = "pg-tag " + (colStep.status === "HIT" ? "hit" : "fault");
    tag.textContent = colStep.status;
    col.appendChild(tag);
    matrix.appendChild(col);
  });

  wrap.appendChild(matrix);
  wrap.scrollLeft = wrap.scrollWidth;

  const dBody = document.getElementById("pg-debug-tbody");
  dBody.querySelectorAll("tr").forEach((r) => r.classList.remove("active-row"));
  const row = dBody.querySelector(`tr[data-pstep="${idx}"]`);
  if (row) {
    row.classList.add("active-row");
    row.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }
}

async function runPgSimulation(startPlay) {
  stopPgPlay();
  const ok = await fetchPgSimulation();
  if (!ok) return;
  const steps = state.paging.data.selected.steps;
  if (startPlay) {
    state.paging.step = 0;
    state.paging.playing = true;
    document.getElementById("pg-toggle-play").textContent = "Pause";
    pgLoop();
  } else {
    state.paging.step = Math.max(0, steps.length - 1);
    renderPgStep(state.paging.step);
  }
}

function pgLoop() {
  if (!state.paging.playing || !state.paging.data) return;
  const steps = state.paging.data.selected.steps;
  renderPgStep(state.paging.step);
  if (state.paging.step >= steps.length - 1) {
    stopPgPlay();
    return;
  }
  state.paging.step += 1;
  state.paging.timer = setTimeout(pgLoop, getPgDelay());
}

async function compareAllPg() {
  stopPgPlay();
  const ok = await fetchPgSimulation();
  if (!ok) return;
  state.paging.comparing = true;
  const comp = state.paging.data.comparison;
  const f = document.getElementById("pg-frames").value;
  document.getElementById("pg-viz-title").textContent = `Page Replacement Comparison (${f} Frames)`;
  document.getElementById("pg-live-event").textContent = "Comparison Mode";
  document.getElementById("pg-grid-stage").classList.add("hidden");
  document.getElementById("pg-compare-view").classList.remove("hidden");

  const container = document.getElementById("pg-compare-bars");
  container.innerHTML = "";
  const names = Object.keys(comp);
  const maxVal = Math.max(...names.map((n) => Math.max(comp[n].faults, comp[n].hits, 1)));

  names.forEach((name) => {
    const item = comp[name];
    const fh = Math.max(6, (item.faults / maxVal) * 116);
    const hh = Math.max(6, (item.hits / maxVal) * 116);
    const grp = document.createElement("div");
    grp.className = "bar-group";
    grp.innerHTML =
      `<div class="bar-pair">` +
      `<div class="bar-col bar-a" style="height:${fh}px"><span>${item.faults}</span></div>` +
      `<div class="bar-col bar-b" style="height:${hh}px"><span>${item.hits}</span></div>` +
      `</div>` +
      `<div class="bar-label">${name}</div>`;
    container.appendChild(grp);
  });
  renderAdvisor("pg-advisor-list", "pg-advisor-count", state.paging.data.compare_advisor);
}

function bindEvents() {
  attachRipple();
  initThemeToggle();
  setupMainTabs();

  const modal = document.getElementById("cheatsheet-modal");
  document.getElementById("open-cheatsheet-btn").addEventListener("click", () => modal.classList.remove("hidden"));
  document.getElementById("close-cheatsheet-btn").addEventListener("click", () => modal.classList.add("hidden"));
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.add("hidden");
  });

  document.getElementById("print-report-btn").addEventListener("click", () => {
    window.print();
  });

  document.querySelectorAll("[data-rec-mode]").forEach((btn) => {
    btn.addEventListener("click", () => {
      document.querySelectorAll("[data-rec-mode]").forEach((b) => b.classList.remove("active"));
      btn.classList.add("active");
      state.cpu.recMode = btn.dataset.recMode;
      updateRecommendationBanner();
    });
  });

  document.getElementById("cpu-random-btn").addEventListener("click", generateRandomCpu);
  document.getElementById("mem-random-btn").addEventListener("click", generateRandomMem);
  document.getElementById("pg-random-btn").addEventListener("click", generateRandomPg);

  document.getElementById("cpu-save-btn").addEventListener("click", () => {
    localStorage.setItem("os_saved_cpu_scenario", JSON.stringify({
      algo: document.getElementById("cpu-algo").value,
      quantum: document.getElementById("cpu-quantum").value,
      agingEnabled: document.getElementById("cpu-aging-enabled").checked,
      agingStep: document.getElementById("cpu-aging-step").value,
      processes: state.cpu.processes
    }));
    showToast("CPU scenario saved locally in browser.");
  });

  document.getElementById("cpu-load-btn").addEventListener("click", () => {
    const raw = localStorage.getItem("os_saved_cpu_scenario");
    if (!raw) {
      showToast("No saved CPU scenario found yet.");
      return;
    }
    const saved = JSON.parse(raw);
    document.getElementById("cpu-algo").value = saved.algo || "SRTF (Preemptive)";
    document.getElementById("cpu-quantum").value = saved.quantum || 4;
    document.getElementById("cpu-aging-enabled").checked = Boolean(saved.agingEnabled);
    document.getElementById("cpu-aging-step").value = saved.agingStep || 2;
    state.cpu.processes = saved.processes || [];
    renderCpuInputTable();
    runCpuSimulation(false);
    showToast("Loaded saved CPU scenario.");
  });

  document.querySelectorAll("[data-cpu-preset]").forEach((btn) => {
    btn.addEventListener("click", () => loadCpuPreset(btn.dataset.cpuPreset));
  });
  document.getElementById("cpu-add-btn").addEventListener("click", () => {
    const pid = document.getElementById("cpu-pid").value.trim();
    const arr = parseInt(document.getElementById("cpu-arr").value, 10);
    const burst = parseInt(document.getElementById("cpu-burst").value, 10);
    const prio = parseInt(document.getElementById("cpu-prio").value, 10);
    if (!pid || isNaN(arr) || arr < 0 || isNaN(burst) || burst <= 0 || isNaN(prio) || prio < 0) {
      showToast("Arrival & Priority must be >= 0 and Burst must be > 0.");
      return;
    }
    if (state.cpu.processes.some((p) => p.pid === pid)) {
      showToast(`Process "${pid}" already exists.`);
      return;
    }
    state.cpu.processes.push({ pid, arrival: arr, burst, priority: prio });
    renderCpuInputTable();
  });
  document.getElementById("cpu-clear-btn").addEventListener("click", () => {
    stopCpuPlay();
    state.cpu.processes = [];
    renderCpuInputTable();
  });
  document.getElementById("cpu-run-btn").addEventListener("click", () => runCpuSimulation(false));
  document.getElementById("cpu-play-start-btn").addEventListener("click", () => runCpuSimulation(true));
  document.getElementById("cpu-compare-btn").addEventListener("click", compareAllCpu);
  document.getElementById("cpu-toggle-play").addEventListener("click", () => {
    if (state.cpu.playing) { stopCpuPlay(); return; }
    if (!state.cpu.data || state.cpu.comparing) { runCpuSimulation(true); return; }
    const tl = state.cpu.data.selected.timeline;
    if (state.cpu.tick >= tl.length - 1) state.cpu.tick = 0;
    state.cpu.playing = true;
    document.getElementById("cpu-toggle-play").textContent = "Pause";
    cpuLoop();
  });
  document.getElementById("cpu-next").addEventListener("click", () => {
    stopCpuPlay();
    if (!state.cpu.data || state.cpu.comparing) return;
    const tl = state.cpu.data.selected.timeline;
    state.cpu.tick = Math.min(tl.length - 1, state.cpu.tick + 1);
    renderCpuTick(state.cpu.tick, state.cpu.tick === tl.length - 1);
  });
  document.getElementById("cpu-prev").addEventListener("click", () => {
    stopCpuPlay();
    if (!state.cpu.data || state.cpu.comparing) return;
    state.cpu.tick = Math.max(0, state.cpu.tick - 1);
    renderCpuTick(state.cpu.tick, false);
  });
  document.getElementById("cpu-reset").addEventListener("click", () => {
    stopCpuPlay();
    if (!state.cpu.data || state.cpu.comparing) return;
    state.cpu.tick = 0;
    renderCpuTick(0, false);
  });
  document.getElementById("cpu-speed").addEventListener("input", (e) => {
    document.getElementById("cpu-speed-val").textContent = parseFloat(e.target.value).toFixed(2) + "x";
  });

  document.querySelectorAll("[data-mem-preset]").forEach((btn) => {
    btn.addEventListener("click", () => loadMemPreset(btn.dataset.memPreset));
  });
  document.getElementById("mem-add-btn").addEventListener("click", () => {
    const pid = document.getElementById("mem-pid").value.trim();
    const size = parseInt(document.getElementById("mem-size").value, 10);
    if (!pid || isNaN(size) || size <= 0) {
      showToast("Process size must be a positive number.");
      return;
    }
    if (state.memory.processes.some((p) => p.pid === pid)) {
      showToast(`Process "${pid}" already exists.`);
      return;
    }
    state.memory.processes.push({ pid, size });
    renderMemInputTable();
  });
  document.getElementById("mem-clear-btn").addEventListener("click", () => {
    stopMemPlay();
    state.memory.processes = [];
    renderMemInputTable();
  });
  document.getElementById("mem-run-btn").addEventListener("click", () => runMemSimulation(false));
  document.getElementById("mem-play-start-btn").addEventListener("click", () => runMemSimulation(true));
  document.getElementById("mem-compare-btn").addEventListener("click", compareAllMem);
  document.getElementById("mem-toggle-play").addEventListener("click", () => {
    if (state.memory.playing) { stopMemPlay(); return; }
    if (!state.memory.data || state.memory.comparing) { runMemSimulation(true); return; }
    if (state.memory.step >= state.memory.data.selected.steps.length - 1) state.memory.step = 0;
    state.memory.playing = true;
    document.getElementById("mem-toggle-play").textContent = "Pause";
    memLoop();
  });
  document.getElementById("mem-next").addEventListener("click", () => {
    stopMemPlay();
    if (!state.memory.data || state.memory.comparing) return;
    state.memory.step = Math.min(state.memory.data.selected.steps.length - 1, state.memory.step + 1);
    renderMemStep(state.memory.step);
  });
  document.getElementById("mem-prev").addEventListener("click", () => {
    stopMemPlay();
    if (!state.memory.data || state.memory.comparing) return;
    state.memory.step = Math.max(0, state.memory.step - 1);
    renderMemStep(state.memory.step);
  });
  document.getElementById("mem-speed").addEventListener("input", (e) => {
    document.getElementById("mem-speed-val").textContent = parseFloat(e.target.value).toFixed(2) + "x";
  });

  document.querySelectorAll("[data-pg-preset]").forEach((btn) => {
    btn.addEventListener("click", () => loadPgPreset(btn.dataset.pgPreset));
  });
  document.getElementById("pg-run-btn").addEventListener("click", () => runPgSimulation(false));
  document.getElementById("pg-play-start-btn").addEventListener("click", () => runPgSimulation(true));
  document.getElementById("pg-compare-btn").addEventListener("click", compareAllPg);
  document.getElementById("pg-toggle-play").addEventListener("click", () => {
    if (state.paging.playing) { stopPgPlay(); return; }
    if (!state.paging.data || state.paging.comparing) { runPgSimulation(true); return; }
    if (state.paging.step >= state.paging.data.selected.steps.length - 1) state.paging.step = 0;
    state.paging.playing = true;
    document.getElementById("pg-toggle-play").textContent = "Pause";
    pgLoop();
  });
  document.getElementById("pg-next").addEventListener("click", () => {
    stopPgPlay();
    if (!state.paging.data || state.paging.comparing) return;
    state.paging.step = Math.min(state.paging.data.selected.steps.length - 1, state.paging.step + 1);
    renderPgStep(state.paging.step);
  });
  document.getElementById("pg-prev").addEventListener("click", () => {
    stopPgPlay();
    if (!state.paging.data || state.paging.comparing) return;
    state.paging.step = Math.max(0, state.paging.step - 1);
    renderPgStep(state.paging.step);
  });
  document.getElementById("pg-speed").addEventListener("input", (e) => {
    document.getElementById("pg-speed-val").textContent = parseFloat(e.target.value).toFixed(2) + "x";
  });
}

window.addEventListener("DOMContentLoaded", () => {
  bindEvents();
  loadCpuPreset("srtf");
  loadMemPreset("classic");
  loadPgPreset("classic");
});
