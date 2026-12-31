# Security Policy

## Supported Versions

| Version | Supported |
| ------- | --------- |
| `1.x`   | Yes       |

## Security & Privacy Model

MoneyMap is designed as a **local-first, client-side application**:

- All personal financial records and optional receipt attachments live in your browser's local IndexedDB storage.
- There is no mandatory server backend, no cloud sync enabled by default, and no collection of internet banking credentials.
- CSV exports sanitize spreadsheet formula prefixes (`=`, `+`, `-`, `@`, `\t`, `\r`) to mitigate formula injection (CWE-1236).
- Receipt attachments are restricted to `image/png`, `image/jpeg`, `image/webp`, and `application/pdf` with a 2 MB size cap.
- Backup JSON restores are strictly validated against Zod schemas before replacing local storage.
- All monetary calculations use exact safe integer minor units with `BigInt` accumulation.

## Reporting a Vulnerability

If you discover a security vulnerability in MoneyMap:

1. **Do not open a public issue** for sensitive vulnerabilities.
2. Report it privately using GitHub Security Advisories at `https://github.com/justalto/moneymap/security/advisories/new`.
3. Include a clear description, reproduction steps, and potential impact.

We aim to acknowledge reports within 48 hours and coordinate a fix before public disclosure.
