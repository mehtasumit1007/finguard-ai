# Application discovery report

- **Application:** Cypress Real World App, commit `ac056987cc64c848d4c3791475bb4fb9863db4f6`
- **Checked:** 25 December 2026, Windows 11, Node 24.21.0, Chromium
- **Repeat it:** `npm run probe` in `automation/`, with the app running

This is a teaching app, not a production system. "Expected" below is our proposed rule;
the maintainers do not document one.

## Money rules confirmed

| Rule | Observed (cents) |
|---|---|
| $35 payment from $100.00 | Payer 6500, payee 3500 |
| $50 payment from exactly $50.00 | Payer 0, plus a withdrawal record of 0 |
| $50 payment from $20.00 | Payer 0, payee 5000, withdrawal 3000 |
| $40 request | No change while pending; requester +4000, payer -4000 once accepted |
| 50 simultaneous $1 payments | Payer 95000 from 100000, payee 5000: none lost |

The last row supports running tests in parallel when each test has its own customers.

## Defects confirmed

| ID | Expected | Observed | Severity |
|---|---|---|---|
| SD-01 | Declining moves no money | Requester +4000, payer -4000, and requester told "received" | Critical |
| SD-02 | A request settles once | Accepting twice pays twice (18000 / 2000) | Critical |
| SD-03 | Only the payer can accept | An unrelated user accepted it; money moved | Critical |
| SD-04 | Negative amounts rejected | Paying -$50 took $50 from the payee | Critical |
| SD-06 | Users edit only themselves | Another user's balance changed from 10000 to 1 | Critical |
| SD-05 | $12.50 stored as 1250 | Stored as 1200 | High |
| SD-07 | Failed payment shows an error | "Transaction Submitted!" shown; nothing stored | High |
| SD-08 | Usernames are unique | A second user with the same name was created | High |
| SD-10 | Private payments stay private | Visible in a contact's feed | High |
| SD-11 | No password data in replies | `GET /users` returns other users' bcrypt hashes | High |
| SD-12 | Only owners manage a bank account | Another user read and deleted it | High |
| SD-09 | Paging shows every item | 5 public items appear on neither page 1 nor 2 | Medium |

SD-07 was checked in the browser. The others were checked through the API.

## Still open

- Reusing a session in the UI: login sets both `localStorage.authState` and the `connect.sid` cookie.
  Restoring both has not been tried.
- Firefox, WebKit and mobile behaviour.
