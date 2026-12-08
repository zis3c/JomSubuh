import { chromium } from 'playwright';

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  viewport: { width: 390, height: 844 },
  permissions: ['camera', 'geolocation'],
  geolocation: { latitude: 3.1419, longitude: 101.6917 },
});
await context.addInitScript(() => {
  const canvas = document.createElement('canvas');
  canvas.width = 640;
  canvas.height = 480;
  const ctx = canvas.getContext('2d');
  const paint = () => {
    const hue = Math.floor(Math.random() * 360);
    ctx.fillStyle = `hsl(${hue}, 65%, 35%)`;
    ctx.fillRect(0, 0, canvas.width, canvas.height);
    for (let i = 0; i < 12; i += 1) {
      ctx.fillStyle = `hsl(${(hue + i * 31) % 360}, 75%, ${35 + (i % 4) * 10}%)`;
      ctx.beginPath();
      ctx.arc(Math.random() * 640, Math.random() * 480, 30 + Math.random() * 80, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.fillStyle = '#fff';
    ctx.font = 'bold 48px sans-serif';
    ctx.fillText(`DEMO ${Date.now()}`, 24, 72);
  };
  paint();
  setInterval(paint, 1000);
  const stream = canvas.captureStream(30);
  navigator.mediaDevices.getUserMedia = async () => stream;
});
const page = await context.newPage();
page.on('console', (msg) => {
  if (msg.type() === 'error') console.log('console error:', msg.text());
});
await page.goto('http://localhost:5173', { waitUntil: 'domcontentloaded' });
const login = page.getByRole('button', { name: /Log Masuk|Sign In/i }).first();
await login.waitFor({ timeout: 30000 });
await login.click();
await page.getByRole('heading', { name: /Rekod & Lencana Subuh/i }).waitFor({ timeout: 30000 });
const checkIn = page.getByRole('button', { name: /Rekod Subuh/i });
await checkIn.waitFor({ timeout: 15000 });
console.log('check-in enabled:', await checkIn.isEnabled());
await checkIn.click();
const dialog = page.getByRole('dialog');
await dialog.waitFor({ timeout: 15000 });
await dialog.getByRole('button', { name: /Tangkap Bukti Subuh/i }).click();
const submit = dialog.getByRole('button', { name: /Sahkan Bukti/i });
await submit.waitFor({ timeout: 15000 });
await submit.click();
await page.waitForTimeout(2500);
console.log('result:', (await dialog.innerText()).replace(/\n+/g, ' | '));
await page.screenshot({ path: 'demo-checkin.png' });
await browser.close();
