import { test, expect, Page } from '@playwright/test';

// End-to-end checks for the deployed BP Category Calculator.
// Selectors come from the live page: inputs #BP_Systolic and #BP_Diastolic,
// a submit button, and #map for mean arterial pressure. 
// Tests match the rendered category string.
// Expected values come from BPCalculator/BloodPressure.cs.

async function calculate(page: Page, systolic: number, diastolic: number) {
  await page.goto('/');
  await page.fill('#BP_Systolic', String(systolic));
  await page.fill('#BP_Diastolic', String(diastolic));
  await page.click('input[type="submit"]');
  await page.waitForLoadState('load');
}

// Returns the category and the MAP number shown on the result page.
async function readResult(page: Page) {
  const map = (await page.locator('#map').innerText()).replace(/\s+/g, ' ').trim();
  const match = /(-?\d+(?:[.,]\d+)?)/.exec(map);
  return {
    category: (await page.locator('body').innerText()).replace(/\s+/g, ' '),
    mapText: map,
    mapValue: match ? Number(match[1].replace(',', '.')) : Number.NaN,
    unit: map
  };
}

test('home page opens with the calculator form', async ({ page }) => {
  await page.goto('/');
  await expect(page.locator('h4')).toHaveText('BP Category Calculator');
  await expect(page.locator('#BP_Systolic')).toBeVisible();
  await expect(page.locator('#BP_Diastolic')).toBeVisible();
  await expect(page.locator('input[type="submit"]')).toBeVisible();
});

test('ideal reading stays ideal at the upper boundary', async ({ page }) => {
  await calculate(page, 120, 80);
  await expect(page.getByText('Ideal Blood Pressure', { exact: true })).toBeVisible();
  const result = await readResult(page);
  expect(result.mapValue).toBeCloseTo(93.3, 1); // (120 + 2 x 80) / 3
  expect(result.unit).toContain('mmHg');
});

test('systolic above the ideal maximum reports pre-high', async ({ page }) => {
  await calculate(page, 130, 85);
  await expect(page.getByText('Pre-High Blood Pressure', { exact: true })).toBeVisible();
  const result = await readResult(page);
  expect(result.mapValue).toBeCloseTo(100, 1); // (130 + 2 x 85) / 3
});

test('systolic at 140 reports high blood pressure', async ({ page }) => {
  await calculate(page, 140, 70);
  await expect(page.getByText('High Blood Pressure', { exact: true })).toBeVisible();
  const result = await readResult(page);
  expect(result.mapValue).toBeCloseTo(93.3, 1); // (140 + 2 x 70) / 3
});

test('the worse of the two readings sets the category', async ({ page }) => {
  // Systolic 110 is ideal, diastolic 95 is high, so the app must report high.
  await calculate(page, 110, 95);
  await expect(page.getByText('High Blood Pressure', { exact: true })).toBeVisible();
});

test('systolic below 90 reports low blood pressure', async ({ page }) => {
  await calculate(page, 89, 75);
  await expect(page.getByText('Low Blood Pressure', { exact: true })).toBeVisible();
  const result = await readResult(page);
  expect(result.mapValue).toBeCloseTo(79.7, 1); // (89 + 2 x 75) / 3
});

test('diastolic below 60 reports low blood pressure', async ({ page }) => {
  await calculate(page, 120, 59);
  await expect(page.getByText('Low Blood Pressure', { exact: true })).toBeVisible();
});

test('a systolic value above the allowed range is rejected', async ({ page }) => {
  await page.goto('/');
  await page.fill('#BP_Systolic', '250');
  await page.fill('#BP_Diastolic', '80');
  await page.click('input[type="submit"]');
  // jQuery unobtrusive validation shows the message from the Range attribute.
  await expect(page.locator('text=Invalid Systolic Value')).toBeVisible();
});
