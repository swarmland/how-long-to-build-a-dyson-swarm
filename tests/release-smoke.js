import { checkOreRefining } from './ore-refining-check.js';
import { checkCollectorReplacement } from './collector-replacement-check.js';
import { checkEnergyReturn } from './energy-return-check.js';
import { checkGoalSeek } from './goal-seek-check.js';
import { checkSnapshots } from './snapshot-check.js';
import { checkEquationAudit } from './equation-audit-check.js';
import { checkShellGeometry } from './shell-geometry-check.js';
import { checkProcessFlows } from './process-flow-check.js';
import { checkBottlenecks } from './bottleneck-check.js';
import { checkHeatmap } from './heatmap-check.js';
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import { chromium, firefox } from 'playwright';

const address = process.argv[2];
const browser = await chromium.launch();
try {
  const page = await browser.newPage();
  const errors = [];
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
  for (const [query, expected] of [['', '403 years'], ['?doubling=20&efficiency=30&thickness=200', '826 years']]) {
    await page.goto(address + query);
    await page.waitForFunction(value => document.querySelector('#result')?.textContent === value, expected);
    await page.getByText('Year-by-year results', {exact:true}).click();
    await page.locator('tbody tr').first().waitFor({state:'visible'});
    assert.ok(await page.locator('tbody tr').count() > 1);
  }
  const phone = await browser.newPage({
    viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
  });
  phone.on('pageerror', error => errors.push(error.message));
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
  const portraitWidth = await phone.locator('#swarm-chart').evaluate(c => c.width);
  await phone.setViewportSize({ width: 640, height: 320 });
  await phone.waitForFunction(oldWidth => {
    const canvas = document.querySelector('#swarm-chart');
    const rect = canvas.getBoundingClientRect();
    return canvas.width !== oldWidth && canvas.width === Math.round(rect.width * devicePixelRatio) &&
      canvas.height === Math.round(rect.height * devicePixelRatio);
  }, portraitWidth);
  await fitsViewport(640);
  assert.equal(await phone.locator('#result').textContent(), '826 years');
  assert.equal(await phone.getByLabel('Inspect year').inputValue(), '400');
  assert.equal(await phone.locator('#year-values').textContent(), readout);
  await checkLocalFile(browser, errors);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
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
  await page.locator('#efficiency').fill('0');
  assert.equal(await page.locator('#result').textContent(), 'Unreachable');
  await inspectOutcome('Inspect depletion year', 868);
  await page.getByText('Physical assumptions', { exact: true }).click();
  await page.locator('#usableMass').fill('20');
  await page.locator('#radius').fill('100000');
  await page.reload();
  const settings = new URLSearchParams(new URL(page.url()).hash.slice(1));
  assert.equal(settings.get('usableMass'), '20');
  assert.equal(settings.get('radius'), '100000');
  assert.equal(await page.locator('#usableMass').inputValue(), '20');
  assert.equal(await page.locator('#radius').inputValue(), '100000');
  assert.match(await page.locator('#summary').textContent(), /Available Mercury material/);
  await page.getByText('Edit Scenario B', { exact: true }).click();
  await page.locator('#b-doubling').fill('1');
  await page.locator('#b-efficiency').fill('0');
  await page.getByLabel('Inspect year').fill('100');
  await page.reload();
  assert.equal(await page.locator('#b-doubling').inputValue(), '1');
  assert.equal(await page.locator('#b-efficiency').inputValue(), '0');
  assert.equal(await page.getByLabel('Inspect year').inputValue(), '100');
  assert.match(await page.locator('#scenario-b-year').textContent(), /At depletion \(year 48\)/);
  await page.getByText('Year-by-year results', { exact: true }).click();
  const event = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download comparison (CSV)' }).click();
  const download = await event;
  const [, ...rows] = (await readFile(await download.path(), 'utf8')).trimEnd().split(/\r?\n/);
  assert.equal(download.suggestedFilename(), 'mercury-swarm-comparison.csv');
  assert.ok(rows[0].startsWith('A,0,'));
  assert.ok(rows.at(-1).startsWith('B,48,'));
  await checkSharedPresets(page, browser, file);
  await checkHeatmap(page, file);
  await checkBottlenecks(page, file);
  await checkProcessFlows(page, file);
  await checkShellGeometry(page, file);
  await checkEquationAudit(page, file);
  await page.getByLabel('Scenario A preset').selectOption('baseline');
  const sensitivity = page.locator('#sensitivity');
  await sensitivity.getByText('Completion-year sensitivity', { exact: true }).click();
  await sensitivity.locator('li').first().waitFor({ state: 'visible' });
  assert.deepEqual(await sensitivity.locator('li').evaluateAll(items => items.map(item => item.dataset.setting)),
    ['doubling', 'radius', 'efficiency', 'thickness', 'seedRate', 'density', 'usableMass']);
  assert.match(await sensitivity.locator('li').first().textContent(), /−78 years/);
  await page.locator('#thickness').fill('1741');
  assert.equal(await sensitivity.locator('li').first().getAttribute('data-setting'), 'radius');
  assert.match(await sensitivity.locator('li').first().textContent(), /Year 438.*Unreachable/);
  await page.getByLabel('Scenario A preset').selectOption('baseline');
  const panel = page.locator('#monte-carlo');
  await panel.getByText('Monte Carlo uncertainty', { exact: true }).click();
  const spread = panel.getByLabel('Uncertainty spread (%)');
  const seed = panel.getByLabel('Random seed');
  await spread.fill('0');
  await spread.press('Tab');
  assert.match(await panel.locator('#mc-completion').textContent(), /P10 403 · P50 403 · P90 403/);
  await spread.fill('20');
  await spread.press('Tab');
  await seed.fill('42');
  await seed.press('Tab');
  await page.locator('#thickness').fill('1740');
  const text = await panel.locator('#mc-completion').textContent();
  assert.match(text, /95 of 256.*P10 396 · P50 unreachable · P90 unreachable/);
  await panel.getByLabel('Inspect coverage year').fill('533');
  const pixels = await panel.locator('#mc-chart').evaluate(canvas => canvas.toDataURL());
  const fresh = await browser.newPage({ offline: true });
  try {
    await fresh.goto(file + new URL(page.url()).hash);
    assert.equal(await fresh.getByLabel('Random seed').inputValue(), '42');
    assert.equal(await fresh.getByLabel('Uncertainty spread (%)').inputValue(), '20');
    assert.equal(await fresh.locator('#mc-completion').textContent(), text);
    assert.equal(await fresh.locator('#mc-chart').evaluate(canvas => canvas.toDataURL()), pixels);
    await fresh.getByText('Customize sampling bounds', { exact: true }).click();
    await fresh.locator('#mc-efficiency-low').fill('0');
    await fresh.locator('#mc-efficiency-high').fill('0');
    await fresh.getByRole('button', { name: 'Apply bounds' }).click();
    const bounded = await fresh.locator('#mc-completion').textContent();
    assert.match(bounded, /0 of 256.*P10 unreachable · P50 unreachable · P90 unreachable/);
    await fresh.reload();
    assert.equal(await fresh.locator('#mc-efficiency-low').inputValue(), '0');
    assert.equal(await fresh.locator('#mc-efficiency-high').inputValue(), '0');
    assert.equal(await fresh.locator('#mc-completion').textContent(), bounded);
    const downloadEvent = fresh.waitForEvent('download');
    await fresh.getByRole('button', { name: 'Download Monte Carlo data (CSV)' }).click();
    const download = await downloadEvent;
    assert.equal(download.suggestedFilename(), 'mercury-swarm-monte-carlo.csv');
    const [heading, first] = (await readFile(await download.path(), 'utf8')).split(/\r?\n/);
    const exported = Object.fromEntries(heading.split(',').map((key, index) => [key, first.split(',')[index]]));
    assert.equal(exported.completion_p90_year, 'unreachable');
    assert.equal(exported.reachable_count, '0');
    assert.equal(exported.seed, '42');
    assert.equal(exported.delivery_percent_min, '0');
    assert.equal(exported.delivery_percent_max, '0');
    const diagnostics = fresh.locator('#mc-diagnostics');
    await diagnostics.getByText('Completion histogram and driver ranking', { exact: true }).click();
    assert.equal(await diagnostics.locator('#mc-histogram li').count(), 1);
    assert.match(await diagnostics.locator('#mc-histogram li').textContent(), /Unreachable.*256/);
    assert.equal(await diagnostics.locator('#mc-drivers li').filter({ hasText: 'Unavailable' }).count(), 7);
    for (const [button, filename, prefix] of [
      ['Download completion histogram (CSV)', 'mercury-swarm-completion-histogram.csv', 'unreachable,,,256,42,'],
      ['Download driver ranking (CSV)', 'mercury-swarm-completion-drivers.csv', 'doubling,1,unavailable,42,']
    ]) {
      const watch = fresh.waitForEvent('download');
      await diagnostics.getByRole('button', { name: button }).click();
      const report = await watch;
      assert.equal(report.suggestedFilename(), filename);
      const [, row] = (await readFile(await report.path(), 'utf8')).split(/\r?\n/);
      assert.ok(row.startsWith(prefix));
    }
  } finally {
    await fresh.close();
  }
  await checkSnapshots(page, file);
  await checkGoalSeek(page, file);
  await checkEnergyReturn(page, file);
  await checkCollectorReplacement(page, file);
  await checkOreRefining(page, file);
}

async function checkSharedPresets(page, browser, file) {
  await page.goto(file);
  await page.reload();
  await page.getByLabel('Scenario A preset').selectOption('slow');
  await page.getByText('Edit Scenario B', { exact: true }).click();
  await page.getByLabel('Scenario B preset').selectOption('budget');
  await page.locator('#scenario-pair').waitFor({ state: 'visible' });
  await page.getByLabel('Inspect year').fill('500');
  const readouts = ['#scenario-a-year', '#scenario-b-year'];
  const inspected = await Promise.all(readouts.map(id => page.locator(id).textContent()));
  const chart = await page.locator('#swarm-chart').evaluate(canvas => canvas.toDataURL());
  const fragment = new URL(page.url()).hash;
  const fresh = await browser.newPage({ offline: true });
  try {
    await fresh.goto(file + fragment);
    assert.equal(await fresh.getByLabel('Scenario A preset').inputValue(), 'slow');
    assert.equal(await fresh.getByLabel('Scenario B preset').inputValue(), 'budget');
    assert.equal(await fresh.getByLabel('Inspect year').inputValue(), '500');
    assert.equal(await fresh.locator('#scenario-a-result').textContent(), 'Target reached in year 826 · Depleted in year 868');
    assert.equal(await fresh.locator('#scenario-b-result').textContent(), 'Target unreachable · Depleted in year 444');
    assert.deepEqual(await Promise.all(readouts.map(id => fresh.locator(id).textContent())), inspected);
    assert.equal(await fresh.locator('#swarm-chart').evaluate(canvas => canvas.toDataURL()), chart);
    await fresh.getByText('Year-by-year results', { exact: true }).click();
    const event = fresh.waitForEvent('download');
    await fresh.getByRole('button', { name: 'Download comparison (CSV)' }).click();
    const download = await event;
    const [, ...rows] = (await readFile(await download.path(), 'utf8')).trimEnd().split(/\r?\n/);
    assert.equal(rows.length, 869 + 445);
    const a = rows[500].split(',');
    const b = rows.at(-1).split(',');
    assert.deepEqual([a[0], a[1], ...a.slice(5)], ['A', '500', '20', '30', '200', '1000', '100', '2700', '57909']);
    assert.deepEqual([b[0], b[1], ...b.slice(5)], ['B', '444', '10', '50', '1452', '1000', '100', '2700', '57909']);
    for (const [index, row] of [a, b].entries()) {
      const [harvested, launched, area] = row.slice(2, 5).map(Number);
      const prefix = index ? 'At depletion (year 444) · ' : '';
      assert.equal(inspected[index], prefix + harvested.toExponential(4) + ' kg harvested · ' +
        launched.toExponential(4) + ' kg launched · ' + (area / 1e6).toExponential(4) + ' km² of collectors');
    }
  } finally {
    await fresh.close();
  }
}

const firefoxBrowser = await firefox.launch();
try {
  const errors = [];
  await checkLocalFile(firefoxBrowser, errors);
  assert.deepEqual(errors, []);
} finally {
  await firefoxBrowser.close();
}
