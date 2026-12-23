import { STATUSES, PRIORITIES } from "./data.js";

export function validateTask(task) {
  const errors = {};
  const title = String(task.title || "").trim();

  if (title.length === 0) errors.title = "Please enter a task title.";
  else if (title.length < 3) errors.title = "Title must contain at least 3 characters.";
  else if (title.length > 80) errors.title = "Title cannot exceed 80 characters.";

  if (!PRIORITIES.includes(task.priority)) errors.priority = "Choose a valid priority.";
  if (!STATUSES.includes(task.status)) errors.status = "Choose a valid status.";

  if (task.dueDate) {
    // Regex checks the YYYY-MM-DD format; Date verifies that the date exists.
    const datePattern = /^\d{4}-\d{2}-\d{2}$/;
    const parsedDate = new Date(`${task.dueDate}T12:00:00`);
    if (!datePattern.test(task.dueDate) || Number.isNaN(parsedDate.getTime()) || parsedDate.toISOString().slice(0, 10) !== task.dueDate) {
      errors.date = "Enter a valid due date.";
    }
  }
  return errors;
}

export function validateImportedTasks(tasks) {
  // every() checks each record; Set prevents duplicate task IDs.
  const ids = new Set();
  const valid = tasks.every(task => {
    if (!task || typeof task !== "object" || Array.isArray(task)) return false;
    if (typeof task.id !== "string" || !/^TASK-\d{3,}$/.test(task.id) || ids.has(task.id)) return false;
    ids.add(task.id);
    if (typeof task.title !== "string" || task.title.trim().length < 3 || task.title.trim().length > 80) return false;
    if (!PRIORITIES.includes(task.priority) || !STATUSES.includes(task.status)) return false;
    if (task.description !== undefined && typeof task.description !== "string") return false;
    if (task.dueDate !== "" && task.dueDate !== undefined) {
      const pattern = /^\d{4}-\d{2}-\d{2}$/;
      const date = new Date(`${task.dueDate}T12:00:00`);
      if (!pattern.test(task.dueDate) || Number.isNaN(date.getTime()) || date.toISOString().slice(0, 10) !== task.dueDate) return false;
    }
    return true;
  });
  return valid ? "" : "One or more records are invalid. Check unique task IDs, titles, priorities, statuses, and dates.";
}
