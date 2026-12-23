import { getTasks, getRemainingTime, isOverdue, getTodayString, openCreateTaskModal, openTasksWithFilter } from "./tasks.js";

let visibleMonth = new Date();
let selectedDate = new Date();

const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

function dateKey(date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}

function getTimePillClass(task) {
  if (task.status === "Completed") return " is-completed";
  if (isOverdue(task)) return " is-overdue";
  if (task.dueDate && task.dueDate === getTodayString()) return " is-today";
  return "";
}

function renderSelectedDay() {
  const key = dateKey(selectedDate);
  const shortLabel = selectedDate.toLocaleDateString(undefined, { month: "short", day: "numeric" });
  const tasks = getTasks().filter(task => task.dueDate === key);

  document.getElementById("selected-day-title").textContent = selectedDate.toLocaleDateString(undefined, {
    weekday: "long",
    month: "long",
    day: "numeric"
  });
  document.getElementById("selected-day-subtitle").textContent = tasks.length
    ? `${tasks.length} task${tasks.length === 1 ? "" : "s"} scheduled for this day`
    : "No tasks scheduled yet";

  const listEl = document.getElementById("selected-day-tasks");
  if (tasks.length) {
    listEl.innerHTML = tasks.map(task => `
      <article class="day-task priority-${task.priority.toLowerCase()}-border">
        <div class="day-task-top">
          <button type="button" class="day-task-title" data-edit="${escapeHTML(task.id)}">${escapeHTML(task.title)}</button>
          <button type="button" class="row-action-btn" data-edit="${escapeHTML(task.id)}" aria-label="Edit ${escapeHTML(task.title)}">Edit</button>
        </div>
        ${task.description ? `<p class="day-task-desc">${escapeHTML(task.description)}</p>` : ""}
        <div class="day-task-meta">
          <span class="priority-badge priority-${task.priority.toLowerCase()}">${task.priority}</span>
          <span class="status-badge status-${task.status.toLowerCase().replace(" ", "-")}">${task.status}</span>
          <span class="time-pill${getTimePillClass(task)}">${escapeHTML(getRemainingTime(task))}</span>
        </div>
      </article>
    `).join("");
  } else {
    listEl.innerHTML = `
      <div class="day-empty-box">
        <strong>Free day on ${escapeHTML(shortLabel)}</strong>
        <p>No tasks are scheduled for this date yet.</p>
        <button type="button" class="button button-primary button-sm" data-calendar-empty-add>
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 5v14M5 12h14" /></svg>
          Add task for ${escapeHTML(shortLabel)}
        </button>
      </div>
    `;
  }

  const footer = document.getElementById("selected-day-footer");
  footer.hidden = tasks.length === 0;
}

function selectDateFromKey(key) {
  const [y, m, d] = key.split("-").map(Number);
  selectedDate = new Date(y, m - 1, d);
  renderCalendar();
}

export function renderCalendar() {
  const year = visibleMonth.getFullYear();
  const month = visibleMonth.getMonth();
  document.getElementById("calendar-month-label").textContent = visibleMonth.toLocaleDateString(undefined, { month: "long", year: "numeric" });
  const firstDay = new Date(year, month, 1).getDay();
  const daysInMonth = new Date(year, month + 1, 0).getDate();
  const todayKey = dateKey(new Date());
  const selectedKey = dateKey(selectedDate);
  const tasks = getTasks();

  let cells = "";
  for (let blank = 0; blank < firstDay; blank++) {
    cells += `<div class="calendar-cell muted-cell" aria-hidden="true"></div>`;
  }

  for (let day = 1; day <= daysInMonth; day++) {
    const date = new Date(year, month, day);
    const key = dateKey(date);
    const dayTasks = tasks.filter(task => task.dueDate === key);
    const classes = [
      "calendar-cell",
      key === todayKey ? "is-today" : "",
      key === selectedKey ? "is-selected" : ""
    ].filter(Boolean).join(" ");

    cells += `
      <div class="${classes}" role="button" tabindex="0" data-calendar-date="${key}" aria-pressed="${key === selectedKey}">
        <div class="calendar-cell-top">
          <span class="calendar-day-number">${day}</span>
          <button type="button" class="cell-add-btn" data-calendar-add="${key}" title="Add task for ${key}" aria-label="Add task for ${key}">+</button>
        </div>
        ${dayTasks.length
          ? `<span class="calendar-task-dots">${dayTasks.slice(0, 3).map(task => `<i class="${task.priority.toLowerCase()}" title="${escapeHTML(task.title)}"></i>`).join("")}</span><small>${dayTasks.length} task${dayTasks.length === 1 ? "" : "s"}</small>`
          : ""}
      </div>
    `;
  }

  document.getElementById("calendar-days").innerHTML = cells;
  renderSelectedDay();
}

export function initializeCalendar() {
  document.getElementById("previous-month").addEventListener("click", () => {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() - 1, 1);
    renderCalendar();
  });
  document.getElementById("next-month").addEventListener("click", () => {
    visibleMonth = new Date(visibleMonth.getFullYear(), visibleMonth.getMonth() + 1, 1);
    renderCalendar();
  });
  document.getElementById("calendar-today").addEventListener("click", () => {
    const now = new Date();
    visibleMonth = new Date(now.getFullYear(), now.getMonth(), 1);
    selectedDate = now;
    renderCalendar();
  });

  document.getElementById("calendar-add-task").addEventListener("click", () => {
    openCreateTaskModal(dateKey(selectedDate));
  });

  document.getElementById("calendar-view-in-tasks").addEventListener("click", () => {
    openTasksWithFilter({ dateScope: "custom", customDate: dateKey(selectedDate), status: "all" });
  });

  document.getElementById("selected-day-tasks").addEventListener("click", event => {
    if (event.target.closest("[data-calendar-empty-add]")) {
      openCreateTaskModal(dateKey(selectedDate));
    }
  });

  const daysGrid = document.getElementById("calendar-days");
  daysGrid.addEventListener("click", event => {
    const addBtn = event.target.closest("[data-calendar-add]");
    if (addBtn) {
      event.stopPropagation();
      const key = addBtn.dataset.calendarAdd;
      selectDateFromKey(key);
      openCreateTaskModal(key);
      return;
    }
    const cell = event.target.closest("[data-calendar-date]");
    if (cell) selectDateFromKey(cell.dataset.calendarDate);
  });

  daysGrid.addEventListener("dblclick", event => {
    const cell = event.target.closest("[data-calendar-date]");
    if (cell) {
      const key = cell.dataset.calendarDate;
      selectDateFromKey(key);
      openCreateTaskModal(key);
    }
  });

  daysGrid.addEventListener("keydown", event => {
    const cell = event.target.closest("[data-calendar-date]");
    if (!cell || event.target.closest("[data-calendar-add]")) return;
    if (event.key === "Enter" || event.key === " ") {
      event.preventDefault();
      selectDateFromKey(cell.dataset.calendarDate);
    }
  });

  renderCalendar();
}
