import { expect, test } from '@playwright/test';

test('landing page renders all sections and FAQ toggles', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /Mulakan hari dengan/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Direka khas/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /5 syarat/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Kenapa JomSubuh dibina seketat/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Keutamaan menjaga/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Gunakan seperti aplikasi telefon/i })).toBeVisible();
  await expect(page.getByRole('heading', { name: /Kenapa JomSubuh dibina begini/i })).toBeVisible();

  const faqButton = page.getByRole('button', {
    name: /Apakah tujuan utama projek JomSubuh/i,
  });
  await expect(faqButton).toHaveAttribute('aria-expanded', 'true');
  await expect(page.getByText(/Untuk membantu umat Islam membina tabiat/i).first()).toBeVisible();

  await faqButton.click();
  await expect(faqButton).toHaveAttribute('aria-expanded', 'false');
});

test('tutorial section embeds the walkthrough video', async ({ page }) => {
  await page.goto('/');

  await expect(page.getByRole('heading', { name: /Lihat JomSubuh beraksi/i })).toBeVisible();
  const video = page.locator('#tutorial video');
  await expect(video).toBeVisible();
  await expect(video).toHaveAttribute('poster', '/videos/jomsubuh-tutorial-poster.jpg');
  await expect(video.locator('source')).toHaveAttribute(
    'src',
    '/videos/jomsubuh-tutorial.mp4'
  );
});

test('iOS PWA shows the Safari handoff code form', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.navigator, 'standalone', {
      configurable: true,
      value: true,
    });
  });

  await page.goto('/');
  await page.getByRole('button', { name: /Log Masuk|Sign In/i }).first().click();

  const dialog = page.getByRole('dialog', {
    name: /Log masuk melalui Safari|Sign in through Safari/i,
  });
  await expect(dialog).toBeVisible();
  const codeInput = dialog.getByPlaceholder('12345678');
  await expect(codeInput).toBeVisible();
  const submit = dialog.getByRole('button', { name: /Sahkan Kod|Verify Code/i });
  await expect(submit).toBeDisabled();

  await codeInput.fill('12345678');
  await expect(submit).toBeEnabled();
});

test('theme toggle switches the landing page palette', async ({ page }) => {
  await page.goto('/');
  const shell = page.locator('#root > div').first();
  await expect(shell).toHaveClass(/bg-\[#090C0B\]/);

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(shell).toHaveClass(/bg-\[#F8FAFC\]/);
});
