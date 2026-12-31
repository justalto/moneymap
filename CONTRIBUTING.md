# Contributing to MoneyMap

Thank you for considering contributing to **MoneyMap**! Every bug report, feature suggestion, documentation improvement, test case, and pull request helps build a better open-source, privacy-first personal finance platform.

## Guiding Principles

Before proposing a change, please keep these principles in mind:

1. **Financial Accuracy First:** Monetary amounts are stored as exact safe integer minor units (e.g., paise for INR, cents for USD). Never introduce floating-point arithmetic into financial totals, balances, or reports.
2. **Privacy by Default:** Features must work locally without mandatory accounts, bank logins, ad trackers, or silent network calls.
3. **Transparency:** Document formulas and label projections as estimates — never imply guaranteed outcomes or investment advice.
4. **Accessibility & Responsiveness:** Maintain semantic HTML, keyboard navigation, accessible contrast, and smooth mobile layouts.

## Development Setup

```bash
git clone https://github.com/justalto/moneymap.git
cd moneymap
npm install
npm run dev
```

## Quality Checks

Run these before submitting a pull request:

```bash
npm run lint
npm run typecheck
npm run test:run
npm run build
```

## Pull Request Workflow

1. Fork the repository and create a branch from `main` (e.g., `feat/recurring-bill-export` or `fix/budget-rollup`).
2. Keep changes focused and include automated tests for any financial calculation or validation changes.
3. Ensure all GitHub Actions CI checks pass.
4. Open a pull request clearly explaining the problem, solution, and verification steps.

## Reporting Bugs

Please open a GitHub Issue with:
- Clear steps to reproduce.
- Expected vs. actual result (especially for balance or calculation discrepancies).
- Browser and OS version.
- **Never attach personal financial statements or real account data.** Use synthetic example numbers instead.
