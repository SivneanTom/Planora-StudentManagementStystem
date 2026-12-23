import { initializeTasks } from "./tasks.js";
import { renderDashboard } from "./dashboard.js";
import { initializeProfile } from "./profile.js";
import { initializeCalendar, renderCalendar } from "./calendar.js";

const pageNames = { dashboard: "Dashboard", tasks: "My Tasks", calendar: "Calendar" };
function showPage(pageName) {
  document.querySelectorAll(".page").forEach(page => page.classList.toggle("active", page.id === `${pageName}-page`));
  document.querySelectorAll(".nav-link").forEach(button => button.classList.toggle("active", button.dataset.page === pageName));
  document.getElementById("page-title").textContent = pageNames[pageName] || "Planora";
  if (pageName === "dashboard") renderDashboard();
  if (pageName === "calendar") renderCalendar();
  document.getElementById("sidebar").classList.remove("mobile-open");
}

document.addEventListener("DOMContentLoaded", () => {
  initializeTasks();
  initializeCalendar();
  initializeProfile();
  renderDashboard();
  document.querySelectorAll("[data-page]").forEach(button => button.addEventListener("click", () => showPage(button.dataset.page)));
  document.querySelectorAll("[data-go-page]").forEach(button => button.addEventListener("click", event => {
    if (button.tagName === "A") event.preventDefault();
    showPage(button.dataset.goPage);
  }));
  document.getElementById("mobile-menu").addEventListener("click", () => document.getElementById("sidebar").classList.toggle("mobile-open"));
  const now = new Date();
  document.getElementById("header-date").textContent = now.toLocaleDateString(undefined, { weekday: "short", month: "short", day: "numeric" });
  document.getElementById("today-label").textContent = now.toLocaleDateString(undefined, { weekday: "long", month: "long", day: "numeric" });
});
window.addEventListener("tasks:updated", () => { renderDashboard(); renderCalendar(); });
window.addEventListener("storage", event => { if (event.key === "planora_tasks_v1") location.reload(); });
