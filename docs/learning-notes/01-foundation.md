# Learning note 1: the foundation

**What we built.** A strict TypeScript project, one sign-in test, and a probe that shows how the app really behaves.

**Why, and the business problem.** Unstable tests and unclear failures cost teams trust. We learned the money
rules before automating, so tests check the right thing. The app's own "reject" test passes even though
declining moves the money, because it only checks the status code and the button.

**Key concept: auto-waiting.** `await expect(locator).toHaveText(...)` keeps re-checking until it passes or
times out. A fixed sleep guesses: too short is flaky, too long is slow.

**How it works inside.** A locator is a description, not an element. Playwright looks it up again on each
action and waits until it is visible, stable and enabled. That is why React re-rendering does not break it,
unlike a stored Selenium `WebElement`.

**Why this approach, and the alternatives**

| Choice | Alternative | Trade-off |
|---|---|---|
| Playwright | Cypress, Selenium | One tool for UI, API and several users; its WebKit is not real Safari |
| New customers per test | Reset the database | Safe in parallel; leaves data behind until the next `yarn start` |
| Label or role first, then test ID | CSS or XPath | Also checks accessibility; needs decent markup |
| TypeScript 6.0.3 | 7.x | The lint tool supports only versions below 6.1 |

**Common mistakes.** Forgetting `await`; using `127.0.0.1` (the app only allows `localhost`); sending cents to
the API, which expects dollars; restarting the app mid-check, which resets its data.

**How to debug.** Run `npx playwright show-report`, open the failed test, then its trace. Compare the last good
step with the first bad one, and check the Network tab.

**How to test it.** Break something on purpose and confirm the right check fails: a wrong type (types), a
missing `await` (lint), a wrong heading (test).

**In an interview.** "The existing test for declining a request was green while the money still moved. I test
the business outcome, balances and records, not just the status code."

## Your exercises

1. **Coding:** add AUTH-02, sign-in with a wrong password. Expect "Username or password is invalid".
2. **Debugging:** change the expected username in the sign-in test, then find the cause using only the trace.
3. **Prediction:** a customer with $20.00 accepts a $50 request. Write down both balances and any withdrawal, then check.
4. **Review:** what would the sign-in test miss if the app signed you in as the wrong person with the same name?
5. **Interview:** why is a green test not proof that a feature works?
