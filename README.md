<p align="center">
  <img src="./docs/assets/banner.jpg" alt="MoneyMap — Know Your Money. Control Your Future." width="100%" />
</p>

<h1 align="center">MoneyMap</h1>

<p align="center">
  <strong>Know Your Money. Control Your Future.</strong><br />
  An open-source, privacy-first personal finance platform for tracking expenses, managing budgets, analysing cash flow and planning financial goals.
</p>

<p align="center">
  <a href="https://github.com/justalto/moneymap/actions/workflows/ci.yml"><img src="https://github.com/justalto/moneymap/actions/workflows/ci.yml/badge.svg" alt="CI" /></a>
  <a href="./LICENSE"><img src="https://img.shields.io/badge/license-MIT-10b981" alt="MIT License" /></a>
  <img src="https://img.shields.io/badge/storage-IndexedDB%20Local--First-3b82f6" alt="Local-First IndexedDB" />
  <img src="https://img.shields.io/badge/arithmetic-Exact%20Minor--Unit%20BigInt-8b5cf6" alt="Exact Minor-Unit Arithmetic" />
  <img src="https://img.shields.io/badge/currency-INR%20%2B%209%20Global-10b981" alt="Multi-currency" />
</p>

---

## Why MoneyMap Exists

Most personal finance apps require creating an account, handing over sensitive bank credentials, or tolerating ad trackers and subscription paywalls. **MoneyMap** is built around five core principles:

1. **Simplicity:** Clear visual hierarchy that helps you understand your finances quickly.
2. **Accuracy:** Exact minor-unit integer arithmetic (`BigInt` accumulation) — never floating-point math.
3. **Privacy:** 100% local-first IndexedDB storage. No mandatory accounts, no bank scraping, no telemetry, no silent uploads.
4. **Transparency:** Every metric displays its underlying calculation formula, and projections are clearly labelled as estimates.
5. **Usability:** Fast, accessible, keyboard-friendly, with dark mode default, full light mode, and mobile bottom navigation.

> **Disclaimer:** MoneyMap is a personal record-keeping and planning tool. It does not connect to banks, execute payments, cancel subscriptions automatically, or provide investment advice.

---

## Screenshots

| Dark Mode Dashboard | Light Mode Dashboard |
| :---: | :---: |
| ![MoneyMap Dark Dashboard](./docs/assets/screenshot-dashboard-dark.png) | ![MoneyMap Light Dashboard](./docs/assets/screenshot-dashboard-light.png) |

| Transactions Ledger | Mobile Experience |
| :---: | :---: |
| ![MoneyMap Transactions](./docs/assets/screenshot-transactions.png) | ![MoneyMap Mobile View](./docs/assets/screenshot-mobile.png) |

---

## Core Features (14 Navigation Views)

- **Overview Dashboard:** 8 dynamically calculated KPIs (Total Income, Total Expenses, Net Cash Flow, Available Balance, Savings Goals, Savings Rate, Budget Utilization, Upcoming Recurring), 6 interactive charts, date presets (`This week`, `This month`, `Last month`, `Last 3 months`, `Last 6 months`, `This year`, `Custom`), and dismissible explainable insights.
- **Transactions:** Full CRUD (`Add`, `Edit`, `Duplicate`, `Delete`) for `Income`, `Expense`, `Transfer`, `Refund`, and `Adjustment` entries, search, multi-filter, sortable responsive table, tags, notes, and local receipt attachments (PNG, JPEG, WebP, PDF up to 2 MB).
- **Income Management:** Monthly income reports separating **received income** from **expected future income**, recurring income markers, and source breakdown.
- **Expense Analysis:** Category spending breakdown, monthly comparisons, largest expenses, top merchants, and category spending limits.
- **Budgets:** Weekly, monthly, annual, category (with subcategory rollups), and custom-range budgets with configurable alert thresholds (`50%`, `75%`, `90%`, `100%`, or custom) respecting user consent.
- **Categories & Subcategories:** Default + custom categories with icons, colors, fixed-expense flags, and optional monthly limits.
- **Accounts & Wallets:** Cash, Savings, Current, Credit Card, Digital Wallet, and Other accounts with multi-currency isolation and internal transfers (strictly excluded from income/expense totals).
- **Savings Goals:** Target amount, target date, percentage complete, time remaining, manual contributions, and contribution history.
- **Subscriptions:** Active and cancelled tracking, monthly & annual equivalent cost, upcoming 30-day schedule, and renewal reminders.
- **Financial Calendar:** Interactive monthly and weekly views combining expected income, bills, subscription renewals, budget reviews, and goal milestones.
- **Reports & Analytics:** Period-over-period growth, fixed vs. variable and recurring vs. one-time splits, monthly spending volatility (σ), explicit inclusion of zero-spend periods, formula explanations, and client-side PDF export.
- **Financial Forecast:** 1, 3, 6, and 12-month scenario planning with adjustable income/expense assumptions, explicitly labelled as **estimates, not guarantees**.
- **Import & Export:** CSV wizard (upload → column mapping → validation → duplicate detection → confirm), OFX/QFX statement parsing, spreadsheet-safe CSV export (CWE-1236 mitigation), client-side PDF reports, and schema-validated full JSON backup/restore.
- **Settings & Privacy:** Dark (default), Light, and System themes, INR first-class currency plus 9 international currencies (`USD`, `EUR`, `GBP`, `JPY`, `AUD`, `CAD`, `SGD`, `AED`, `CHF`), alert consent toggles, and one-click demo data / full local wipe controls.
- **Global Search (`Ctrl / Cmd + K`):** Instant jump across all 14 views and local financial records.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4
- **Icons & Charts:** Lucide React, Recharts
- **Storage & Validation:** IndexedDB (`idb`), Zod
- **Import / Export:** PapaParse (CSV), custom OFX/QFX parser, jsPDF + AutoTable (PDF)
- **Testing & CI:** Vitest, Testing Library, `fake-indexeddb`, ESLint, GitHub Actions

---

## Quick Start

```bash
# 1. Clone the repository
git clone https://github.com/justalto/moneymap.git
cd moneymap

# 2. Install dependencies
npm install

# 3. Start local development server
npm run dev
```

Open the local URL printed by Vite. On first visit, MoneyMap loads a clearly labelled **demo dataset** stored locally in your browser so you can explore real calculated charts immediately — click **Clear & start fresh** in the top banner or Settings at any time.

### Scripts

| Command | Description |
| :--- | :--- |
| `npm run dev` | Start Vite dev server |
| `npm run build` | Type-check and build production bundle into `dist/` |
| `npm run preview` | Preview the production build locally |
| `npm run lint` | Run ESLint checks |
| `npm run typecheck` | Run TypeScript strict type checking |
| `npm run test:run` | Run automated Vitest suite |

---

## Privacy & Architecture

- [Privacy Policy](./docs/PRIVACY.md) — How local IndexedDB storage works and important browser storage considerations.
- [Architecture Guide](./docs/ARCHITECTURE.md) — Modular layer structure, `BigInt` minor-unit math, currency isolation, and future extensibility.
- [Security Policy](./SECURITY.md) — Threat model, file upload limits, CSV formula sanitization, and responsible disclosure.

---

## Roadmap

- [ ] End-to-end Playwright test suite covering full user journeys
- [ ] Optional encrypted peer-to-peer / self-hosted cloud sync adapter
- [ ] Regulated open-finance / Account Aggregator (India) read-only import plugin (opt-in)
- [ ] Desktop build packaging (Tauri + SQLite) reusing `src/core`

---

## Contributing

Contributions are welcome! Please read [CONTRIBUTING.md](./CONTRIBUTING.md) and our [Code of Conduct](./CODE_OF_CONDUCT.md) before opening a pull request.

## License

Released under the [MIT License](./LICENSE) © 2026 [justalto](https://github.com/justalto).
