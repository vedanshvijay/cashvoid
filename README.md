# CashVoid — Expense Tracker

Personal finance app (single-user). Open `index.html` in a browser — no build step required.

## Folder structure

```
expensetracker/
├── index.html              # Page layout + UI (HTML only)
├── index.monolith.html     # Backup of original single-file version
├── css/
│   └── main.css            # All styles
└── js/                     # Loaded in order (see index.html)
    ├── 01-config.js        # Categories, storage key
    ├── 04-nav.js           # Sidebar navigation, view switching
    ├── 16-utils.js         # Helpers: fmt, dates, toast, renderAll
    ├── 02-state.js         # App state, save/load, banks, savings goal
    ├── 03-charts.js        # Chart.js setup
    ├── 05-dashboard.js     # Dashboard view
    ├── 06-transactions.js  # Transactions list
    ├── 07-modal.js         # Quick-add expense modal
    ├── 08-budget.js        # Budget + balance
    ├── 09-income.js        # Income sources
    ├── 10-goals.js         # Savings goals
    ├── 11-emi.js           # EMI tracker
    ├── 12-lent.js          # Lent money
    ├── 13-settings.js      # Settings UI
    ├── 14-theme.js         # Dark / light mode
    ├── 15-export.js        # CSV / JSON import-export
    ├── 17-chat-store.js    # Chat history (XML in localStorage)
    ├── 18-ai.js            # CashVoid AI coach (OpenAI + Grok)
    └── 19-boot.js          # Startup on page load
```

## Script load order

Files must load in the order listed in `index.html`. Navigation globals (`curView`, `curMonth`) load before utils; utils load before state; all views load before `renderAll()` in utils.

## Data storage

| Key | Purpose |
|-----|---------|
| `paisa_v2` | Main app data (expenses, banks, settings) — **JSON in localStorage** |
| `cashvoid_chat.xml` | AI chat messages — **XML in localStorage** |

Data is **not** saved to files on disk automatically. It lives in your browser’s localStorage until you export JSON/CSV from Settings.

**Check saved data:** Browser DevTools → Application → Local Storage → your site → `paisa_v2`

**Open the app the same way each time** (same folder, same `index.html`). Use VS Code **Live Server** or similar (`http://localhost`) if `file://` acts oddly.

## Development

- Edit the relevant `js/XX-*.js` file for logic changes.
- Edit `css/main.css` for styling.
- Edit `index.html` only for structure / new UI elements.
- Test by opening `index.html` locally (Live Server or double-click).

## PHP developer note

Each `.js` file is like a separate PHP include: same global scope, no `import`/`export`. Functions like `renderDashboard()` and objects like `PaisaAI` are global, same as before the split.
