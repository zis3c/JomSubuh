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
  await expect(video).toHaveAttribute('poster', /\/videos\/tutorial\/jomsubuh-tutorial-poster\.jpg/);
  await expect(video.locator('source')).toHaveAttribute(
    'src',
    /\/videos\/tutorial\/jomsubuh-tutorial\.mp4/
  );
});

test('iOS standalone PWA shows browser sign-in handoff dialog', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.navigator, 'standalone', {
      configurable: true,
      value: true,
    });
    Object.defineProperty(window.navigator, 'userAgent', {
      configurable: true,
      value:
        'Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/17.0 Mobile/15E148 Safari/604.1',
    });
  });

  await page.goto('/');
  await page.getByRole('button', { name: /Log Masuk|Sign In/i }).first().click();

  const dialog = page.getByRole('dialog', { name: /pelayar|browser/i });
  await expect(dialog).toBeVisible();
  await expect(dialog).toContainText(/pelayar/i);
});

test('desktop standalone PWA does not show the iOS code modal', async ({ page }) => {
  await page.addInitScript(() => {
    Object.defineProperty(window.navigator, 'standalone', {
      configurable: true,
      value: true,
    });
  });

  await page.goto('/');
  await expect(page.getByRole('button', { name: /Log Masuk PWA|PWA Sign In/i })).toHaveCount(0);
  await expect(page.getByRole('dialog', { name: /pelayar|browser/i })).toHaveCount(0);
});

test('theme toggle switches the landing page palette', async ({ page }) => {
  await page.goto('/');
  const shell = page.locator('#root > div').first();
  await expect(shell).toHaveClass(/bg-\[#090C0B\]/);

  await page.getByRole('button', { name: 'Toggle theme' }).click();
  await expect(shell).toHaveClass(/bg-\[#F8FAFC\]/);
});
