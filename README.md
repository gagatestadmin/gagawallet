# GaGa Wallet — Smart Finance Hub

A complete, real-time personal finance management web application built with pure vanilla HTML, CSS, and JavaScript. No frameworks, no build step, no server required — just open `index.html` and start managing your finances.

## Features

GaGa Wallet includes 14 fully-functional feature modules:

### Navigation
- **Dashboard** — Financial command center with 8 KPI cards, 6-month income vs expense bar chart, spending category doughnut chart, financial health score ring (0-100), and quick action shortcuts
- **Transactions** — Full CRUD for income/expense entries with 11 expense categories and 7 income categories, currency support, recurring transactions, filtering by type/category/month, and CSV export
- **Budget Tracker** — Set monthly spending limits per category with progress bars, overall budget tracking, and visual indicators
- **Loans & Borrow** — Track money you lend and borrow with due dates, interest, repayments, and settlement
- **Markets** — Investment portfolio tracker for stocks, crypto, forex, and commodities with gain/loss calculations
- **Savings Goals** — Create savings targets with progress tracking, deadline dates, custom icons, and add-funds functionality
- **Mobile Banking** — Track bKash, Nagad, and Rocket mobile wallet balances with add/send/cash-out actions
- **Bill Reminders** — Track utility, rent, subscription, and other bills with due date alerts, paid status, and recurring bill auto-generation

### People Ledger
- **People** — Browse 100 persons from the original Excel workbook with search and filtering
- **Person Detail** — View individual person info, transaction history, KPIs, and add/edit/delete person-specific transactions
- **Summary All** — Sortable aggregate table showing lent, borrowed, paid, returned, and net balance for all 99 people, with CSV export

### More
- **AI Advisor** — Rule-based financial intelligence chatbot that analyzes your data and provides personalized insights on health, savings, spending, budget, loans, goals, and bills
- **Settings** — Profile management, currency selection (10 currencies), monthly budget, JSON backup/restore, CSV export, and data reset options
- **Instructions** — Complete user guide with getting started steps, feature descriptions, and tips

## Technical Details

- **Architecture**: Single-page application (SPA) with hash-based routing
- **Storage**: All data persists in browser localStorage — nothing is sent to any server
- **Charts**: Canvas-rendered bar charts, doughnut charts, and health score rings (no external libraries)
- **Responsive**: Desktop sidebar navigation + mobile bottom navigation bar
- **Themes**: Dark (default) and light theme with persistence
- **Data**: Pre-loaded with 100 persons and 298 transactions from the original Excel workbook

## File Structure

```
gagawallet/
├── index.html          # SPA shell with sidebar, topbar, mobile nav
├── css/
│   └── style.css       # Complete dark/light fintech theme (1750 lines)
├── js/
│   ├── app.js          # All application logic (2878 lines)
│   └── data.js         # Excel-extracted data (100 persons, 298 transactions)
└── README.md
```

## Getting Started

1. Clone the repository
2. Open `index.html` in any modern web browser
3. Start managing your finances!

No installation, no dependencies, no build process required.

## Data Source

The People Ledger data was extracted from a Microsoft Excel workbook containing 100 persons, each with 3 transactions (Borrow ৳5,000 Pending, Lend ৳3,000 Completed, Payment ৳2,000 Completed). All other modules start empty and are populated as you use the app.

## Browser Support

Works in all modern browsers: Chrome, Firefox, Safari, Edge (requires localStorage and Canvas support).

## License

This project is part of the GaGa Wallet personal finance tracker.
