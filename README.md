# FinGuard AI

An independent quality engineering platform for a payments application: UI, API and
stored-data checks that prove money moves correctly, with AI-assisted failure analysis planned.

**Status:** early foundation. One smoke test and a discovery probe exist. No AI features yet.

The application under test is the [Cypress Real World App](https://github.com/cypress-io/cypress-realworld-app)
(MIT licence, by Cypress.io and contributors). It is not part of this repository and its source is never
modified. Running it changes its data file, `data/database.json`, which `yarn start` resets.

## Set up (Windows, Node 22 or 24)

```powershell
cd C:\dev
git clone https://github.com/cypress-io/cypress-realworld-app
cd cypress-realworld-app
git checkout ac056987cc64c848d4c3791475bb4fb9863db4f6
npm install -g yarn@1.22.22
$env:CYPRESS_INSTALL_BINARY = "0"
yarn install --frozen-lockfile

cd C:\dev\finguard-ai\automation
npm ci
npx playwright install chromium
```

## Run

Start the app in one terminal. This also resets its data.

```powershell
cd C:\dev\cypress-realworld-app
yarn start
```

Then, in `C:\dev\finguard-ai\automation`:

| Command | What it does |
|---|---|
| `npm run test:smoke` | Smoke tests |
| `npm run types` | Type check |
| `npm run lint` | Lint, including missing `await` |
| `npm run format:check` | Formatting check |
| `npm run probe` | Repeats the defect discovery checks |
| `npm run lab:locators` | Compares ways of finding a button |
| `npx playwright show-report` | Opens the last report |

Findings: [docs/discovery.md](docs/discovery.md). Concepts: [foundation](docs/learning-notes/01-foundation.md), [locators](docs/learning-notes/02-locators.md).
