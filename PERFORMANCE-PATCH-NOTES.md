# Performance patch (v2): notes

This replaces the first performance patch. Use these files, not the earlier ones.

## What it fixes
- **Fonts** no longer block the first paint, and the Newsreader file is smaller (v1).
- **Pages load on demand** (v1).
- **Layout shift on every page except Home (new in v2).** While a page's code downloaded, the "Loading…" placeholder was short, so the footer sat in the middle of the screen and then jumped down when the page arrived. Measured on a slow mobile connection that is a layout shift (CLS) of **0.542** (good is under 0.1), which cost the Calculator and Compare pages roughly a quarter of their performance score. The placeholder is now a full screen tall, so the footer stays below the fold: CLS is **0.000** on every page.

## 1. Copy these 6 files over your project
- `index.html`
- `src/App.tsx`
- `src/components/layout/Layout.tsx` (changed since v1: the placeholder height)
- `src/components/layout/ScrollToTop.tsx`
- `src/pages/ArticlePage.tsx`
- `e2e/layout-shift.spec.ts` (**new** test file; it fails on the old placeholder and passes on the new one)

Do **not** copy any other e2e files from this patch: yours differ from mine.

## 2. Edits to your e2e tests (pages now load on demand, so tests must wait for them)

**`e2e/navigation.spec.ts`**: add this test inside `test.describe('every page loads cleanly', ...)`, after the "unknown URL" test:
```ts
  test('an unknown article address shows the 404 page too', async ({ page }) => {
    await page.goto('/science/not-an-article');
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  });
```
and add this at the very end of the file:
```ts
test('pages load on demand: opening another page fetches new code instead of everything up front', async ({ page }) => {
  const scripts = new Set<string>();
  page.on('response', (r) => {
    if (r.request().resourceType() === 'script') scripts.add(r.url());
  });
  await page.goto('/');
  await page.waitForLoadState('networkidle');
  const afterHome = scripts.size;
  await page.getByRole('navigation', { name: 'Primary' }).getByRole('link', { name: 'Calculator' }).click();
  await expect(page.getByRole('heading', { level: 1, name: 'Heart Rate Zone Calculator' })).toBeVisible();
  expect(scripts.size, 'the calculator page should arrive as its own chunk').toBeGreaterThan(afterHome);
});
```

**`e2e/compare.spec.ts`**: in the test "custom zones made on the Calculator page carry over to Compare...", after the line that clicks the **Compare** link and before `await fillFull(page);`, add:
```ts
  await expect(page).toHaveURL(/\/compare$/);
  await expect(page.getByRole('heading', { level: 1, name: 'Compare the Three Methods' })).toBeVisible();
```
(Without it the test looks for fields while the old Calculator page is still showing, and the label matches two elements.)

**`e2e/research.spec.ts`**: in `beforeEach` of `test.describe('researchers page', ...)`, after `await page.goto('/researchers');` add:
```ts
    await expect(page.getByRole('heading', { level: 1, name: 'Researchers and Coaches' })).toBeVisible();
```
and in `beforeEach` of `test.describe('reference library', ...)`, after `await page.goto('/references');` add:
```ts
    await expect(page.getByRole('heading', { level: 1, name: 'Scientific References' })).toBeVisible();
```

**`e2e/science.spec.ts`**: in the test "each method article has every required section", after `await page.goto(`/science/${slug}`);` add:
```ts
      await expect(page.getByRole('heading', { level: 1 })).toBeVisible(); // the page loads on demand
```

## 3. Measure the production build, not the dev server
`npm run dev` (port 5173) serves unbundled, unminified code. Lighthouse numbers on it are meaningless. Use:
```powershell
npm run build
npm run preview
```
Open **http://localhost:4173** (or your live Vercel address) in a **private window**, press F12, Lighthouse tab, **Mobile**, run `/`, `/calculator`, `/compare` (twice each; scores vary a few points). Send me anything under 90 with the "Opportunities" list.

## 3. Measure the production build, not the dev server
`npm run dev` (port 5173) serves unbundled, unminified code, so Lighthouse numbers on it are meaningless.
```powershell
npm run build
npm run preview
```
Open **http://localhost:4173** (or your live Vercel address) in a **private window**, press F12, Lighthouse tab, **Mobile**, and run `/`, `/calculator` and `/compare` twice each. Send me anything under 90 with its "Opportunities" list.

## 4. What to expect, honestly
- Calculator and Compare should rise from 77 because the layout shift is gone. I cannot run Lighthouse here, so I cannot promise the exact score.
- Pages that load on demand still make one extra request, so their largest paint arrives about half a second after Home's (2.6 s vs 2.1 s in my throttled test). Shipping the Calculator and Compare code in the main bundle removes that gap (2.3 s) but makes Home slower (2.4 s), so I did not do it. If the Calculator still scores a few points under Home, that is the remaining difference, and it is a trade-off you can choose.

## 5. Text for your docs (optional)
Add to `docs/DECISIONS.md`:

> **P7c. Performance.** The first Lighthouse run (56 on mobile) was taken on the Vite dev server; scores must come from `npm run build` + `npm run preview`, or the live site. Fixed: render-blocking Google Fonts (now `media="print"` + `onload`, with `<noscript>` and `display=swap`), an unused optical-size axis in the Newsreader request, and every page's code loading up front (all pages except Home now load on demand). Pages that load on demand caused a 0.542 layout shift (the footer jumped when the page replaced a short "Loading…" placeholder); the placeholder is now a full screen tall (CLS 0.000), guarded by `e2e/layout-shift.spec.ts`. `ScrollToTop` waits up to 5 seconds for an `#anchor` because lazy pages render after the route changes.

Replace the "Lighthouse" bullet in `docs/DEPLOYMENT.md` with section 3 above.
