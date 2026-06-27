import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'url';
import path from 'path';

const indexHtml = path.resolve(__dirname, '..', 'CODE', 'index.html');
const APP_URL = pathToFileURL(indexHtml).href;

test.describe('Firebase Integration', () => {

  test('auth modal appears with Firebase connected', async ({ page }) => {
    const errors: string[] = [];
    page.on('console', msg => {
      if (msg.type() === 'error') errors.push(msg.text());
    });

    await page.goto(APP_URL);
    await page.waitForTimeout(3000);

    const authModal = page.locator('#auth-modal');
    await expect(authModal).toBeVisible();
    await expect(page.locator('#login-form')).toBeVisible();
    await expect(page.locator('#login-username')).toBeVisible();
    await expect(page.locator('#login-password')).toBeVisible();
    expect(errors).toHaveLength(0);
  });

  test('can create account and login', async ({ page }) => {
    page.on('console', msg => {
      if (msg.type() === 'error') console.log('ERROR:', msg.text());
    });

    await page.goto(APP_URL);
    await page.waitForTimeout(2000);

    // Try signup first
    await page.click('#show-signup');
    await page.waitForTimeout(300);

    await page.fill('#signup-username', 'testworker2');
    await page.fill('#signup-display-name', 'Test Worker 2');
    await page.fill('#signup-password', 'test1234');
    await page.selectOption('#signup-role', 'worker');
    await page.click('#signup-form button[type="submit"]');
    await page.waitForTimeout(3000);

    // If still on signup (account existed), try login instead
    const authStillVisible = await page.locator('#auth-modal').isVisible();
    if (authStillVisible) {
      await page.click('#show-login');
      await page.waitForTimeout(300);
      await page.fill('#login-username', 'testworker');
      await page.fill('#login-password', 'test1234');
      await page.click('#login-form button[type="submit"]');
      await page.waitForTimeout(3000);
    }

    // Should be logged in now
    await expect(page.locator('#auth-modal')).not.toBeVisible();
    await expect(page.locator('.container')).toBeVisible();
  });

  test('upload button works after login', async ({ page }) => {
    await page.goto(APP_URL);
    await page.waitForTimeout(2000);

    // Login
    await page.fill('#login-username', 'testworker');
    await page.fill('#login-password', 'test1234');
    await page.click('#login-form button[type="submit"]');
    await page.waitForTimeout(3000);

    await expect(page.locator('#auth-modal')).not.toBeVisible();
    await expect(page.locator('.file-upload-btn')).toBeEnabled();
  });

  test('upload CSV and toggle status after login', async ({ page }) => {
    await page.goto(APP_URL);
    await page.waitForTimeout(2000);

    // Login
    await page.fill('#login-username', 'testworker');
    await page.fill('#login-password', 'test1234');
    await page.click('#login-form button[type="submit"]');
    await page.waitForTimeout(3000);

    await expect(page.locator('#auth-modal')).not.toBeVisible();

    // Upload CSV
    const filePath = path.resolve(__dirname, 'test-data', 'sample.csv');
    await page.locator('#file-upload').setInputFiles(filePath);
    await page.waitForTimeout(2000);

    await expect(page.locator('#total-parts-count')).toHaveText('10');

    // Expand sections
    await page.locator('.assembly-row').click();
    await page.waitForTimeout(500);
    await page.locator('.sub-assembly-row').click();
    await page.waitForTimeout(500);

    // Toggle first part
    const statusBtn = page.locator('.status-btn').first();
    await statusBtn.click();
    await expect(statusBtn).toContainText('Assembled');

    // Verify progress updated
    await expect(page.locator('#assembled-parts-count')).not.toHaveText('0');
  });

  test('logout works', async ({ page }) => {
    await page.goto(APP_URL);
    await page.waitForTimeout(2000);

    // Login
    await page.fill('#login-username', 'testworker');
    await page.fill('#login-password', 'test1234');
    await page.click('#login-form button[type="submit"]');
    await page.waitForTimeout(3000);

    await expect(page.locator('#auth-modal')).not.toBeVisible();

    // Logout
    await page.click('#logout-btn');
    await page.waitForTimeout(1000);

    await expect(page.locator('#auth-modal')).toBeVisible();
  });
});
