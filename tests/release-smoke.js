import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium, firefox } from 'playwright';

const address = process.argv[2];
async function watchReleaseRequests(page, errors) {
  const base = new URL(address);
  await page.route(/^https?:/, async route => {
    const url = new URL(route.request().url());
    if (url.origin === base.origin && url.pathname.startsWith(base.pathname)) {
      await route.continue();
    } else {
      errors.push('Request outside extracted release: ' + url.href);
      await route.abort();
    }
  });
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
}

async function checkDesktop(browser, errors) {
  const page = await browser.newPage();
  await watchReleaseRequests(page, errors);
  for (const [query, expected] of [['', '403 years'], ['?doubling=20&efficiency=30&thickness=200', '826 years']]) {
    await page.goto(address + query);
    await page.waitForFunction(value => document.querySelector('#result')?.textContent === value, expected);
    await page.getByText('Year-by-year results', {exact:true}).click();
    await page.locator('tbody tr').first().waitFor({state:'visible'});
    assert.ok(await page.locator('tbody tr').count() > 1);
  }
  await page.locator('#efficiency').focus();
  await page.locator('#efficiency').press('Home');
  assert.equal(await page.locator('#result').textContent(), 'Unreachable');
  await page.reload();
  assert.equal(await page.locator('#efficiency').inputValue(), '0');
  assert.equal(await page.locator('#result').textContent(), 'Unreachable');
  // After the static files load, a changed scenario must work even without the local server.
  await page.context().setOffline(true);
  await page.locator('#efficiency').fill('30');
  assert.equal(await page.locator('#result').textContent(), '826 years');
  await page.getByLabel('Inspect year').fill('400');
  await page.getByText('Year-by-year results', {exact:true}).click();
  await page.locator('tbody tr').first().waitFor({state:'visible'});
  const year = page.locator('tbody tr').nth(400);
  const mass = await year.locator('td').nth(1).textContent();
  assert.ok((await page.locator('#year-values').textContent()).includes(mass + ' kg harvested'));

}

async function checkPhone(browser, errors) {
  const phone = await browser.newPage({
    viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
  });
  await watchReleaseRequests(phone, errors);
  await phone.goto(address);
  async function fitsViewport(width) {
    const actual = await phone.evaluate(() => ({
      layout: document.documentElement.clientWidth, content: document.documentElement.scrollWidth
    }));
    assert.equal(actual.layout, width);
    assert.ok(actual.content <= width, 'Document overflow: ' + JSON.stringify(actual));
  }
  await fitsViewport(320);
  for (const [key, value] of [['doubling', '20'], ['efficiency', '30'], ['thickness', '200']]) {
    const slider = phone.locator('#' + key);
    await slider.tap();
    assert.ok(Number(await slider.inputValue()) > 0);
    const entry = slider.locator('..').locator('input[type=number]');
    await entry.fill(value);
    assert.equal(await slider.inputValue(), value);
  }
  assert.equal(await phone.locator('#result').textContent(), '826 years');
  await phone.getByLabel('Inspect year').fill('400');
  const readout = await phone.locator('#year-values').textContent();
  await phone.getByText('Year-by-year results', {exact:true}).tap();
  await phone.locator('tbody tr').first().waitFor({state:'visible'});
  await fitsViewport(320);
  const portraitWidth = await phone.locator('canvas').evaluate(c => c.width);
  await phone.setViewportSize({ width: 640, height: 320 });
  await phone.waitForFunction(oldWidth => {
    const canvas = document.querySelector('canvas');
    const rect = canvas.getBoundingClientRect();
    return canvas.width !== oldWidth && canvas.width === Math.round(rect.width * devicePixelRatio) &&
      canvas.height === Math.round(rect.height * devicePixelRatio);
  }, portraitWidth);
  await fitsViewport(640);
  assert.equal(await phone.locator('#result').textContent(), '826 years');
  assert.equal(await phone.getByLabel('Inspect year').inputValue(), '400');
  assert.equal(await phone.locator('#year-values').textContent(), readout);
}

async function checkLocalFile(browser, errors) {
  const page = await browser.newPage({ offline: true });
  const file = pathToFileURL(process.argv[3]).href;
  page.on('pageerror', error => errors.push(error.message));
  page.on('request', request => {
    if (request.url().split('#')[0] !== file && !request.url().startsWith('data:') && !request.url().startsWith('blob:')) {
      errors.push('Single-file preview requested another resource: ' + request.url());
    }
  });
  async function inspectOutcome(label, year) {
    await page.getByRole('button', { name: label }).press('Enter');
    const expected = String(year);
    assert.equal(await page.locator('#inspect-year').inputValue(), expected);
    await page.reload();
    assert.equal(await page.locator('#inspect-year').inputValue(), expected);
    assert.equal(new URLSearchParams(new URL(page.url()).hash.slice(1)).get('year'), expected);
  }
  await page.goto(file);
  await inspectOutcome('Inspect first year at target', 403);
  assert.equal(await page.locator('#result').textContent(), '403 years');
  for (const [key, value] of Object.entries({doubling:20, efficiency:30, thickness:200})) {
    await page.locator('#' + key).fill(String(value));
  }
  await inspectOutcome('Inspect first year at target', 826);
  await page.getByLabel('Inspect year').fill('400');
  const readout = await page.locator('#year-values').textContent();
  assert.ok(readout.includes('kg harvested'));
  await page.reload();
  assert.equal(await page.locator('#result').textContent(), '826 years');
  assert.equal(await page.getByLabel('Inspect year').inputValue(), '400');
  assert.equal(await page.locator('#year-values').textContent(), readout);
  await page.getByText('Year-by-year results', {exact:true}).click();
  const downloadEvent = page.waitForEvent('download');
  await page.getByRole('button', {name:'Download annual data (CSV)'}).click();
  const download = await downloadEvent;
  assert.equal(download.suggestedFilename(), 'mercury-swarm.csv');
  const csv = await readFile(await download.path(), 'utf8');
  const [header, ...rows] = csv.trimEnd().split(/\r?\n/);
  assert.equal(header, 'year,harvested_kg,launched_kg,collector_area_m2,doubling_years,delivery_percent,thickness_um');
  assert.equal(rows.length, 869);
  const sample = rows[400].split(',').map(Number);
  assert.deepEqual([sample[0], ...sample.slice(4)], [400, 20, 30, 200]);
  assert.equal(await page.locator('tbody tr').nth(400).locator('td').nth(1).textContent(),
    sample[1].toExponential(4));
  const final = rows.at(-1).split(',').map(Number);
  assert.equal(final[0], 868);
  assert.equal(final[1], 3.301e23);
  await page.locator('#efficiency').fill('0');
  assert.equal(await page.locator('#result').textContent(), 'Unreachable');
  await inspectOutcome('Inspect depletion year', 868);

}

for (const engine of [chromium, firefox]) {
  const browser = await engine.launch();
  try {
    const errors = [];
    await checkDesktop(browser, errors);
    await checkLocalFile(browser, errors);
    if (engine === chromium) await checkPhone(browser, errors);
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'release checks passed');
  } finally {
    await browser.close();
  }
}
