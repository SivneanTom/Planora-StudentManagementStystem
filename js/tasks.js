import { STATUSES } from "./data.js";
import { loadTasks, saveTasks, exportTasks, parseImportedTasks } from "./storage.js";
import { validateTask, validateImportedTasks } from "./validation.js";

let tasks = loadTasks();
let currentFilters = {
  search: "",
  status: "Pending",
  priority: "all",
  dateScope: "all",
  customDate: "",
  sort: "due-asc"
};
let toastTimer;

const MODULE_META = {
  Pending: {
    title: "Pending Tasks",
    subtitle: "Tasks waiting to be started. Click any module above to switch views.",
    dotClass: "pending-dot"
  },
  "In Progress": {
    title: "In Progress Tasks",
    subtitle: "Active work currently underway. Update status directly in the table.",
    dotClass: "progress-dot"
  },
  Completed: {
    title: "Completed Tasks",
    subtitle: "Finished tasks kept for your records and progress history.",
    dotClass: "completed-dot"
  },
  all: {
    title: "All Tasks",
    subtitle: "Showing tasks across all modules. Click any module above to focus on one status.",
    dotClass: "all-dot"
  }
};

const byId = id => document.getElementById(id);
const escapeHTML = value => String(value ?? "").replace(/[&<>"']/g, char => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[char]);

export function getTasks() { return tasks; }
export function getTodayString() {
  const today = new Date();
  return `${today.getFullYear()}-${String(today.getMonth() + 1).padStart(2, "0")}-${String(today.getDate()).padStart(2, "0")}`;
}
function dateOffsetString(days) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + days);
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, "0")}-${String(date.getDate()).padStart(2, "0")}`;
}
export function parseLocalDate(dateString) {
  if (!dateString) return null;
  const [year, month, day] = dateString.split("-").map(Number);
  const date = new Date(year, month - 1, day);
  return Number.isNaN(date.getTime()) ? null : date;
}
export function formatDate(dateString) {
  const date = parseLocalDate(dateString);
  return date ? date.toLocaleDateString(undefined, { month: "short", day: "numeric", year: "numeric" }) : "No due date";
}
function formatShortDate(dateString) {
  const date = parseLocalDate(dateString);
  return date ? date.toLocaleDateString(undefined, { month: "short", day: "numeric" }) : "";
}
export function getRemainingTime(task) {
  if (!task.dueDate) return "No deadline";
  if (task.status === "Completed") return "Completed";
  const due = parseLocalDate(task.dueDate);
  const today = parseLocalDate(getTodayString());
  const difference = Math.round((due - today) / 86400000);
  if (difference < 0) return `${Math.abs(difference)} day${Math.abs(difference) === 1 ? "" : "s"} overdue`;
  if (difference === 0) return "Due today";
  return `${difference} day${difference === 1 ? "" : "s"} left`;
}
export function isOverdue(task) { return task.status !== "Completed" && Boolean(task.dueDate) && task.dueDate < getTodayString(); }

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

function showToast(message) {
  const toast = byId("toast");
  toast.textContent = message;
  toast.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => toast.classList.remove("show"), 2600);
}

function commitTasks(toastMessage = "Tasks saved successfully.") {
  if (saveTasks(tasks)) {
    renderTasks();
    if (toastMessage) showToast(toastMessage);
  }
}

function nextTaskId() {
  const largest = tasks.reduce((max, task) => {
    const match = String(task.id).match(/^TASK-(\d+)$/);
    return match ? Math.max(max, Number(match[1])) : max;
  }, 0);
  return `TASK-${String(largest + 1).padStart(3, "0")}`;
}

function filterByDateScope(list, scope, customDate = "") {
  const todayStr = getTodayString();
  if (scope === "today") return list.filter(task => task.dueDate === todayStr);
  if (scope === "week") {
    const endStr = dateOffsetString(6);
    return list.filter(task => Boolean(task.dueDate) && task.dueDate >= todayStr && task.dueDate <= endStr);
  }
  if (scope === "overdue") return list.filter(isOverdue);
  if (scope === "custom" && customDate) return list.filter(task => task.dueDate === customDate);
  return list;
}

function getScopeLabel() {
  const todayStr = getTodayString();
  if (currentFilters.dateScope === "today") return "today";
  if (currentFilters.dateScope === "week") return "next 7 days";
  if (currentFilters.dateScope === "overdue") return "overdue";
  if (currentFilters.dateScope === "custom" && currentFilters.customDate) {
    return currentFilters.customDate === todayStr ? "today" : formatShortDate(currentFilters.customDate);
  }
  return "total";
}

function renderDateScopeBar() {
  const allCount = tasks.length;
  const todayCount = filterByDateScope(tasks, "today").length;
  const weekCount = filterByDateScope(tasks, "week").length;
  const overdueCount = filterByDateScope(tasks, "overdue").length;

  byId("scope-count-all").textContent = allCount;
  byId("scope-count-today").textContent = todayCount;
  byId("scope-count-week").textContent = weekCount;
  byId("scope-count-overdue").textContent = overdueCount;

  document.querySelectorAll("[data-date-scope]").forEach(btn => {
    const active = currentFilters.dateScope === btn.dataset.dateScope;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-pressed", String(active));
  });

  const dateInput = byId("custom-date-filter");
  dateInput.value = currentFilters.dateScope === "custom" ? currentFilters.customDate : "";
  dateInput.classList.toggle("has-value", currentFilters.dateScope === "custom" && Boolean(currentFilters.customDate));

  const todayStr = getTodayString();
  const summaryEl = byId("scope-summary-text");
  if (currentFilters.dateScope === "today") {
    const todayDate = parseLocalDate(todayStr);
    summaryEl.textContent = `Today · ${todayDate.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" })}`;
  } else if (currentFilters.dateScope === "week") {
    summaryEl.textContent = `Next 7 days · ${formatShortDate(todayStr)} – ${formatShortDate(dateOffsetString(6))}`;
  } else if (currentFilters.dateScope === "overdue") {
    summaryEl.textContent = "Showing open overdue tasks";
  } else if (currentFilters.dateScope === "custom" && currentFilters.customDate) {
    summaryEl.textContent = `Date · ${formatDate(currentFilters.customDate)}`;
  } else {
    summaryEl.textContent = "Showing all dates";
  }
}

function hasSubFilters() {
  return Boolean(currentFilters.search || currentFilters.priority !== "all");
}

function getFilteredTasks(scopedTasks) {
  const query = currentFilters.search.toLowerCase();
  const result = scopedTasks.filter(task => {
    const searchMatches = !query
      || task.title.toLowerCase().includes(query)
      || String(task.description || "").toLowerCase().includes(query)
      || String(task.id || "").toLowerCase().includes(query);
    const statusMatches = currentFilters.status === "all" || task.status === currentFilters.status;
    const priorityMatches = currentFilters.priority === "all" || task.priority === currentFilters.priority;
    return searchMatches && statusMatches && priorityMatches;
  });

  const priorityRank = { High: 3, Medium: 2, Low: 1 };
  result.sort((a, b) => {
    if (currentFilters.sort === "due-asc") return (a.dueDate || "9999-12-31").localeCompare(b.dueDate || "9999-12-31");
    if (currentFilters.sort === "due-desc") return (b.dueDate || "0000-01-01").localeCompare(a.dueDate || "0000-01-01");
    if (currentFilters.sort === "priority-desc") return priorityRank[b.priority] - priorityRank[a.priority];
    if (currentFilters.sort === "priority-asc") return priorityRank[a.priority] - priorityRank[b.priority];
    return a.title.localeCompare(b.title);
  });
  return result;
}

function renderStatusModules(scopedTasks) {
  const total = scopedTasks.length;
  const todayStr = getTodayString();
  const scopeLabel = getScopeLabel();
  const pendingTasks = scopedTasks.filter(t => t.status === "Pending");
  const progressTasks = scopedTasks.filter(t => t.status === "In Progress");
  const completedTasks = scopedTasks.filter(t => t.status === "Completed");

  const [pendingPct, progressPct, completedPct] = computePercentages(
    [pendingTasks.length, progressTasks.length, completedTasks.length],
    total
  );

  // Pending summary
  const pendingOverdue = pendingTasks.filter(isOverdue).length;
  const pendingHigh = pendingTasks.filter(t => t.priority === "High").length;
  byId("module-pending-count").textContent = pendingTasks.length;
  byId("module-pending-share").textContent = `${pendingPct}% of ${scopeLabel}`;
  byId("module-pending-bar").style.width = `${pendingPct}%`;
  byId("module-pending-summary").innerHTML = `
    <span class="summary-chip${pendingOverdue ? " alert" : ""}">${pendingOverdue} overdue</span>
    <span class="summary-chip${pendingHigh ? " warm" : ""}">${pendingHigh} high priority</span>
  `;

  // In Progress summary
  const progressOverdue = progressTasks.filter(isOverdue).length;
  const progressToday = progressTasks.filter(t => t.dueDate === todayStr).length;
  const progressHigh = progressTasks.filter(t => t.priority === "High").length;
  byId("module-progress-count").textContent = progressTasks.length;
  byId("module-progress-share").textContent = `${progressPct}% of ${scopeLabel}`;
  byId("module-progress-bar").style.width = `${progressPct}%`;
  byId("module-progress-summary").innerHTML = `
    ${progressOverdue
      ? `<span class="summary-chip alert">${progressOverdue} overdue</span>`
      : `<span class="summary-chip${progressToday ? " cool" : ""}">${progressToday} due today</span>`}
    <span class="summary-chip${progressHigh ? " warm" : ""}">${progressHigh} high priority</span>
  `;

  // Completed summary
  const remainingCount = total - completedTasks.length;
  byId("module-completed-count").textContent = completedTasks.length;
  byId("module-completed-share").textContent = `${completedPct}% of ${scopeLabel}`;
  byId("module-completed-bar").style.width = `${completedPct}%`;
  byId("module-completed-summary").innerHTML = `
    <span class="summary-chip good">${completedTasks.length} of ${total} done</span>
    <span class="summary-chip">${remainingCount === 0 && total > 0 ? "All caught up" : `${remainingCount} remaining`}</span>
  `;

  // Sync active module cards
  document.querySelectorAll("[data-module-status]").forEach(btn => {
    const active = currentFilters.status === btn.dataset.moduleStatus;
    btn.classList.toggle("is-active", active);
    btn.setAttribute("aria-selected", String(active));
    const pill = btn.querySelector(".module-state-pill");
    if (pill) pill.textContent = active ? "Viewing" : "Open";
  });
}

function getTimePillClass(task) {
  if (task.status === "Completed") return " is-completed";
  if (isOverdue(task)) return " is-overdue";
  if (task.dueDate && task.dueDate === getTodayString()) return " is-today";
  return "";
}

function taskTableRow(task) {
  const overdue = isOverdue(task);
  const statusClass = `status-${task.status.toLowerCase().replace(" ", "-")}`;
  return `<tr>
    <td class="task-title-cell">
      <div class="task-title-row">
        <span class="task-id-tag">${escapeHTML(task.id)}</span>
        <button type="button" class="task-title-link" data-edit="${escapeHTML(task.id)}">${escapeHTML(task.title)}</button>
      </div>
      <small class="table-description">${escapeHTML(task.description || "No description provided.")}</small>
    </td>
    <td><span class="priority-badge priority-${task.priority.toLowerCase()}">${task.priority}</span></td>
    <td>
      <select class="table-status-select ${statusClass}" data-status-id="${escapeHTML(task.id)}" aria-label="Change status for ${escapeHTML(task.title)}">
        ${STATUSES.map(status => `<option value="${status}" ${task.status === status ? "selected" : ""}>${status}</option>`).join("")}
      </select>
    </td>
    <td class="${overdue ? "overdue-text" : ""}">${escapeHTML(formatDate(task.dueDate))}</td>
    <td><span class="time-pill${getTimePillClass(task)}">${escapeHTML(getRemainingTime(task))}</span></td>
    <td class="actions-col">
      <div class="row-actions">
        <button type="button" class="row-action-btn" data-edit="${escapeHTML(task.id)}" aria-label="Edit ${escapeHTML(task.title)}">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M12 20h9" /><path d="M16.5 3.5a2.1 2.1 0 0 1 3 3L7 19l-4 1 1-4Z" /></svg>
          Edit
        </button>
        <button type="button" class="row-action-btn danger" data-delete="${escapeHTML(task.id)}" aria-label="Delete ${escapeHTML(task.title)}">
          <svg class="icon" viewBox="0 0 24 24" aria-hidden="true"><path d="M3 6h18M8 6V4h8v2M19 6l-1 14H6L5 6" /></svg>
        </button>
      </div>
    </td>
  </tr>`;
}

export function renderTasks() {
  renderDateScopeBar();
  const scopedTasks = filterByDateScope(tasks, currentFilters.dateScope, currentFilters.customDate);
  renderStatusModules(scopedTasks);

  const meta = MODULE_META[currentFilters.status] || MODULE_META.all;
  const filtered = getFilteredTasks(scopedTasks);
  const scopeText = currentFilters.dateScope === "all" ? "" : ` (${getScopeLabel()})`;

  const dot = byId("active-module-dot");
  dot.className = `column-dot ${meta.dotClass}`;
  byId("active-module-title").textContent = `${meta.title}${scopeText}`;
  byId("active-module-subtitle").textContent = meta.subtitle;
  byId("task-result-count").textContent = `${filtered.length} task${filtered.length === 1 ? "" : "s"}`;

  const showAllBtn = byId("show-all-statuses");
  showAllBtn.hidden = currentFilters.status === "all";
  showAllBtn.textContent = `View all (${scopedTasks.length})`;

  const tbody = byId("tasks-table-body");
  if (filtered.length) {
    tbody.innerHTML = filtered.map(taskTableRow).join("");
  } else {
    const filteredEmpty = hasSubFilters();
    const label = currentFilters.status === "all" ? "tasks" : `${currentFilters.status.toLowerCase()} tasks`;
    const dateHint = currentFilters.dateScope === "all" ? "" : ` for ${getScopeLabel()}`;
    tbody.innerHTML = `<tr>
      <td colspan="6" class="table-empty-state">
        <strong>${filteredEmpty ? `No ${label} match your current filters` : `No ${label}${dateHint}`}</strong>
        <p>${filteredEmpty ? "Try clearing your search or priority filter." : currentFilters.dateScope === "all" ? "Add a new task to get started in this module." : "Switch to All days to view your full workspace or add a task for this date."}</p>
        <div class="row-actions">
          ${filteredEmpty
            ? `<button type="button" class="button button-outline" data-empty-reset>Clear filters</button>`
            : `<button type="button" class="button button-primary" data-empty-add>+ Add ${currentFilters.status === "all" ? "task" : `${currentFilters.status} task`}</button>${currentFilters.dateScope !== "all" ? `<button type="button" class="button button-outline" data-empty-all-days>Show all days</button>` : ""}`}
        </div>
      </td>
    </tr>`;
  }
}

function clearFormErrors() {
  ["title-error", "priority-error", "status-error", "date-error"].forEach(id => byId(id).textContent = "");
  byId("form-error").textContent = "";
}

function getDefaultDueDate() {
  if (currentFilters.dateScope === "today") return getTodayString();
  if (currentFilters.dateScope === "custom" && currentFilters.customDate) return currentFilters.customDate;
  return "";
}

export function openCreateTaskModal(defaultDueDate = "", defaultStatus = "Pending") {
  openModal(null, defaultStatus, defaultDueDate);
}

function openModal(task = null, defaultStatus = null, defaultDueDate = "") {
  clearFormErrors();
  byId("task-form").reset();
  byId("task-id").value = task ? task.id : "";
  byId("modal-title").textContent = task ? "Edit task" : "Create a task";
  byId("task-title").value = task?.title || "";
  byId("task-description").value = task?.description || "";
  byId("task-priority").value = task?.priority || "Medium";
  byId("task-status").value = task?.status || (STATUSES.includes(defaultStatus) ? defaultStatus : "Pending");
  byId("task-due-date").value = task ? (task.dueDate || "") : defaultDueDate;
  const deleteButton = byId("delete-task-button");
  if (deleteButton) deleteButton.hidden = !task;
  byId("task-modal").classList.add("visible");
  byId("task-modal").setAttribute("aria-hidden", "false");
  byId("task-title").focus();
}

function closeModal() {
  byId("task-modal").classList.remove("visible");
  byId("task-modal").setAttribute("aria-hidden", "true");
}

function saveTaskFromForm(event) {
  event.preventDefault();
  clearFormErrors();
  const task = {
    title: byId("task-title").value.trim(),
    description: byId("task-description").value.trim(),
    priority: byId("task-priority").value,
    status: byId("task-status").value,
    dueDate: byId("task-due-date").value
  };
  const errors = validateTask(task);
  Object.entries(errors).forEach(([field, message]) => {
    const elementId = field === "date" ? "date-error" : `${field}-error`;
    byId(elementId).textContent = message;
  });
  if (Object.keys(errors).length) return;

  const existingId = byId("task-id").value;
  if (existingId) {
    const existingTask = tasks.find(item => item.id === existingId);
    if (!existingTask) { byId("form-error").textContent = "This task could not be found. Please refresh and try again."; return; }
    Object.assign(existingTask, task, { updatedAt: new Date().toISOString() });
  } else {
    tasks.push({ id: nextTaskId(), ...task, createdAt: new Date().toISOString() });
  }
  closeModal();
  commitTasks(existingId ? "Task updated." : "Task created.");
}

function deleteTask(id) {
  const task = tasks.find(item => item.id === id);
  if (!task) return false;
  if (!confirm(`Delete "${task.title}"? This action cannot be undone.`)) return false;
  tasks = tasks.filter(item => item.id !== id);
  commitTasks("Task deleted.");
  return true;
}

function changeStatus(id, status) {
  const task = tasks.find(item => item.id === id);
  if (!task || !STATUSES.includes(status)) return;
  task.status = status;
  task.updatedAt = new Date().toISOString();
  commitTasks(`Moved to ${status}.`);
}

async function importJsonFile(file) {
  if (!file) return;
  try {
    const fileText = await file.text();
    const parsed = parseImportedTasks(fileText);
    if (parsed.error) throw new Error(parsed.error);
    const validationError = validateImportedTasks(parsed.tasks);
    if (validationError) throw new Error(validationError);
    if (!confirm(`Import ${parsed.tasks.length} tasks? This will replace your current task list.`)) return;
    tasks = parsed.tasks.map(task => ({ ...task, description: task.description || "", createdAt: task.createdAt || new Date().toISOString() }));
    commitTasks("JSON tasks imported.");
  } catch (error) {
    showToast(`Import failed: ${error.message}`);
  } finally {
    byId("import-json").value = "";
  }
}

function resetSubFilters() {
  currentFilters.search = "";
  currentFilters.priority = "all";
  currentFilters.sort = "due-asc";
  byId("search-input").value = "";
  byId("priority-filter").value = "all";
  byId("sort-select").value = "due-asc";
  renderTasks();
}

export function openTasksWithFilter(filters = {}) {
  const mappedScope = filters.dateScope
    ?? (filters.deadline === "today" ? "today" : filters.deadline === "overdue" ? "overdue" : "all");
  currentFilters = {
    search: filters.search ?? "",
    status: filters.status ?? "all",
    priority: filters.priority ?? "all",
    dateScope: mappedScope,
    customDate: filters.customDate ?? "",
    sort: filters.sort ?? "due-asc"
  };
  byId("search-input").value = currentFilters.search;
  byId("priority-filter").value = currentFilters.priority;
  byId("sort-select").value = currentFilters.sort;
  document.querySelector('[data-page="tasks"]').click();
  renderTasks();
}

export function initializeTasks() {
  byId("task-form").addEventListener("submit", saveTaskFromForm);
  byId("top-add-task").addEventListener("click", () => openModal(null, currentFilters.status, getDefaultDueDate()));
  byId("module-add-task").addEventListener("click", () => openModal(null, currentFilters.status, getDefaultDueDate()));
  ["close-modal", "cancel-modal"].forEach(id => byId(id).addEventListener("click", closeModal));
  document.querySelectorAll("[data-open-task]").forEach(button => button.addEventListener("click", () => openModal()));
  byId("task-modal").addEventListener("click", event => { if (event.target === byId("task-modal")) closeModal(); });
  document.addEventListener("keydown", event => { if (event.key === "Escape") closeModal(); });

  document.querySelectorAll("[data-date-scope]").forEach(btn => {
    btn.addEventListener("click", () => {
      currentFilters.dateScope = btn.dataset.dateScope;
      currentFilters.customDate = "";
      renderTasks();
    });
  });

  byId("custom-date-filter").addEventListener("change", event => {
    const picked = event.target.value;
    if (picked) {
      currentFilters.dateScope = "custom";
      currentFilters.customDate = picked;
    } else {
      currentFilters.dateScope = "all";
      currentFilters.customDate = "";
    }
    renderTasks();
  });

  document.querySelectorAll("[data-module-status]").forEach(moduleBtn => {
    moduleBtn.addEventListener("click", () => {
      currentFilters.status = moduleBtn.dataset.moduleStatus;
      renderTasks();
    });
  });

  byId("show-all-statuses").addEventListener("click", () => {
    currentFilters.status = "all";
    renderTasks();
  });

  byId("search-input").addEventListener("input", event => { currentFilters.search = event.target.value.trim(); renderTasks(); });
  byId("priority-filter").addEventListener("change", event => { currentFilters.priority = event.target.value; renderTasks(); });
  byId("sort-select").addEventListener("change", event => { currentFilters.sort = event.target.value; renderTasks(); });
  byId("reset-filters").addEventListener("click", resetSubFilters);

  byId("export-json").addEventListener("click", () => { exportTasks(tasks); showToast("JSON backup downloaded."); });
  byId("import-json").addEventListener("change", event => importJsonFile(event.target.files[0]));

  document.addEventListener("click", event => {
    const editButton = event.target.closest("[data-edit]");
    if (editButton) {
      const task = tasks.find(item => item.id === editButton.dataset.edit);
      if (!task) return;
      openModal(task);
      const actions = document.querySelector("#task-modal .modal-actions");
      let deleteButton = byId("delete-task-button");
      if (!deleteButton) {
        deleteButton = document.createElement("button");
        deleteButton.type = "button";
        deleteButton.id = "delete-task-button";
        deleteButton.className = "button button-danger";
        deleteButton.textContent = "Delete";
        actions.insertBefore(deleteButton, actions.firstChild);
      }
      deleteButton.hidden = false;
      deleteButton.onclick = () => {
        if (deleteTask(task.id)) {
          closeModal();
          deleteButton.hidden = true;
        }
      };
      return;
    }

    const deleteBtn = event.target.closest("[data-delete]");
    if (deleteBtn) {
      deleteTask(deleteBtn.dataset.delete);
      return;
    }

    if (event.target.closest("[data-empty-reset]")) {
      resetSubFilters();
      return;
    }

    if (event.target.closest("[data-empty-all-days]")) {
      currentFilters.dateScope = "all";
      currentFilters.customDate = "";
      renderTasks();
      return;
    }

    if (event.target.closest("[data-empty-add]")) {
      openModal(null, currentFilters.status, getDefaultDueDate());
    }
  });

  document.addEventListener("change", event => {
    const statusSelect = event.target.closest("[data-status-id]");
    if (statusSelect) changeStatus(statusSelect.dataset.statusId, statusSelect.value);
  });

  byId("view-high-priority").addEventListener("click", () => {
    openTasksWithFilter({ priority: "High" });
  });

  renderTasks();
}
