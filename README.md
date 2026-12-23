# Planora — Student Task Planner

A responsive student task planner built strictly with **HTML5, CSS3, and Vanilla JavaScript (ES6+ modules)**. It uses no frameworks, no third-party JavaScript libraries, and no backend—task records and profile settings are persisted locally in the browser using `localStorage` and can be backed up as JSON.

## Features

- **Dashboard Analytics:**
  - Four clickable KPI cards (**All tasks**, **Due today**, **Overdue**, **High priority**) that jump directly to pre-filtered views in **My Tasks**.
  - Pure-SVG interactive **Work Status Breakdown** donut/pie chart (**Pending**, **In Progress**, **Completed**) with color coding, on-slice percentage data labels, live center hover readout, and a clickable legend.
  - **Overall Progress** completion bar paired with clickable **Open Tasks by Priority** (`High`, `Medium`, `Low`) bars.
  - **Upcoming Deadlines** preview table ordered by due date.
- **My Tasks (Schedule Filter + 3 Status Modules + Unified Table):**
  - Top **Schedule date filter bar** (`All days`, `Today`, `Next 7 days`, `Overdue`, plus a custom date picker) that dynamically recalculates all three status modules and filters the task table.
  - Three interactive status summary modules (**Pending**, **In Progress**, **Completed**) displaying total count, percentage share, proportional progress bar, and contextual summary chips (overdue, high priority, due today, or done/remaining).
  - Unified filterable table with integrated search (title, description, and task ID), priority filter, sorting, inline status switcher, Edit/Delete actions, and a `View all` toggle.
- **Interactive Calendar:**
  - Monthly grid with a **Today** quick-jump button, priority-colored task dots, and a quick-add **`+`** button on hovered or selected day cells (plus double-click).
  - **Selected Day** panel with **`+ Add task`** (auto-prefilling the chosen due date), empty-day quick-add button, editable task cards, and a shortcut to open that date in **My Tasks**.
- **Editable Workspace Profile:**
  - Clickable sidebar profile card to customize name, role subtitle, avatar color, or upload a photo automatically cropped to `160×160` via HTML5 Canvas.
- **Safe Storage & JSON Backup:**
  - Validated task creation/editing, confirmation before deletion, safe `localStorage` error handling, and JSON export/import.

## Run the project

1. Open `C:\Users\MSI\.gemini\antigravity\scratch\planora` in VS Code.
2. Start a local web server (recommended: VS Code **Live Server**, configured on port `5502` in `.vscode/settings.json`). ES modules require HTTP rather than `file://`.
3. Open `http://127.0.0.1:5502` in your browser.

No `npm install` or build step is required.

## Project structure

```text
planora/
├── index.html
├── README.md
├── .vscode/
│   └── settings.json
├── css/
│   └── style.css
├── js/
│   ├── app.js
│   ├── calendar.js
│   ├── dashboard.js
│   ├── data.js
│   ├── profile.js
│   ├── storage.js
│   ├── tasks.js
│   └── validation.js
├── data/
│   └── sample-tasks.json
└── docs/
    └── Planora-Project-Documentation.docx
```

## Data storage

- Tasks `localStorage` key: `planora_tasks_v1`
- Profile `localStorage` key: `planora_profile_v1`
- Export: **My Tasks → Export JSON**
- Import: **My Tasks → Import JSON** (validates schema, unique IDs, priorities, statuses, and dates before replacing)

## Documentation

- [Planora Project Documentation (DOCX)](docs/Planora-Project-Documentation.docx)

## External resources

The page optionally loads `Bricolage Grotesque`, `Figtree`, and `Noto Sans Khmer` from Google Fonts with standard `sans-serif` fallbacks. No JavaScript framework or third-party JavaScript library is used.
