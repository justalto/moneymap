# Privacy Policy

**Last updated:** December 31, 2026

MoneyMap is an open-source, **privacy-first, local-first** personal finance application.

## What Data MoneyMap Collects

**None.** MoneyMap does not run analytics trackers, advertising scripts, crash telemetry, or hidden cloud sync.

## Where Your Data Lives

All accounts, transactions, budgets, savings goals, subscriptions, reminders, settings, and optional receipt attachments are stored **solely in your own web browser's IndexedDB** (`moneymap-local-db`) on your device.

- Theme preference is mirrored in `localStorage` (`moneymap-theme`) solely to prevent flashing the wrong color scheme on load.
- Web fonts (`Inter`, `Plus Jakarta Sans`, `JetBrains Mono`) are loaded from Google Fonts CDN when online; the app remains fully functional offline with system fallback fonts.

## Important Considerations About Browser Storage

- Data stored in IndexedDB is tied to the specific device, browser, and origin you use.
- Clearing site data or using incognito/private windows can erase your local records.
- We strongly recommend downloading regular **Full JSON Backups** from **Import & Export**.
- Anyone with unlocked physical access to your device and browser profile can read local browser storage — MoneyMap is not a replacement for OS disk encryption or device lock screens.

## Bank Integrations & External AI

- MoneyMap **does not** connect to banks, scrape internet banking sites, or collect bank passwords.
- Smart Financial Insights run **100% locally** using deterministic TypeScript rules. No financial data is sent to any AI provider.

## Data Control

At any time you can:
- **Export** all records as JSON, CSV, or PDF.
- **Delete** individual records or permanently **Clear all local data** from **Settings & Privacy**.
