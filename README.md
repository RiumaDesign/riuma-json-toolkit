# Riuma JSON Viewer & Toolkit ⚡

> **Paste JSON. Understand it instantly.**  
> A fast, private, and lightweight developer utility and JSON Toolkit. 100% Client-Side. No login required.

![License](https://img.shields.io/badge/license-MIT-blue.svg)
![Build](https://img.shields.io/badge/status-active-success.svg)
![Privacy](https://img.shields.io/badge/privacy-100%25%20client--side-brightgreen.svg)

---

## 🚀 Core Features

- **Split-Screen Workspace**: Instant synchronized raw JSON editor and interactive hierarchical tree view.
- **Accurate Syntax Pinpointing**: Validates JSON in real-time and pinpoints exact `Line` and `Column` coordinates for errors.
- **Interactive Collapsible Tree**:
  - Expand / Collapse all or individual branches
  - Syntax color-coded primitive tokens (strings, numbers, booleans, nulls)
  - Array item & Object key counters
  - Real-time search across keys and values with ancestor auto-unfolding
- **Fast Developer Actions**:
  - One-click **Copy Value**
  - Dot notation **Copy Path** (`user.profile.email` or `users[0].skills[1]`)
  - Standard JSONPath **Copy Path** (`$.user.profile.email`)
  - Subtree JSON copy
- **Formatting & Minification**:
  - Custom indentation selector (2 spaces, 4 spaces, tabs)
  - One-click minifier to compact single line
  - Auto-repair engine to fix unquoted keys, trailing commas, and Python constants (`True`/`False`/`None`)
- **JSON Diff Tool**:
  - Side-by-side JSON comparison
  - Deep recursive structural diff highlighting additions (`+`), removals (`-`), and value changes (`~`)
- **Format Converter**:
  - JSON ➔ CSV (tabular export)
  - JSON ➔ YAML / YAML ➔ JSON
  - JSON ➔ XML
- **JSON Statistics & Health Drawer**:
  - Counts objects, arrays, keys, primitive values, and nesting depth
  - Calculates raw size, minified size, and compression savings percentage
- **100% Client-Side Privacy**: Zero external requests or database tracking. All payloads stay in your local browser memory.
- **Modern Developer UI**: Tailored dark & light modes, glassmorphic accents, keyboard shortcuts, and responsive mobile/desktop layout.

---

## ⌨️ Keyboard Shortcuts

| Shortcut | Action |
| :--- | :--- |
| <kbd>Alt</kbd> + <kbd>F</kbd> | Format JSON |
| <kbd>Ctrl</kbd> + <kbd>F</kbd> | Jump to Tree Search (when outside editor) |
| <kbd>Esc</kbd> | Close open drawers and dropdown menus |

---

## 📂 Project Architecture

```text
riuma_JSON_viewer/
├── index.html        # App semantic markup & tabs
├── manifest.json     # PWA standalone configuration
├── css/
│   └── style.css     # Design system, themes, and animations
├── js/
│   ├── app.js        # Main coordinator, state, shortcuts & events
│   ├── parser.js     # High-precision syntax scanner & error locator
│   ├── tree.js       # Virtual tree generator & search filter
│   ├── diff.js       # Deep JSON difference comparator
│   ├── convert.js    # CSV, YAML, and XML converters
│   └── stats.js      # Structural metric calculator
└── README.md
```

---

## 🎯 GitHub Issue Roadmap (Portfolio Blueprint)

```text
#001 [Setup] Project scaffolding & responsive split-screen UI
#002 [Parser] Real-time JSON validation with line/col pointer
#003 [Formatter] Formatting with custom indentation & minifier
#004 [Repair] Auto-fixing unquoted keys and trailing commas
#005 [Tree] Interactive collapsible tree with token highlighting
#006 [Search] Real-time tree search with ancestor auto-unfolding
#007 [Actions] Copy Value, Copy Path (dot & JSONPath), Subtree JSON
#008 [Diff] Recursive deep comparison tool for JSON payloads
#009 [Converter] Client-side JSON to CSV & YAML transformer
#010 [Stats] Payload health metrics and primitive distribution
```

---

## 🔒 Privacy Guarantee

Riuma JSON Toolkit is designed with **zero remote telemetry**. Parsing is computed strictly within the user's browser memory (V8 / SpiderMonkey engine). No API requests are made.

---

**Developed with ❤️ by Riuma Developer Utilities.**
