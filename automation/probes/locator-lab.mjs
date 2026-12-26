// Day 8 lab: which ways of finding the Sign In button survive realistic changes?
// Changes are made to the page in the browser only. The app itself is not edited.
import { chromium, selectors } from '@playwright/test';

selectors.setTestIdAttribute('data-test');
const browser = await chromium.launch();

const locators = {
  'CSS class': (page) => page.locator('button.SignInForm-submit'),
  'XPath position': (page) => page.locator('xpath=//form/button[1]'),
  Text: (page) => page.getByText('Sign In'),
  'Test ID': (page) => page.getByTestId('signin-submit'),
  'Role + name': (page) => page.getByRole('button', { name: 'Sign In' }),
};

// Each function runs in the browser and receives the real button.
const changes = {
  'No change': () => {},
  'CSS classes renamed': (button) => {
    button.className = 'btn-new';
  },
  'Wrapped in a div': (button) => {
    const div = document.createElement('div');
    button.replaceWith(div);
    div.append(button);
  },
  'Text now "Log in"': (button) => {
    button.textContent = 'Log in';
  },
  'Test ID removed': (button) => {
    button.removeAttribute('data-test');
  },
  'Button became a div': (button) => {
    const div = document.createElement('div');
    for (const { name, value } of button.attributes) div.setAttribute(name, value);
    div.textContent = button.textContent;
    button.replaceWith(div);
    window.target = div;
  },
};

async function tryLocator(page, locate) {
  const locator = locate(page);
  const count = await locator.count();
  if (count === 0) return 'not found';
  if (count > 1) return `${count} matches`;
  return (await locator.evaluate((el) => el === window.target)) ? 'ok' : 'WRONG element';
}

async function openSignIn() {
  const page = await browser.newPage();
  await page.goto('http://localhost:3000/signin');
  await page.locator('button[type=submit]').waitFor();
  return page;
}

const rows = await Promise.all(
  Object.entries(changes).map(async ([name, change]) => {
    const page = await openSignIn();
    const button = await page.locator('button[type=submit]').elementHandle();
    await button.evaluate((el) => {
      window.target = el;
    });
    await button.evaluate(change);
    const row = { Change: name };
    for (const [label, locate] of Object.entries(locators))
      row[label] = await tryLocator(page, locate);
    return row;
  }),
);
console.table(rows);

const page = await openSignIn();
const tagOf = (locator) => locator.evaluate((el) => el.tagName.toLowerCase());
console.log(
  'getByTestId("signin-username") finds: <%s>',
  await tagOf(page.getByTestId('signin-username')),
);
console.log('getByLabel("Username") finds:         <%s>', await tagOf(page.getByLabel('Username')));
try {
  await page.getByTestId('signin-username').fill('Heath93', { timeout: 2000 });
  console.log('fill() through the test ID: worked');
} catch (error) {
  console.log(
    'fill() through the test ID: %s',
    error.message.split('\n').find((l) => /Element is not/.test(l)) ?? error.message.split('\n')[0],
  );
}
await browser.close();
