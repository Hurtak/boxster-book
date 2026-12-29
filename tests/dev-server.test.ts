import assert from 'node:assert/strict';
import { mkdtemp, readFile, rm } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { chromium, type Browser } from 'playwright-core';
import { createServer, type Plugin, type ViteDevServer } from 'vite-plus';
import { test } from 'vite-plus/test';
import { root } from '../scripts/build';
import { plainModels } from './plain-models';

// A development server with its own dependency cache, so no earlier run warms it.
async function withServer(run: (url: string, browser: Browser) => Promise<void>, plugins: Plugin[] = []) {
  const cacheDir = await mkdtemp(join(tmpdir(), 'boxster-dev-cache-'));
  let server: ViteDevServer | undefined;
  let browser: Browser | undefined;
  try {
    server = await createServer({
      configFile: join(root, 'vite.config.ts'),
      mode: 'development',
      define: { 'process.env.NODE_ENV': JSON.stringify('development') },
      cacheDir,
      plugins,
      server: { port: 0 },
    });
    await server.listen();
    browser = await chromium.launch({
      ...(process.env.BROWSER_EXECUTABLE_PATH
        ? { executablePath: process.env.BROWSER_EXECUTABLE_PATH }
        : { channel: 'chrome' }),
      headless: true,
      args: ['--enable-unsafe-swiftshader'],
    });
    await run(server.resolvedUrls!.local[0], browser);
  } finally {
    await browser?.close();
    await server?.close();
    await rm(cacheDir, { recursive: true, force: true });
  }
}

test('a cold Vite+ development server hydrates once and loads car diagrams without React errors', async () => {
  await withServer(async (url, browser) => {
    for (const width of [390, 1440]) {
      const page = await browser.newPage({ viewport: { width, height: 900 } });
      try {
        const errors: string[] = [];
        page.on('pageerror', (error) => errors.push(error.message));
        page.on('console', (message) => {
          if (message.type() === 'error') errors.push(message.text());
        });
        await plainModels(page);
        await page.goto(url);
        await page.locator('html.reader-enhanced:not([data-reader-pending])').waitFor();
        assert.equal(await page.locator('#title').isVisible(), true);
        const chapter = await page.locator('section.level2:has([data-diagram="roof-explorer"])').getAttribute('id');
        assert.ok(chapter);
        await page.evaluate((id) => {
          location.hash = id;
        }, chapter);
        const figure = page.locator('[data-diagram="roof-explorer"]');
        await figure.waitFor({ state: 'visible' });
        await figure.scrollIntoViewIfNeeded();
        await page.locator('[data-diagram="roof-explorer"].diagram-ready').waitFor();
        assert.equal(await figure.locator('canvas').count(), 1);
        await figure.getByRole('slider', { name: 'Explore the assembly', exact: true }).press('End');
        assert.equal(await figure.locator('.assembly-current h5').innerText(), 'Exploded');
        assert.ok(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth + 1));
        assert.deepEqual(errors, [], `Browser errors at ${width}px`);
        for (const fragment of ['brakes/sources/hardware', 'manual-transmission/references/ratios/2']) {
          let release!: () => void;
          const entry = new Promise<void>((resolve) => {
            release = resolve;
          });
          await page.route(
            '**/src/entry-client.tsx',
            async (route) => {
              await entry;
              await route.continue();
            },
            { times: 1 },
          );
          try {
            await page.goto(url + '#' + fragment, { waitUntil: 'commit' });
            // Native fragment navigation can open a disclosure before React runs.
            await page.waitForFunction((id) => document.getElementById(id)?.closest('details')?.open, fragment);
          } finally {
            release();
          }
          await page.waitForFunction(
            (id) => !document.documentElement.hasAttribute('data-reader-pending') && document.activeElement?.id === id,
            fragment,
          );
          assert.ok(await page.locator(`[id="${fragment}"]`).evaluate((node) => node.closest('details')?.open));
          assert.deepEqual(errors, [], `Direct disclosure link ${fragment} at ${width}px`);
        }
      } finally {
        await page.close();
      }
    }
  });
});

// Six of the models need the whole car, which takes the publishing machine about 20 seconds each time.
test('the model workbench builds every model from its source without errors', { timeout: 300_000 }, async () => {
  await withServer(async (url, browser) => {
    const page = await browser.newPage({ viewport: { width: 600, height: 400 } });
    const errors: string[] = [];
    page.on('pageerror', (error) => errors.push(error.message));
    page.on('console', (message) => {
      if (message.type() === 'error') errors.push(message.text());
    });
    await page.goto(url + 'workbench/');
    await page.waitForFunction(() => 'workbench' in window);
    const items = await page.evaluate(async () => {
      await window.workbench.ready();
      return window.workbench.items;
    });
    for (const id of ['car', 'wheel-front', 'roof-explorer', 'brake-explorer']) assert.ok(items.includes(id), id);
    assert.equal(items.filter((id) => id.endsWith('-explorer')).length, 15, 'Every component tour is listed');
    for (const id of items) {
      const shown = await page.evaluate(async (item) => {
        await window.workbench.set({ item });
        await window.workbench.ready();
        const status = document.querySelector('#status')!;
        const parts = document.querySelector('.parts')!.textContent;
        return { state: status.getAttribute('data-state'), text: status.textContent, parts };
      }, id);
      assert.equal(shown.state, 'ready', `${id}: ${shown.text}`);
      assert.match(shown.text, /[1-9][\d,]* triangles/, id);
      if (id === 'fluids-explorer')
        assert.match(shown.parts, /exhaust-outlets/, "The exhaust tour shows the car's own tailpipe, as in the book");
    }
    assert.deepEqual(errors, []);
  });
});

test('the model workbench keeps what it shows when a source or a choice is wrong', async () => {
  const source = join(root, 'interactive/models/boxster/plate.ts');
  let edit = (code: string) => code;
  let server: ViteDevServer;
  // Edits the source in the server's memory, so that the file and other tests are left alone.
  const editor: Plugin = {
    name: 'editor',
    enforce: 'pre',
    configureServer(started) {
      server = started;
    },
    transform: (code, id) => (id.split('?')[0] === source ? edit(code) : undefined),
  };
  await withServer(
    async (url, browser) => {
      const page = await browser.newPage({ viewport: { width: 900, height: 600 } });
      const status = page.locator('#status');
      const shown = () =>
        page.evaluate(async () => {
          await window.workbench.ready();
          const { stage, state } = window.workbench;
          const canvases = document.querySelectorAll('#stage canvas:not(#sheet)').length;
          return { view: state.view, triangles: stage.statistics().triangles, canvases };
        });
      await page.goto(url + 'workbench/#item=plate&view=long-gone');
      await status.and(page.locator('[data-state="ready"]')).waitFor();
      const whole = await shown();
      assert.equal(whole.view, 'three-quarter', 'An unknown view in the address gives way to the first one');
      assert.ok(whole.triangles > 100);
      assert.equal(whole.canvases, 1);

      const refused = await page.evaluate(() =>
        window.workbench.set({ view: 'sidee' }).then(
          () => 'accepted',
          (error: Error) => error.message,
        ),
      );
      assert.equal(refused, 'Unknown view "sidee" for plate');
      assert.deepEqual(await shown(), whole);

      const slips: [string, typeof edit, RegExp][] = [
        ['cannot be read', (code) => `${code}\nconst const = 1;`, /plate\.ts/],
        ['fails as it loads', (code) => `${code}\nthrow new Error('slip on loading');`, /slip on loading/],
        ['fails as it builds', (code) => code.replace("'9872010'", "slip('9872010')"), /slip is not defined/],
      ];
      for (const [title, slip, message] of slips) {
        edit = slip;
        server.watcher.emit('change', source);
        await status.and(page.locator('[data-state="error"]')).waitFor();
        assert.match(await status.innerText(), message, `The source ${title}`);
        assert.deepEqual(await shown(), whole, `The model stays while its source ${title}`);
        edit = (code) => code;
        server.watcher.emit('change', source);
        await status.and(page.locator('[data-state="ready"]')).waitFor();
        assert.deepEqual(await shown(), whole);
      }
    },
    [editor],
  );
});

test("the model workbench saves its own pictures and refuses everybody else's", async () => {
  const name = 'saved-by-a-test';
  const file = join(root, '.cache/workbench', `${name}.png`);
  try {
    await withServer(async (url, browser) => {
      const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
      await page.goto(url + 'workbench/#item=plate');
      await page.waitForFunction(() => 'workbench' in window);
      const saved = await page.evaluate(
        (name) => window.workbench.capture(name, { cells: [{ view: 'front' }, { view: 'back' }], width: 320 }),
        name,
      );
      assert.equal(saved, file);
      const picture = await readFile(file);
      assert.equal(picture.readUInt32BE(16), 320, 'The picture is as wide as it was asked for');
      // A local server can be reached from any page that is open in the browser.
      for (const origin of ['null', 'https://elsewhere.example', 'nonsense']) {
        const answer = await fetch(`${url}workbench/captures/${name}.png`, {
          method: 'POST',
          headers: { origin },
          body: picture.subarray(0, 100),
        });
        assert.equal(answer.status, 403, origin);
      }
      assert.deepEqual(await readFile(file), picture);
      assert.equal((await fetch(url + 'workbench/')).status, 200, 'The server lives on');
    });
  } finally {
    await rm(file, { force: true });
  }
});

test(
  "the model workbench draws a model in the book's looks and leaves the reader's choice alone",
  { timeout: 300_000 },
  async () => {
    await withServer(async (url, browser) => {
      const page = await browser.newPage({ viewport: { width: 640, height: 480 } });
      const errors: string[] = [];
      page.on('pageerror', (error) => errors.push(error.message));
      page.on('console', (message) => {
        if (['error', 'warning'].includes(message.type()) && !message.text().includes('GL Driver Message'))
          errors.push(message.text());
      });
      await page.addInitScript(() => localStorage.setItem('boxster-figure-look', 'white'));
      await page.goto(url + 'workbench/');
      await page.waitForFunction(() => 'workbench' in window);
      const opened = await page.evaluate(() => document.documentElement.dataset.figureLook);
      assert.equal(opened, '', 'The workbench opens with the plain model');
      const wear = (look: 'lamps' | 'cel' | '') =>
        page.evaluate(async (look) => {
          await window.workbench.set({ item: 'wheel-front', look });
          await window.workbench.ready();
          return document.querySelector<HTMLElement>('#stage')!.dataset.look;
        }, look);
      assert.equal(await wear(''), undefined);
      assert.equal(await wear('lamps'), 'lamps');
      assert.equal(await wear('cel'), 'cel');
      assert.equal(await wear(''), undefined);
      assert.equal(await page.evaluate(() => localStorage.getItem('boxster-figure-look')), 'white');
      assert.deepEqual(errors, []);
    });
  },
);
