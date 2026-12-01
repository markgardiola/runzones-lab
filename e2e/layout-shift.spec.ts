import { expect, test } from '@playwright/test';

// Cumulative Layout Shift (CLS) is part of Lighthouse's performance score. Pages that load on demand
// can shift the footer when they replace the "Loading…" placeholder, so each page is loaded on a slow
// mobile connection and its layout shifts are added up. "Good" is under 0.1.
// (Uses the Chrome DevTools protocol, so it needs a Chromium-based browser, which is what this project uses.)
const ROUTES = ['/', '/calculator', '/compare', '/science', '/science/five-zones', '/researchers', '/references', '/about'];

test.use({ viewport: { width: 412, height: 823 }, isMobile: true });

for (const route of ROUTES) {
  test(`${route}: no visible layout shift while the page loads on a slow connection`, async ({ page }) => {
    const cdp = await page.context().newCDPSession(page);
    await cdp.send('Network.enable');
    await cdp.send('Network.emulateNetworkConditions', {
      offline: false,
      latency: 150,
      downloadThroughput: (1.6 * 1024 * 1024) / 8,
      uploadThroughput: (750 * 1024) / 8,
    });
    await page.addInitScript(() => {
      const w = window as unknown as { __cls: number };
      w.__cls = 0;
      new PerformanceObserver((list) => {
        for (const e of list.getEntries() as unknown as { value: number; hadRecentInput: boolean }[]) {
          if (!e.hadRecentInput) w.__cls += e.value;
        }
      }).observe({ type: 'layout-shift', buffered: true });
    });

    await page.goto(route, { waitUntil: 'load' });
    await expect(page.getByRole('heading', { level: 1 })).toBeVisible();
    await page.waitForTimeout(1500); // let late shifts (fonts, lazy content) happen
    const cls = await page.evaluate(() => (window as unknown as { __cls: number }).__cls);
    expect(cls, `layout shift score ${cls.toFixed(3)} on ${route} (good is under 0.1)`).toBeLessThan(0.1);
  });
}
