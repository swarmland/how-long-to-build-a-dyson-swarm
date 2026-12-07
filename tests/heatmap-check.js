import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkHeatmap(page, address) {
  const offline = address.startsWith('file:');
  const state = url => new URLSearchParams(offline ? new URL(url).hash.slice(1) : new URL(url).search);
  const panel = page.locator('#parameter-grid');
  const apply = panel.getByRole('button', { name: 'Apply sweep' });
  const table = panel.getByRole('table', { name: 'Years to reach the collector target' });
  const cells = () => table.getByRole('cell').allTextContents();

  await page.goto(address);
  await panel.getByText('Two-input completion heatmap', { exact: true }).click();
  assert.equal(await panel.locator('#grid-x option').count(), 7);
  assert.equal(await panel.locator('#grid-y option').count(), 7);
  await table.getByRole('cell').first().waitFor({ state: 'visible' });
  assert.equal((await cells()).length, 81);

  await page.locator('#doubling').fill('11');
  await panel.locator('#grid-y').selectOption('doubling');
  const before = await cells();
  await apply.click();
  assert.equal(await panel.getByRole('alert').textContent(), 'Choose two different inputs.');
  assert.deepEqual(await cells(), before);

  await panel.locator('#grid-x').selectOption('thickness');
  await panel.locator('#grid-y').selectOption('efficiency');
  for (const [id, value] of [
    ['grid-x-min', '1740'], ['grid-x-max', '1741'], ['grid-y-min', '59'], ['grid-y-max', '60'], ['grid-points', '2']
  ]) {
    await panel.locator('#' + id).fill(value);
  }
  await apply.click();
  const expected = ['Unreachable', 'Unreachable', '487', 'Unreachable'];
  assert.deepEqual(await cells(), expected);
  assert.deepEqual(await table.getByRole('rowheader').allTextContents(), ['59', '60']);
  assert.deepEqual((await table.getByRole('columnheader').allTextContents()).slice(1), ['1740', '1741']);
  assert.match(await panel.getByRole('status').textContent(), /1 of 4 cells reach the target/);
  assert.equal(await table.locator('td.grid-unreachable').count(), 3);

  const shared = page.url();
  const params = state(shared);
  assert.equal(params.get('doubling'), '11');
  assert.equal(params.get('grid'), '1');
  assert.equal(params.get('grid-x'), 'thickness');
  assert.equal(params.get('grid-y-min'), '59');
  assert.equal(params.get('grid-points'), '2');
  await page.goto(address);
  await page.goto(shared);
  await page.reload();
  await table.waitFor({ state: 'visible' });
  assert.equal(await page.locator('#doubling').inputValue(), '11');
  assert.equal(await panel.locator('#grid-x').inputValue(), 'thickness');
  assert.equal(await panel.locator('#grid-y').inputValue(), 'efficiency');
  assert.equal(await panel.locator('#grid-y-min').inputValue(), '59');
  assert.deepEqual(await cells(), expected);

  const event = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download heatmap data (CSV)' }).click();
  const download = await event;
  assert.equal(download.suggestedFilename(), 'mercury-swarm-parameter-grid.csv');
  const [heading, ...records] = (await readFile(await download.path(), 'utf8')).trimEnd().split(/\r?\n/);
  assert.equal(heading, 'horizontal_input,vertical_input,doubling_years,delivery_percent,thickness_um,' +
    'initial_harvest_million_kg_per_year,usable_mercury_percent,density_kg_per_m3,orbital_radius_thousand_km,completion_year');
  assert.deepEqual(records, [
    'thickness,efficiency,11,59,1740,1000,100,2700,57909,unreachable',
    'thickness,efficiency,11,59,1741,1000,100,2700,57909,unreachable',
    'thickness,efficiency,11,60,1740,1000,100,2700,57909,487',
    'thickness,efficiency,11,60,1741,1000,100,2700,57909,unreachable'
  ]);
}
