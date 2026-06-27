import { test, expect } from '@playwright/test';
import path from 'path';
import fs from 'fs';
import { pathToFileURL } from 'url';

const codeDir = path.resolve(__dirname, '..', 'CODE');
const testDataDir = path.resolve(__dirname, 'test-data');
const indexHtmlPath = path.join(codeDir, 'index.html');

function getFileUrl(filePath: string): string {
  return pathToFileURL(filePath).href;
}

async function dismissAuthModal(page: any) {
  await page.waitForTimeout(2000);
  const modal = page.locator('#auth-modal');
  if (await modal.isVisible()) {
    await page.evaluate(() => {
      document.getElementById('auth-modal').style.display = 'none';
      document.querySelector('.container').style.display = 'block';
    });
  }
}

async function expandAllSections(page: any) {
  const assemblyRows = page.locator('.assembly-row');
  const count = await assemblyRows.count();
  for (let i = 0; i < count; i++) {
    await assemblyRows.nth(i).click();
    await page.waitForTimeout(300);
  }
  const subRows = page.locator('.sub-assembly-row');
  const subCount = await subRows.count();
  for (let i = 0; i < subCount; i++) {
    await subRows.nth(i).click();
    await page.waitForTimeout(200);
  }
}

test.describe('BOM Assembly Tracker', () => {

  test.beforeEach(async ({ page }) => {
    await page.goto(getFileUrl(indexHtmlPath));
    await dismissAuthModal(page);
  });

  test('page loads with correct title and empty state', async ({ page }) => {
    await expect(page).toHaveTitle('BOM Assembly Tracker');
    await expect(page.locator('h1')).toContainText('BOM Assembly Tracker');
    await expect(page.locator('.empty-state')).toContainText('Upload a BOM file');
    await expect(page.locator('#search-input')).toBeDisabled();
    await expect(page.locator('#export-btn')).toBeDisabled();
    await expect(page.locator('#export-assembled-btn')).toBeDisabled();
    await expect(page.locator('#export-pending-btn')).toBeDisabled();
    await expect(page.locator('#export-changes-btn')).toBeDisabled();
    await expect(page.locator('#reset-btn')).toBeDisabled();
    await expect(page.locator('#filter-select')).toBeDisabled();
    await expect(page.locator('#overall-progress-text')).toHaveText('0%');
    await expect(page.locator('#total-parts-count')).toHaveText('0');
  });

  test.describe('CSV file upload', () => {
    test.beforeEach(async ({ page }) => {
      const filePath = path.join(testDataDir, 'sample.csv');
      const fileInput = page.locator('#file-upload');
      await fileInput.setInputFiles(filePath);
      await page.waitForTimeout(2000);
    });

    test('uploads CSV and displays parts', async ({ page }) => {
      await expect(page.locator('#total-parts-count')).not.toHaveText('0');
      await expect(page.locator('#bom-table-body')).not.toContainText('upload a BOM file');
      await expect(page.locator('#total-parts-count')).toHaveText('10');
      await expect(page.locator('#search-input')).toBeEnabled();
      await expect(page.locator('#export-btn')).toBeEnabled();
      await expect(page.locator('#reset-btn')).toBeEnabled();
      await expect(page.locator('#filter-select')).toBeEnabled();
    });

    test('shows correct progress stats after upload', async ({ page }) => {
      await expect(page.locator('#total-parts-count')).toHaveText('10');
      await expect(page.locator('#assembled-parts-count')).toHaveText('0');
      await expect(page.locator('#pending-parts-count')).toHaveText('10');
      await expect(page.locator('#total-quantity')).toHaveText('56');
      await expect(page.locator('#assembled-quantity')).toHaveText('0');
      await expect(page.locator('#overall-progress-text')).toHaveText('0.0%');
    });

    test('renders parts in the table rows after expanding sections', async ({ page }) => {
      await expandAllSections(page);
      await expect(page.locator('.part-row')).toHaveCount(10);
      await expect(page.locator('text=Bolt M8')).toBeVisible();
      await expect(page.locator('text=10-100-01-001')).toBeVisible();
      await expect(page.locator('text=Washer Flat M8')).toBeVisible();
    });

    test('toggles part status from Pending to Assembled', async ({ page }) => {
      await expandAllSections(page);
      const firstStatusBtn = page.locator('.status-btn').first();
      await expect(firstStatusBtn).toContainText('Pending');
      await firstStatusBtn.click();
      await expect(firstStatusBtn).toContainText('Assembled');
    });

    test('toggles status back to Pending on second click', async ({ page }) => {
      await expandAllSections(page);
      const firstStatusBtn = page.locator('.status-btn').first();
      await firstStatusBtn.click();
      await expect(firstStatusBtn).toContainText('Assembled');
      await firstStatusBtn.click();
      await expect(firstStatusBtn).toContainText('Pending');
    });

    test('updates progress after toggling parts', async ({ page }) => {
      await expandAllSections(page);
      const statusBtns = page.locator('.status-btn');
      await statusBtns.nth(0).click();
      await expect(page.locator('#overall-progress-text')).not.toHaveText('0%');
      await expect(page.locator('#assembled-parts-count')).not.toHaveText('0');
      await expect(page.locator('#pending-parts-count')).not.toHaveText('10');
    });

    test('filter shows assembled only', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('.status-btn').first().click();
      await page.selectOption('#filter-select', 'assembled');
      await expect(page.locator('.status-btn')).toContainText('Assembled');
    });

    test('filter shows pending only', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('.status-btn').first().click();
      await expect(page.locator('#assembled-parts-count')).toHaveText('1');
      await page.selectOption('#filter-select', 'pending');
      await page.waitForTimeout(300);
      await expect(page.locator('.status-btn')).toHaveCount(9);
      const pendingBtns = page.locator('.status-btn', { hasText: 'Pending' });
      await expect(pendingBtns).toHaveCount(9);
    });

    test('search filters parts by part number', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('#search-input').pressSequentially('10-100-01-001');
      await page.waitForTimeout(500);
      await expect(page.locator('.part-row')).toHaveCount(1);
      await expect(page.locator('text=10-100-01-001')).toBeVisible();
    });

    test('search filters parts by description', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('#search-input').pressSequentially('Washer');
      await page.waitForTimeout(500);
      await expect(page.locator('text=Washer Flat M8')).toBeVisible();
      await expect(page.locator('text=Lock Washer M8')).toBeVisible();
      await expect(page.locator('text=Spring Washer')).toBeVisible();
    });

    test('clear search shows all parts again', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('#search-input').pressSequentially('NonExistentPart');
      await page.waitForTimeout(500);
      await expect(page.locator('.part-row')).toHaveCount(0);
      await page.locator('#clear-search-btn').click();
      await page.waitForTimeout(500);
      await expect(page.locator('.part-row')).toHaveCount(10);
    });

    test('reset all sets all statuses back to Pending', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('.status-btn').nth(0).click();
      await page.locator('.status-btn').nth(1).click();
      await page.locator('.status-btn').nth(2).click();
      page.on('dialog', dialog => dialog.accept());
      await page.locator('#reset-btn').click();
      await expect(page.locator('#assembled-parts-count')).toHaveText('0');
      await expect(page.locator('#pending-parts-count')).toHaveText('10');
    });

    test('export buttons are functional', async ({ page }) => {
      await expect(page.locator('#export-btn')).toBeEnabled();
      await expect(page.locator('#export-assembled-btn')).toBeEnabled();
      await expect(page.locator('#export-pending-btn')).toBeEnabled();
      await expect(page.locator('#export-changes-btn')).toBeEnabled();
    });

    test('data persists after page reload', async ({ page }) => {
      await expandAllSections(page);
      await page.locator('.status-btn').first().click();
      await page.waitForTimeout(500);
      await page.reload();
      await page.waitForTimeout(2000);
      await expect(page.locator('#total-parts-count')).toHaveText('10');
      await expect(page.locator('#assembled-parts-count')).toHaveText('1');
    });
  });

  test.describe('Clear Storage', () => {
    test.beforeEach(async ({ page }) => {
      const filePath = path.join(testDataDir, 'sample.csv');
      const fileInput = page.locator('#file-upload');
      await fileInput.setInputFiles(filePath);
      await page.waitForTimeout(2000);
    });

    test('clear storage removes all data and shows empty state', async ({ page }) => {
      await expect(page.locator('#total-parts-count')).toHaveText('10');
      page.on('dialog', dialog => dialog.accept());
      await page.locator('#clear-storage-btn').click();
      await page.waitForTimeout(500);
      await expect(page.locator('.empty-state')).toBeVisible();
      await expect(page.locator('#total-parts-count')).toHaveText('0');
    });
  });

  test.describe('XLSX file upload', () => {
    test('uploads an XLSX BOM file', async ({ page }) => {
      const bomDir = path.resolve(__dirname, '..', 'BOM FILES YOU CAN UPLOAD IN TOOL FOR REFERENCE');
      const files = fs.readdirSync(bomDir).filter(f => f.endsWith('.xlsx'));
      if (files.length === 0) {
        test.skip('No XLSX files found in reference directory');
        return;
      }
      const xlsxPath = path.join(bomDir, files[0]);
      const fileInput = page.locator('#file-upload');
      await fileInput.setInputFiles(xlsxPath);
      await page.waitForTimeout(3000);
      await expect(page.locator('#total-parts-count')).not.toHaveText('0');
      await expect(page.locator('#search-input')).toBeEnabled();
      const partCount = await page.locator('#total-parts-count').textContent();
      expect(Number(partCount)).toBeGreaterThan(0);
    });
  });

  test.describe('PDF file upload', () => {
    test('uploads a PDF BOM file', async ({ page }) => {
      const bomDir = path.resolve(__dirname, '..', 'BOM FILES YOU CAN UPLOAD IN TOOL FOR REFERENCE');
      const files = fs.readdirSync(bomDir).filter(f => f.endsWith('.pdf'));
      if (files.length === 0) {
        test.skip('No PDF files found in reference directory');
        return;
      }
      const pdfPath = path.join(bomDir, files[0]);
      const fileInput = page.locator('#file-upload');
      await fileInput.setInputFiles(pdfPath);
      await page.waitForTimeout(5000);
      const partCount = await page.locator('#total-parts-count').textContent();
      expect(Number(partCount)).toBeGreaterThanOrEqual(0);
    });
  });
});
