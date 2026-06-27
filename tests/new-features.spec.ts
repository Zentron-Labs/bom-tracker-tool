import { test, expect } from '@playwright/test';
import { pathToFileURL } from 'url';
import path from 'path';

const indexHtml = path.resolve(__dirname, '..', 'CODE', 'index.html');
const APP_URL = pathToFileURL(indexHtml).href;

async function login(page: any) {
  await page.goto(APP_URL);
  await page.waitForTimeout(2000);
  await page.fill('#login-username', 'testworker');
  await page.fill('#login-password', 'test1234');
  await page.click('#login-form button[type="submit"]');
  await page.waitForTimeout(3000);
  await expect(page.locator('#auth-modal')).not.toBeVisible();
}

async function uploadAndExpand(page: any) {
  const filePath = path.resolve(__dirname, 'test-data', 'sample.csv');
  await page.locator('#file-upload').setInputFiles(filePath);
  await page.waitForTimeout(2000);
  await page.locator('.assembly-row').click();
  await page.waitForTimeout(300);
  await page.locator('.sub-assembly-row').click();
  await page.waitForTimeout(300);
}

test.describe('New Feature Buttons', () => {

  test('Master Report button is enabled after upload', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);
    await expect(page.locator('#consolidated-export-btn')).toBeEnabled();
  });

  test('Copy Summary button is enabled after upload', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);
    await expect(page.locator('#quick-share-btn')).toBeEnabled();
  });

  test('Export Progress button is enabled after upload', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);
    await expect(page.locator('#export-snapshot-btn')).toBeEnabled();
  });

  test('Import Progress button is enabled after upload', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);
    await expect(page.locator('#import-progress-btn')).toBeEnabled();
  });

  test('Master Report generates XLSX download', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);

    const downloadPromise = page.waitForEvent('download');
    await page.click('#consolidated-export-btn');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('BOM_Consolidated_Report');
  });

  test('Export Progress generates JSON download', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);

    const downloadPromise = page.waitForEvent('download');
    await page.click('#export-snapshot-btn');
    const download = await downloadPromise;
    expect(download.suggestedFilename()).toContain('.bomprogress');
  });

  test('Copy Summary shows success toast', async ({ page }) => {
    await login(page);
    await uploadAndExpand(page);

    await page.click('#quick-share-btn');
    await page.waitForTimeout(1000);
    const toast = page.locator('#toast');
    await expect(toast).toContainText('copied');
  });

  test('User info shows logged in user name', async ({ page }) => {
    await login(page);
    const userInfo = page.locator('#user-info');
    await expect(userInfo).toBeVisible();
    await expect(userInfo).toContainText('Test Worker');
  });

  test('Logout button works and shows auth modal', async ({ page }) => {
    await login(page);
    await expect(page.locator('#auth-modal')).not.toBeVisible();
    await page.click('#logout-btn');
    await page.waitForTimeout(1000);
    await expect(page.locator('#auth-modal')).toBeVisible();
  });
});
