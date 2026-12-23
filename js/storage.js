import { STORAGE_KEY, createSampleTasks } from "./data.js";
import { validateImportedTasks } from "./validation.js";

// Read saved JSON safely. Missing or damaged data never crashes the app.
export function loadTasks() {
  try {
    const savedText = localStorage.getItem(STORAGE_KEY);
    if (savedText === null) {
      const samples = createSampleTasks();
      saveTasks(samples);
      return samples;
    }
    const tasks = JSON.parse(savedText);
    if (!Array.isArray(tasks)) throw new Error("Saved task data must be an array.");
    const validationError = validateImportedTasks(tasks);
    if (validationError) throw new Error(validationError);
    return tasks;
  } catch (error) {
    console.error("Could not read saved tasks:", error);
    const samples = createSampleTasks();
    saveTasks(samples);
    return samples;
  }
}

export function saveTasks(tasks) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(tasks));
    window.dispatchEvent(new CustomEvent("tasks:updated"));
    return true;
  } catch (error) {
    console.error("Could not save tasks:", error);
    alert("Your tasks could not be saved. Browser storage may be full or unavailable.");
    return false;
  }
}

export function exportTasks(tasks) {
  const jsonText = JSON.stringify(tasks, null, 2);
  const file = new Blob([jsonText], { type: "application/json" });
  const url = URL.createObjectURL(file);
  const link = document.createElement("a");
  link.href = url;
  link.download = `planora-backup-${new Date().toISOString().slice(0, 10)}.json`;
  link.click();
  URL.revokeObjectURL(url);
}

export function parseImportedTasks(fileText) {
  try {
    const data = JSON.parse(fileText);
    if (!Array.isArray(data)) throw new Error("The JSON file must contain an array of tasks.");
    return { tasks: data, error: "" };
  } catch (error) {
    return { tasks: [], error: error.message || "Invalid JSON file." };
  }
}
