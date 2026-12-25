# Library Management System (Library Desk)

A lightweight, offline-capable **Library Management System** built with vanilla HTML, CSS, and JavaScript. All records are stored locally in the browser using `localStorage` with no backend required.

## Features

- **Screen Lock (Demo Auth):** Basic client-side unlock screen (`sessionStorage`) with default credentials (`admin` / `admin123`).
- **Dashboard:**
  - Animated stat cards (Total copies, Available copies, Issued copies, Members, Overdue count).
  - Overdue loans table with fine calculation.
  - Category-wise book copy bar chart.
- **Books Management:**
  - Add, edit, and delete books with ISBN validation and active-loan protection.
  - Optional cover image upload (automatically resized via `<canvas>` to fit `localStorage`) with colored letter-badge fallbacks and cover removal.
- **Members Management:**
  - Add, edit, and delete members with phone, email, and join-date validation.
  - Quick view of a member's loan history.
- **Issue, Return & Renewals:**
  - Issue available copies (14-day default loan period, prevents duplicate active issues of the same book to one member).
  - Return books with automatic overdue fine calculation (**5 BDT/day**).
  - Renew active loans (up to **2 times**, blocked if overdue).
- **Search, Filter, Sort & Export:**
  - Live search, category/status filters, sortable table columns, and CSV export (with spreadsheet formula-injection protection).
- **Backup, Restore & Themes:**
  - Export/import full JSON backups with schema validation (and automatic `*_damaged` recovery copy if stored data is corrupted).
  - Light/dark theme toggle and one-click sample data loader.
  - Cross-tab `storage` sync so edits in another tab reload cleanly.

## Project Structure

```text
.
├── index.html   # App layout, navigation, shared <dialog> modal, and login screen
├── script.js    # State, validation, fines, localStorage/backup logic, and rendering
└── style.css    # Dark/light themes, animations, responsive grid, and cover styles
