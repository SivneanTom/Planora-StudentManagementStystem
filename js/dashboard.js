import { getTasks, getRemainingTime, formatDate, isOverdue, getTodayString, openTasksWithFilter } from "./tasks.js";

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

const STATUS_META = [
  { status: "Pending", label: "Pending", sub: "Waiting to start", color: "#f59e0b", tint: "#fef3c7", text: "#92400e" },
  { status: "In Progress", label: "In Progress", sub: "Currently active", color: "#4f46e5", tint: "#e0e7ff", text: "#3730a3" },
  { status: "Completed", label: "Completed", sub: "Finished work", color: "#0d9488", tint: "#d8f3ee", text: "#0f766e" }
];

let dashboardBound = false;

function computePercentages(counts, total) {
  if (!total) return counts.map(() => 0);
  const exact = counts.map(count => (count / total) * 100);
  const floored = exact.map(Math.floor);
  let remainder = 100 - floored.reduce((sum, val) => sum + val, 0);
  const order = exact
    .map((val, idx) => ({ idx, frac: val - floored[idx] }))
    .sort((a, b) => b.frac - a.frac);
  for (let i = 0; i < remainder; i++) floored[order[i].idx] += 1;
  return floored;
}

function polarToCartesian(cx, cy, radius, angleDeg) {
  const rad = ((angleDeg - 90) * Math.PI) / 180;
  return {
    x: cx + radius * Math.cos(rad),
    y: cy + radius * Math.sin(rad)
  };
}

function donutArcPath(cx, cy, outerR, innerR, startAngle, endAngle) {
  const outerStart = polarToCartesian(cx, cy, outerR, startAngle);
  const outerEnd = polarToCartesian(cx, cy, outerR, endAngle);
  const innerEnd = polarToCartesian(cx, cy, innerR, endAngle);
  const innerStart = polarToCartesian(cx, cy, innerR, startAngle);
  const largeArc = endAngle - startAngle > 180 ? 1 : 0;
  return [
    `M ${outerStart.x.toFixed(2)} ${outerStart.y.toFixed(2)}`,
    `A ${outerR} ${outerR} 0 ${largeArc} 1 ${outerEnd.x.toFixed(2)} ${outerEnd.y.toFixed(2)}`,
    `L ${innerEnd.x.toFixed(2)} ${innerEnd.y.toFixed(2)}`,
    `A ${innerR} ${innerR} 0 ${largeArc} 0 ${innerStart.x.toFixed(2)} ${innerStart.y.toFixed(2)}`,
    "Z"
  ].join(" ");
}

function renderStatusDonut(segments, total) {
  const chartContainer = document.getElementById("status-chart");
  const legendContainer = document.getElementById("status-legend");
  document.getElementById("chart-total-badge").textContent = `${total} task${total === 1 ? "" : "s"}`;

  const cx = 110;
  const cy = 110;
  const outerR = 96;
  const innerR = 48;
  const midR = (outerR + innerR) / 2;

  let slicesMarkup = "";
  let labelsMarkup = "";

  if (total === 0) {
    slicesMarkup = `<circle cx="${cx}" cy="${cy}" r="${midR}" fill="none" stroke="#e4eeeb" stroke-width="${outerR - innerR}" />`;
  } else {
    const activeSegments = segments.filter(seg => seg.count > 0);
    if (activeSegments.length === 1) {
      const only = activeSegments[0];
      slicesMarkup = `<circle class="donut-slice" data-status="${only.status}" cx="${cx}" cy="${cy}" r="${midR}" fill="none" stroke="${only.color}" stroke-width="${outerR - innerR}" role="button" tabindex="0" aria-label="${only.label}: ${only.count} tasks (100%)" />`;
      labelsMarkup = `<text class="donut-slice-label" x="${cx}" y="${cy - midR}">100%</text>`;
    } else {
      let currentAngle = 0;
      activeSegments.forEach(seg => {
        const sweep = (seg.count / total) * 360;
        const startAngle = currentAngle;
        const endAngle = currentAngle + sweep;
        const midAngle = startAngle + sweep / 2;
        const path = donutArcPath(cx, cy, outerR, innerR, startAngle, endAngle);

        slicesMarkup += `<path class="donut-slice" data-status="${seg.status}" d="${path}" fill="${seg.color}" stroke="#ffffff" stroke-width="2.5" stroke-linejoin="round" role="button" tabindex="0" aria-label="${seg.label}: ${seg.count} tasks (${seg.percent}%)" />`;

        if (seg.percent >= 8) {
          const pos = polarToCartesian(cx, cy, midR, midAngle);
          labelsMarkup += `<text class="donut-slice-label" x="${pos.x.toFixed(1)}" y="${pos.y.toFixed(1)}">${seg.percent}%</text>`;
        }
        currentAngle = endAngle;
      });
    }
  }

  chartContainer.innerHTML = `
    <svg class="donut-svg" viewBox="0 0 220 220" aria-hidden="false">
      ${slicesMarkup}
      ${labelsMarkup}
      <text class="donut-center-value" id="donut-center-value" x="${cx}" y="${cy - 8}">${total}</text>
      <text class="donut-center-label" id="donut-center-label" x="${cx}" y="${cy + 15}">${total === 1 ? "Total task" : "Total tasks"}</text>
    </svg>
  `;

  legendContainer.innerHTML = segments.map(seg => `
    <button type="button" class="legend-item" data-status="${seg.status}" style="--legend-color:${seg.color};--legend-tint:${seg.tint};--legend-text:${seg.text}">
      <span class="legend-dot"></span>
      <span class="legend-meta">
        <span class="legend-name">${seg.label}</span>
        <span class="legend-sub">${seg.sub}</span>
      </span>
      <span class="legend-values">
        <strong class="legend-count">${seg.count}</strong>
        <span class="legend-pct">${seg.percent}%</span>
      </span>
    </button>
  `).join("");

  const svg = chartContainer.querySelector(".donut-svg");
  const centerValue = chartContainer.querySelector("#donut-center-value");
  const centerLabel = chartContainer.querySelector("#donut-center-label");
  const segmentByStatus = new Map(segments.map(seg => [seg.status, seg]));

  const setActive = status => {
    const seg = status ? segmentByStatus.get(status) : null;
    svg.classList.toggle("has-hover", Boolean(seg && seg.count > 0));
    chartContainer.querySelectorAll(".donut-slice").forEach(el => el.classList.toggle("is-active", el.dataset.status === status));
    legendContainer.querySelectorAll(".legend-item").forEach(el => el.classList.toggle("is-active", el.dataset.status === status));
    if (seg) {
      centerValue.textContent = seg.count;
      centerLabel.textContent = `${seg.label} · ${seg.percent}%`;
    } else {
      centerValue.textContent = total;
      centerLabel.textContent = total === 1 ? "Total task" : "Total tasks";
    }
  };

  chartContainer.querySelectorAll(".donut-slice").forEach(slice => {
    slice.addEventListener("mouseenter", () => setActive(slice.dataset.status));
    slice.addEventListener("mouseleave", () => setActive(null));
    slice.addEventListener("focus", () => setActive(slice.dataset.status));
    slice.addEventListener("blur", () => setActive(null));
    slice.addEventListener("click", () => openTasksWithFilter({ status: slice.dataset.status }));
    slice.addEventListener("keydown", event => {
      if (event.key === "Enter" || event.key === " ") {
        event.preventDefault();
        openTasksWithFilter({ status: slice.dataset.status });
      }
    });
  });

  legendContainer.querySelectorAll(".legend-item").forEach(item => {
    item.addEventListener("mouseenter", () => setActive(item.dataset.status));
    item.addEventListener("mouseleave", () => setActive(null));
    item.addEventListener("focus", () => setActive(item.dataset.status));
    item.addEventListener("blur", () => setActive(null));
    item.addEventListener("click", () => openTasksWithFilter({ status: item.dataset.status }));
  });
}

function renderPriorityBreakdown(openTasks) {
  const container = document.getElementById("priority-bars");
  const openCount = openTasks.length;
  const levels = [
    { key: "High", cls: "high" },
    { key: "Medium", cls: "medium" },
    { key: "Low", cls: "low" }
  ];

  container.innerHTML = levels.map(level => {
    const count = openTasks.filter(task => task.priority === level.key).length;
    const width = openCount ? Math.round((count / openCount) * 100) : 0;
    return `
      <button type="button" class="priority-bar-row" data-priority-jump="${level.key}">
        <span class="priority-bar-label">${level.key}</span>
        <span class="priority-bar-track"><span class="priority-bar-fill ${level.cls}" style="width:${width}%"></span></span>
        <span class="priority-bar-count">${count}</span>
      </button>
    `;
  }).join("");

  container.querySelectorAll("[data-priority-jump]").forEach(btn => {
    btn.addEventListener("click", () => openTasksWithFilter({ priority: btn.dataset.priorityJump }));
  });
}

function bindDashboardActions() {
  if (dashboardBound) return;
  dashboardBound = true;
  document.querySelectorAll(".stat-card-button").forEach(card => {
    card.addEventListener("click", () => {
      if (card.dataset.filterDeadline) openTasksWithFilter({ deadline: card.dataset.filterDeadline });
      else if (card.dataset.filterPriority) openTasksWithFilter({ priority: card.dataset.filterPriority });
      else openTasksWithFilter({});
    });
  });
}

export function renderDashboard() {
  bindDashboardActions();
  const tasks = getTasks();
  const pending = tasks.filter(task => task.status === "Pending").length;
  const inProgress = tasks.filter(task => task.status === "In Progress").length;
  const completed = tasks.filter(task => task.status === "Completed").length;
  const openTasks = tasks.filter(task => task.status !== "Completed");
  const overdue = tasks.filter(isOverdue).length;
  const dueToday = openTasks.filter(task => task.dueDate === getTodayString()).length;
  const highPriority = openTasks.filter(task => task.priority === "High").length;
  const percent = tasks.length ? Math.round((completed / tasks.length) * 100) : 0;

  document.getElementById("stat-total").textContent = tasks.length;
  document.getElementById("stat-today").textContent = dueToday;
  document.getElementById("stat-overdue").textContent = overdue;
  document.getElementById("high-priority-count").textContent = highPriority;

  document.getElementById("stat-completed").textContent = `${completed} completed`;
  document.getElementById("progress-percent").textContent = `${percent}%`;
  document.getElementById("progress-fraction").textContent = `${completed} of ${tasks.length} tasks completed`;
  document.getElementById("progress-fill").style.width = `${percent}%`;
  document.getElementById("progress-message").textContent =
    percent === 100 && tasks.length
      ? "All tasks completed — great job!"
      : percent >= 50
        ? "Strong momentum, more than halfway done."
        : "Keep going, every task counts.";

  const counts = [pending, inProgress, completed];
  const percentages = computePercentages(counts, tasks.length);
  const segments = STATUS_META.map((meta, idx) => ({
    ...meta,
    count: counts[idx],
    percent: percentages[idx]
  }));
  renderStatusDonut(segments, tasks.length);
  renderPriorityBreakdown(openTasks);

  const hour = new Date().getHours();
  const greeting = hour < 12 ? "Good morning" : hour < 18 ? "Good afternoon" : "Good evening";
  document.getElementById("hero-greeting").textContent = `${greeting}, here is your plan.`;
  document.getElementById("hero-summary").textContent = tasks.length
    ? `${dueToday} due today · ${overdue} overdue · ${highPriority} high priority still open.`
    : "Add your first task to start planning.";

  const upcoming = openTasks.filter(task => task.dueDate)
    .sort((a, b) => a.dueDate.localeCompare(b.dueDate)).slice(0, 5);
  const table = document.getElementById("upcoming-table");
  table.innerHTML = upcoming.length
    ? upcoming.map(task => `<tr><td><strong>${escapeHTML(task.title)}</strong><small class="table-description">${escapeHTML(task.description || "No description")}</small></td><td><span class="priority-badge priority-${task.priority.toLowerCase()}">${task.priority}</span></td><td><span class="status-badge status-${task.status.toLowerCase().replace(" ", "-")}">${task.status}</span></td><td>${formatDate(task.dueDate)}</td><td class="${isOverdue(task) ? "overdue-text" : ""}">${getRemainingTime(task)}</td></tr>`).join("")
    : `<tr><td colspan="5" class="empty-message">No upcoming deadlines. Add a task to get started.</td></tr>`;
}
