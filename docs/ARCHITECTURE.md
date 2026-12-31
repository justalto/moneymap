# MoneyMap Architecture

MoneyMap is built as a modular, local-first React + TypeScript application designed for exact financial arithmetic, clear separation of concerns, and zero mandatory backend dependencies.

## High-Level Layers

```text
┌──────────────────────────────────────────────────────────┐
│                     UI Pages (14 Views)                  │
│  Dashboard · Transactions · Income · Expenses · Budgets  │
│  Categories · Accounts · Savings · Subscriptions · ...   │
└────────────────────────────┬─────────────────────────────┘
                             │
┌────────────────────────────▼─────────────────────────────┐
│               Reusable Accessible Components             │
│   Layout · Dialog (native) · CommandSearch · TxModal     │
└────────────────────────────┬─────────────────────────────┘
                             │
┌────────────────────────────▼─────────────────────────────┐
│             State Store (src/storage/store.tsx)          │
│     React Context synced atomically with IndexedDB       │
└──────────────┬──────────────────────────┬────────────────┘
               │                          │
┌──────────────▼───────────┐   ┌──────────▼────────────────┐
│   Pure Financial Core    │   │   Local Persistence       │
│  (src/core/*.ts)         │   │  (src/storage/db.ts)      │
│  - money.ts (BigInt)     │   │  - IndexedDB via `idb`    │
│  - calculations.ts       │   │  - Versioned schema v1    │
│  - dates.ts              │   │  - Atomic backup restore  │
│  - insights.ts           │   │                           │
│  - forecast.ts           │   └───────────────────────────┘
│  - importExport.ts       │
│  - validation.ts (Zod)   │
└──────────────────────────┘
```

## Key Design Decisions

### 1. Exact Minor-Unit Monetary Arithmetic (`src/core/money.ts`)
- Monetary amounts are stored as safe integers in the currency's minor unit (`₹100.50` → `10050`, `$10.25` → `1025`, `¥1500` → `1500`).
- Summation and ratio calculations use `BigInt` internally so expressions like `0.1 + 0.2` never drift.
- Conversions to JS floating-point `number` occur *only* at the charting/display boundary (`minorToDisplayNumber`).

### 2. Strict Currency Isolation
- Accounts and transactions carry an explicit `CurrencyCode`.
- Calculations never silently sum `INR` and `USD` together. Non-base currency records are surfaced explicitly with a transparent notice.

### 3. Transfer & Refund Integrity
- Account balances compute from `openingBalanceMinor + receivedIncome + refunds - expenses - transfersOut + transfersIn + adjustments`.
- Period cash flow and savings rate strictly **exclude** internal transfers and expected (unreceived) income.
- Refunds reduce net expenses for accurate spending and budget tracking.

### 4. Future Extensibility (Optional Cloud & Open Finance)
The domain schema (`src/core/types.ts`) and pure calculation layer (`src/core/calculations.ts`) have zero browser or DOM coupling, allowing future:
- Optional end-to-end encrypted cloud sync via a separate TypeScript/PostgreSQL API.
- Regulated open-finance / Account Aggregator (India) connectors as opt-in import providers — never credential scraping.
- Desktop packaging (Tauri/Electron + SQLite) reusing the entire core engine.
