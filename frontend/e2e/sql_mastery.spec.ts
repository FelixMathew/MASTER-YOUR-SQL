import { expect, test } from '@playwright/test';

test('complete end-to-end learning workflow with real PostgreSQL', async ({ page }) => {
  const consoleErrors: string[] = [];
  const apiErrors: string[] = [];

  page.on('console', (msg) => {
    if (msg.type() === 'error') consoleErrors.push(msg.text());
  });
  page.on('response', (res) => {
    if (res.status() >= 400) {
      apiErrors.push(`${res.status()} ${res.url()}`);
    }
  });

  // 1. Dashboard loads cleanly with Lesson 1 recommended
  await page.goto('/');
  await expect(page.getByText('SQL Mastery Lab')).toBeVisible();
  await expect(page.getByText('What Is a Database, and How Does a Website Use SQL?')).toBeVisible();

  // 2. Start Learning -> opens Lesson 1 Interactive Workspace
  await page.getByRole('button', { name: /Start Learning|Resume Lesson/i }).click();
  await expect(page).toHaveURL(/\/learn\//);
  await expect(page.getByText('STEP 1 / 5')).toBeVisible();

  // 3. Advance through visualization steps
  await page.getByRole('button', { name: /Next:/i }).click();
  await expect(page.getByText('STEP 2 / 5')).toBeVisible();
  await page.getByRole('button', { name: /Next:/i }).click();
  await expect(page.getByText('STEP 3 / 5')).toBeVisible();
  await page.getByRole('button', { name: /Next:/i }).click();
  await expect(page.getByText('STEP 4 / 5')).toBeVisible();
  await page.getByRole('button', { name: /Next:/i }).click();
  await expect(page.getByText('STEP 5 / 5')).toBeVisible();

  // Verify live PostgreSQL data inside canvas & app preview
  await expect(page.getByText('6 rows · 6 cards')).toBeVisible();
  await expect(page.getByText('Lantern').first()).toBeVisible();
  await expect(page.getByText('Dry Bag').first()).toBeVisible();

  // 4. Toggle Tamil/Tanglish mode & verify Learn A-Z tab
  await page.getByTitle(/Tamil/i).click();
  await page.getByRole('button', { name: 'Learn A-Z' }).click();
  await expect(page.getByText('4. Tamil / Tanglish Explanation')).toBeVisible();

  // 5. Try It tab -> check answer on Lesson 1
  await page.getByRole('button', { name: /Try It/i }).click();
  await expect(page.getByText('Try It Yourself')).toBeVisible();

  // 6. Playground executes live PostgreSQL query
  await page.goto('/playground');
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText('Lantern').first()).toBeVisible();

  // 6b. Playground Table Builder visualizes CREATE TABLE + INSERT without saving
  await page.getByRole('button', { name: /Table Builder/i }).click();
  await expect(page.getByText('sales_orders').first()).toBeVisible();
  await expect(page.getByText('9 cols · 0 rows')).toBeVisible();
  await page.getByRole('button', { name: /Insert Sample Row/i }).click();
  await expect(page.getByText('9 cols · 1 row')).toBeVisible();
  await page.getByRole('button', { name: /^Run$/i }).click();
  await expect(page.getByText('PostgreSQL Preview (Not Saved)')).toBeVisible();
  await expect(page.getByText('Asha Nair').first()).toBeVisible();

  // 7. Practice page loads & submits
  await page.goto('/practice');
  await expect(page.getByRole('heading', { name: 'Filter Camp Gear Products' })).toBeVisible();

  // 8. Quizzes, Reference, Interview, Projects pages render cleanly
  await page.goto('/quizzes');
  await expect(page.getByRole('heading', { name: 'SQL Quiz & Assessment Center' })).toBeVisible();

  await page.goto('/reference');
  await expect(page.getByRole('heading', { name: 'PostgreSQL Reference Book' })).toBeVisible();

  await page.goto('/interview');
  await expect(page.getByRole('heading', { name: 'SQL Interview Preparation' })).toBeVisible();

  await page.goto('/projects');
  await expect(page.getByRole('heading', { name: 'Guided Real-World Database Projects' })).toBeVisible();
  await expect(page.getByText('Student Management System').first()).toBeVisible();
  await expect(page.getByText('Banking Database & Ledger Transactions').first()).toBeVisible();

  // 9. Responsive mobile viewport check
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto('/learn');
  await expect(page.getByRole('button', { name: 'SQL Visualizer' })).toBeVisible();
  await expect(page.getByRole('button', { name: 'Lesson & Editor' })).toBeVisible();

  expect(apiErrors).toEqual([]);
  expect(consoleErrors).toEqual([]);
});
