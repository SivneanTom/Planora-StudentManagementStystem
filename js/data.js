// Planora sample data and shared constants.
export const STORAGE_KEY = "planora_tasks_v1";
export const STATUSES = ["Pending", "In Progress", "Completed"];
export const PRIORITIES = ["High", "Medium", "Low"];

// Dates are calculated from today so the sample remains useful whenever it is opened.
function dateFromToday(offset) {
  const date = new Date();
  date.setHours(12, 0, 0, 0);
  date.setDate(date.getDate() + offset);
  return [date.getFullYear(), String(date.getMonth() + 1).padStart(2, "0"), String(date.getDate()).padStart(2, "0")].join("-");
}

export function createSampleTasks() {
  return [
    { id: "TASK-001", title: "Finish JavaScript assignment", description: "Complete CRUD, filtering, and localStorage features for the final project.", priority: "High", status: "In Progress", dueDate: dateFromToday(2), createdAt: new Date(Date.now() - 86400000 * 2).toISOString() },
    { id: "TASK-002", title: "Review database lecture", description: "Review SQL joins, keys, and normalization before the quiz.", priority: "Medium", status: "Pending", dueDate: dateFromToday(0), createdAt: new Date(Date.now() - 86400000).toISOString() },
    { id: "TASK-003", title: "Prepare group presentation", description: "Organize slides and practice the project demonstration.", priority: "High", status: "Pending", dueDate: dateFromToday(-2), createdAt: new Date().toISOString() },
    { id: "TASK-004", title: "Read networking chapter", description: "Summarize DHCP, DNS, and basic routing concepts.", priority: "Low", status: "Completed", dueDate: dateFromToday(-1), createdAt: new Date(Date.now() - 86400000 * 4).toISOString() },
    { id: "TASK-005", title: "Practice English writing", description: "Write one short essay about technology and education.", priority: "Medium", status: "Pending", dueDate: dateFromToday(6), createdAt: new Date().toISOString() },
    { id: "TASK-006", title: "Organize project files", description: "Check file names, folders, and project documentation.", priority: "Low", status: "In Progress", dueDate: "", createdAt: new Date().toISOString() }
  ];
}
