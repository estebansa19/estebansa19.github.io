import assert from 'node:assert/strict';
import { access, readdir } from 'node:fs/promises';
import { join } from 'node:path';
import { after, before, test } from 'node:test';
import { fileURLToPath } from 'node:url';
import axe from 'axe-core';
import { chromium, type Browser, type BrowserContextOptions, type Page } from 'playwright';
import { ORIGIN, serve } from '../integrations/snapshots.mjs';

// Runs against the built site, so `npm run build` has to come first.
const dist = fileURLToPath(new URL('../dist/', import.meta.url));

declare global {
  interface Window {
    axe: typeof axe;
  }
}

let browser: Browser;
before(async () => {
  browser = await chromium.launch();
});
after(() => browser.close());

async function open(path: string, options: BrowserContextOptions = {}): Promise<Page> {
  const page = await browser.newPage({ colorScheme: 'light', reducedMotion: 'reduce', ...options });
  await page.route(`${ORIGIN}/**`, (route) => serve(dist, route));
  await page.goto(`${ORIGIN}${path}`);
  return page;
}

const pages = (await readdir(dist, { recursive: true }))
  .filter((file) => file.endsWith('.html'))
  .map((file) => `/${file.replace(/index\.html$/, '')}`);

test('every internal link points at a built file', async () => {
  const page = await open('/');
  for (const path of pages) {
    await page.goto(`${ORIGIN}${path}`);
    const links = await page.$$eval('a[href^="/"]', (anchors) => anchors.map((a) => a.getAttribute('href')!));
    for (const link of links) {
      await assert.doesNotReject(access(join(dist, link.endsWith('/') ? `${link}index.html` : link)), `${path} links to ${link}`);
    }
  }
});

test('picking a skill follows it through the ribbon and the roles, and Escape clears it', async () => {
  const page = await open('/');
  const skill = page.locator('[data-skill="PostgreSQL"]');
  const used = (await skill.getAttribute('data-jobs'))!.split(' ');
  const jobs = (selector: string) => page.locator(selector).evaluateAll((nodes) => nodes.map((node) => (node as HTMLElement).dataset.job!));
  const unused = (await jobs('.node')).filter((job) => !used.includes(job));

  await skill.click();
  assert.equal(await skill.getAttribute('aria-pressed'), 'true');
  assert.ok(unused.length > 0);
  assert.deepEqual(await jobs('.node.is-dimmed'), unused);
  assert.equal(await page.locator('.ribbon path.is-traced').count(), used.length);

  await page.keyboard.press('Escape');
  assert.equal(await page.locator('.is-dimmed, .is-traced').count(), 0);
  assert.equal(await skill.getAttribute('aria-pressed'), 'false');
});

test('nothing on the page has a transition for visitors who asked for less motion', async () => {
  const page = await open('/');
  const durations = await page.$$eval('body, body *', (all) => [...new Set(all.map((element) => getComputedStyle(element).transitionDuration))]);
  assert.deepEqual(durations, ['0s']);
});

test('the theme follows the OS until the visitor picks one', async () => {
  const page = await open('/', { colorScheme: 'dark' });
  const theme = () => page.evaluate(() => document.documentElement.dataset.theme);
  const themeColor = () => page.locator('meta[name="theme-color"]').getAttribute('content');

  assert.equal(await theme(), 'dark');
  const darkColor = await themeColor();

  await page.emulateMedia({ colorScheme: 'light' });
  await page.waitForFunction(() => document.documentElement.dataset.theme === 'light');
  assert.notEqual(await themeColor(), darkColor);

  await page.click('#theme-toggle');
  assert.equal(await theme(), 'dark');
  assert.equal(await themeColor(), darkColor);

  await page.reload();
  assert.equal(await theme(), 'dark');
});

test('a page printed from the dark theme is dark text on white, without the site chrome or artwork', async () => {
  const page = await open('/', { colorScheme: 'dark' });
  await page.emulateMedia({ media: 'print' });
  await page.waitForFunction(() => matchMedia('print').matches);

  const [background, text] = await page.evaluate(() => {
    const context = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
    const { backgroundColor, color } = getComputedStyle(document.body);
    return [backgroundColor, color].map((value) => {
      context.fillStyle = value;
      context.fillRect(0, 0, 1, 1);
      return context.getImageData(0, 0, 1, 1).data[0];
    });
  });
  assert.equal(background, 255);
  assert.ok(text < 80, `text is too light to print: ${text}`);
  assert.equal(await page.locator('.navbar, .ribbon').filter({ visible: true }).count(), 0);
});

for (const colorScheme of ['light', 'dark'] as const) {
  test(`no page has an accessibility violation in the ${colorScheme} theme`, async () => {
    const page = await open('/', { colorScheme });
    const audit = async (label: string) => {
      await page.evaluate(axe.source);
      const { violations } = await page.evaluate(() => window.axe.run());
      assert.deepEqual(violations.map(({ id, nodes }) => `${id}: ${nodes[0].html}`), [], label);
    };

    await page.click('[data-skill="PostgreSQL"]');
    await audit('/ with a skill picked');
    for (const path of pages) {
      await page.goto(`${ORIGIN}${path}`);
      await audit(path);
    }
  });
}

test('no page scrolls sideways on a phone', async () => {
  const page = await open('/', { viewport: { width: 390, height: 844 } });
  const devtools = await page.context().newCDPSession(page);
  for (const path of pages) {
    await page.goto(`${ORIGIN}${path}`);
    const { cssContentSize } = await devtools.send('Page.getLayoutMetrics');
    assert.equal(cssContentSize.width, 390, path);
  }
});

test('Spanish text on the English page is marked as Spanish', async () => {
  const page = await open('/');
  assert.equal(await page.getByText('Análisis y Desarrollo').locator('xpath=ancestor-or-self::*[@lang][1]').getAttribute('lang'), 'es');
});

test('each role is a heading whose link is named after the role alone', async () => {
  const page = await open('/');
  const roles = page.locator('.node').getByRole('heading', { level: 3 }).getByRole('link');
  assert.equal(await roles.count(), (await readdir(join(dist, 'jobs'))).length);
  assert.doesNotMatch((await roles.allTextContents()).join(), /\d{4}/, 'dates leaked into a link name');
});

test('job pages link to the roles on both sides of them', async () => {
  const page = await open('/');
  const roles = await page.locator('.role a').evaluateAll((links) => links.map((link) => link.getAttribute('href')!));
  for (const [index, role] of roles.entries()) {
    await page.goto(`${ORIGIN}${role}`);
    const neighbours = await page.getByRole('navigation', { name: 'Other roles' }).getByRole('link').evaluateAll((links) => links.map((link) => link.getAttribute('href')));
    assert.deepEqual(neighbours, [roles[index + 1], roles[index - 1]].filter(Boolean));
  }
});
