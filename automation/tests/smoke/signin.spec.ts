import { expect, test } from '@playwright/test';

// Public demo account that ships with the app's seed data. Day 9 moves this into typed config.
const seededUser = { username: 'Heath93', password: 's3cret' };

test('AUTH-01 a registered customer can sign in', { tag: '@smoke' }, async ({ page }) => {
  await page.goto('/signin');

  await page.getByLabel('Username').fill(seededUser.username);
  await page.getByLabel('Password').fill(seededUser.password);
  await page.getByRole('button', { name: 'Sign In' }).click();

  await expect(page).toHaveURL('/');
  await expect(page.getByTestId('sidenav-username')).toHaveText(`@${seededUser.username}`);
});
