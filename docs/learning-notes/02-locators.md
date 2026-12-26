# Learning note 2: locators

**What we built.** A lab that finds one button five ways, changes the page, and shows which ways still work.
Run it with `npm run lab:locators` in `automation/`, with the app running.

**Why, and the business problem.** Broken locators make tests fail when the product is fine. Teams then
stop trusting failures, and real defects get through.

## What happened

| Change to the page | CSS class | XPath position | Text | Test ID | Role + name |
|---|---|---|---|---|---|
| None | ok | ok | 2 matches | ok | ok |
| CSS classes renamed | not found | ok | 2 matches | ok | ok |
| Wrapped in a div | ok | not found | 2 matches | ok | ok |
| Text now "Log in" | ok | ok | **wrong element** | ok | not found |
| Test ID removed | ok | ok | 2 matches | not found | ok |
| Button became a div | not found | not found | 2 matches | **ok** | not found |

**How to read it**

- **CSS and XPath** break on changes no customer would notice.
- **Text** also matches the page heading. After the rename it silently found the heading, which is worse than failing.
- **Role + name** broke twice, both times for a reason a customer might care about: the wording changed, or the
  button stopped being a real button. A plain div is not announced as a button or reachable with Tab.
- **Test ID** still worked on the fake button. It is stable, but it cannot see that accessibility defect.

## The rule we will use

1. `getByRole` with a name, for buttons, links and headings.
2. `getByLabel`, for form fields.
3. `getByTestId`, when there is no useful role or name, or the text changes: balances, list rows, icons.
4. CSS or XPath only as a last resort, with a comment saying why.

**A trap in this app.** `getByTestId('signin-username')` finds a `<div>` around the field, not the `<input>`, so
`fill()` fails. `getByLabel('Username')` finds the input.

**How it works inside.** `getByRole` uses the browser's accessibility rules: an element's role and its computed
name. Locators are also strict: if an action matches two elements, Playwright raises an error instead of guessing.

**Advantages and disadvantages.** Role locators check a little accessibility for free, but break when wording or
language changes. Test IDs survive both, but need developers to add and keep them.

**Common mistake.** Adding `.first()` to silence a "2 matches" error. It hides the question of which element you meant.

**How to debug.** Run `npx playwright test --ui` and use Pick locator, or read the match list in the strict mode error.

**In an interview.** "I start with role and label, because they fail when the user's experience changes. I use test
IDs for dynamic data. I measured this: a test ID still passed after the button stopped being a real button."

## Your exercises

1. **Investigate:** visit Sign Up, Bank Accounts (create), My Account and New Transaction. List every field that
   `getByLabel` cannot find. What could you use instead, and is it also an accessibility problem?
2. **Predict, then check:** add a change to `locator-lab.mjs` that puts a second "Sign In" button on the page.
   Write down all five results before you run it.
3. **Debug:** in the sign-in test, replace the button locator with `page.getByText('Sign In')`. Read the error, explain
   it in one sentence, then put it back.
4. **Code:** if you have not done it yet, write AUTH-02, sign-in with a wrong password.
5. **Interview:** a developer says "just use test IDs everywhere". What do you say?
