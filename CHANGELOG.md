# Changelog

All notable changes to **MoneyMap** are documented in this file.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and this project adheres to [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

## [1.0.0] — 2026-12-31

### Added
- **Local-first IndexedDB vault** with zero mandatory account registration, bank connections, or telemetry.
- **Exact minor-unit financial engine** (`BigInt`-backed accumulation) supporting INR (with lakh/crore formatting) plus USD, EUR, GBP, JPY, AUD, CAD, SGD, AED, and CHF.
- **14 full navigation views:**
  - Overview Dashboard with 8 calculated KPIs, 6 interactive Recharts visualizations, date presets, and smart insights.
  - Transactions ledger with add/edit/duplicate/delete, search, filters, sorting, tags, and local receipt previews.
  - Income tracking separating received vs. expected future income.
  - Expense analysis with category breakdowns, monthly comparisons, top merchants, and largest purchases.
  - Flexible Budgets (weekly, monthly, annual, category, custom) with configurable thresholds and consent-gated alerts.
  - Categories & Subcategories manager with icons, colors, fixed tags, and optional monthly limits.
  - Accounts & Wallets (cash, savings, current, credit card, digital wallet, other) with isolated multi-currency balances and internal transfers.
  - Savings Goals with manual contributions, target dates, and progress history.
  - Subscriptions manager with monthly/annual equivalent costs and renewal reminders.
  - Interactive Financial Calendar (month/week views) combining reminders, renewals, expected income, and goal milestones.
  - Reports & Analytics with period growth, volatility, fixed vs. variable composition, formula disclosures, and client-side PDF export.
  - Scenario-based Financial Forecast (1/3/6/12 months) explicitly labelled as estimates.
  - Import & Export wizard supporting CSV column mapping, OFX/QFX parsing, duplicate detection, JSON backup/restore, and CSV formula sanitization (CWE-1236).
  - Settings & Privacy center with Dark (default), Light, and System themes, base currency selector, and demo data controls.
- **Global Search (`Ctrl/Cmd + K`)** across pages, transactions, accounts, budgets, goals, and subscriptions.
- **GitHub Actions CI & Pages deployment workflows**, Vitest automated test suite, and complete open-source documentation.
