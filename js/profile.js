// Editable profile: click the profile card in the sidebar to change name, role, colour and photo.
// Saved in localStorage so it is still there after a refresh.
const PROFILE_KEY = "planora_profile_v1";
const COLORS = ["#0d9488", "#3b5bdb", "#7c3aed", "#db2777", "#ea580c", "#475569"];
const DEFAULT_PROFILE = { name: "Planora Workspace", role: "Personal planner", color: COLORS[0], photo: "" };

let profile = loadProfile();
let draft = { ...profile };

const byId = id => document.getElementById(id);

function loadProfile() {
  try {
    const saved = JSON.parse(localStorage.getItem(PROFILE_KEY));
    if (saved && typeof saved === "object") {
      return {
        name: typeof saved.name === "string" && saved.name.trim() ? saved.name.slice(0, 30) : DEFAULT_PROFILE.name,
        role: typeof saved.role === "string" ? saved.role.slice(0, 40) : DEFAULT_PROFILE.role,
        color: COLORS.includes(saved.color) ? saved.color : DEFAULT_PROFILE.color,
        photo: typeof saved.photo === "string" && saved.photo.startsWith("data:image/") ? saved.photo : "",
      };
    }
  } catch (error) { /* damaged or blocked storage: use defaults */ }
  return { ...DEFAULT_PROFILE };
}

function saveProfile() {
  try { localStorage.setItem(PROFILE_KEY, JSON.stringify(profile)); return true; }
  catch (error) { return false; }
}

function initial(name) { return (name.trim().charAt(0) || "P").toUpperCase(); }

// Draws an avatar element: photo if there is one, otherwise the first letter on the chosen colour.
function paintAvatar(element, data) {
  element.textContent = "";
  element.style.background = data.color;
  if (data.photo) {
    const image = document.createElement("img");
    image.src = data.photo; image.alt = "";
    element.append(image);
  } else {
    element.textContent = initial(data.name);
  }
}

function renderProfile() {
  paintAvatar(byId("profile-avatar"), profile);
  byId("profile-name").textContent = profile.name;
  byId("profile-role").textContent = profile.role || "Add your role";
}

function renderPreview() {
  paintAvatar(byId("profile-preview"), draft);
  byId("profile-remove-photo").hidden = !draft.photo;
  document.querySelectorAll(".color-swatch").forEach(button => {
    const selected = button.dataset.color === draft.color;
    button.classList.toggle("selected", selected);
    button.setAttribute("aria-checked", String(selected));
  });
}

function toast(message) {
  const element = byId("toast");
  element.textContent = message;
  element.classList.add("show");
  clearTimeout(toast.timer);
  toast.timer = setTimeout(() => element.classList.remove("show"), 2400);
}

function openProfile() {
  draft = { ...profile };
  byId("profile-name-input").value = profile.name;
  byId("profile-role-input").value = profile.role;
  byId("profile-name-error").textContent = "";
  renderPreview();
  byId("profile-modal").classList.add("visible");
  byId("profile-modal").setAttribute("aria-hidden", "false");
  document.getElementById("sidebar").classList.remove("mobile-open");
  byId("profile-name-input").focus();
  byId("profile-name-input").select();
}
function closeProfile() {
  byId("profile-modal").classList.remove("visible");
  byId("profile-modal").setAttribute("aria-hidden", "true");
  byId("profile-button").focus();
}

// Shrinks the chosen picture to 160x160 so it stays small in localStorage.
function readPhoto(file) {
  return new Promise((resolve, reject) => {
    if (!file.type.startsWith("image/")) return reject(new Error("Please choose an image file."));
    const url = URL.createObjectURL(file);
    const image = new Image();
    image.onload = () => {
      const size = 160, canvas = document.createElement("canvas");
      canvas.width = canvas.height = size;
      const side = Math.min(image.width, image.height);
      canvas.getContext("2d").drawImage(image, (image.width - side) / 2, (image.height - side) / 2, side, side, 0, 0, size, size);
      URL.revokeObjectURL(url);
      resolve(canvas.toDataURL("image/jpeg", 0.85));
    };
    image.onerror = () => { URL.revokeObjectURL(url); reject(new Error("That image could not be read.")); };
    image.src = url;
  });
}

export function initializeProfile() {
  renderProfile();
  byId("profile-button").addEventListener("click", openProfile);
  byId("close-profile").addEventListener("click", closeProfile);
  byId("cancel-profile").addEventListener("click", closeProfile);
  byId("profile-modal").addEventListener("click", event => { if (event.target === byId("profile-modal")) closeProfile(); });
  document.addEventListener("keydown", event => {
    if (event.key === "Escape" && byId("profile-modal").classList.contains("visible")) closeProfile();
  });

  // Live preview while typing or choosing a colour.
  byId("profile-name-input").addEventListener("input", event => { draft.name = event.target.value; byId("profile-name-error").textContent = ""; renderPreview(); });
  byId("profile-role-input").addEventListener("input", event => { draft.role = event.target.value; });
  byId("profile-colors").addEventListener("click", event => {
    const swatch = event.target.closest(".color-swatch");
    if (swatch) { draft.color = swatch.dataset.color; renderPreview(); }
  });
  byId("profile-photo-input").addEventListener("change", async event => {
    const file = event.target.files[0];
    if (!file) return;
    try { draft.photo = await readPhoto(file); renderPreview(); }
    catch (error) { byId("profile-name-error").textContent = error.message; }
    finally { event.target.value = ""; }
  });
  byId("profile-remove-photo").addEventListener("click", () => { draft.photo = ""; renderPreview(); });

  byId("profile-form").addEventListener("submit", event => {
    event.preventDefault();
    const name = draft.name.trim();
    if (!name) { byId("profile-name-error").textContent = "Please enter a name."; byId("profile-name-input").focus(); return; }
    profile = { name: name.slice(0, 30), role: draft.role.trim().slice(0, 40), color: draft.color, photo: draft.photo };
    renderProfile();
    closeProfile();
    toast(saveProfile() ? "Profile updated." : "Profile changed, but it could not be saved in this browser.");
  });
  byId("reset-profile").addEventListener("click", () => {
    draft = { ...DEFAULT_PROFILE };
    byId("profile-name-input").value = draft.name;
    byId("profile-role-input").value = draft.role;
    byId("profile-name-error").textContent = "";
    renderPreview();
  });
}
