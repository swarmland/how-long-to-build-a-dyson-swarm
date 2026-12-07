import assert from 'node:assert/strict';
import { replacementTimeline } from '../site/collector-replacement.js';

export async function checkCollectorReplacement(page, address) {
  await page.goto(address);
  await page.reload();
  const panel = page.locator('#collector-replacement');
  await panel.locator('summary').click();
  const rate = panel.getByRole('slider', { name: 'Annual collector loss' });
  const status = panel.locator('#replacement-status');
  await status.filter({ hasText: /Mercury depletion in year 444/ }).waitFor({ state: 'visible' });
  assert.match(await status.textContent(), /first reaches the target in year 404/);
  assert.equal(await rate.inputValue(), '0.5');
  assert.equal(await panel.locator('#collector-loss-value').textContent(), '0.5% per year');
  assert.equal(await panel.getByRole('link', { name: 'NASA P6 degradation measurements' }).getAttribute('href'),
    'https://ntrs.nasa.gov/citations/20030068268');

  const inspect = panel.getByRole('spinbutton', { name: 'Inspect replacement year' });
  assert.equal(await inspect.inputValue(), '444');
  const read = key => panel.locator('[data-replacement-value="' + key + '"]').textContent();
  const value = async key => Number((await read(key)).split(' = ').at(-1).split(' ')[0]);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const baseline = replacementTimeline({}, { operatingYears: 100 });
  const row = baseline.years[444];
  close(await value('loss'), row.lostArea);
  close(await value('need'), row.replacementNeedKg);
  close(await value('replacement'), row.replacementKg);
  close(await value('expansion'), row.expansionKg);
  close(await value('active'), row.activeArea);
  assert.match(await read('film'), /kg\/m²$/);
  assert.match(await read('coverage'), /% effective coverage.*% gross coverage/);

  await rate.fill('0');
  assert.equal(await value('replacement'), 0);
  assert.equal(await value('loss'), 0);
  assert.match(await status.textContent(), /first reaches the target in year 403/);
  assert.equal(await value('active'), row.grossArea);

  await rate.fill('10');
  await inspect.fill('445');
  const degraded = replacementTimeline({}, { lossPercent: 10, operatingYears: 100 });
  const later = degraded.years[445];
  assert.equal(await value('replacement'), 0);
  assert.equal(await value('expansion'), 0);
  close(await value('need'), later.replacementNeedKg);
  close(await value('active'), later.activeArea);
  await page.locator('#efficiency').fill('0');
  assert.equal(await value('active'), 0);
  assert.match(await status.textContent(), /stays below the target/);
}
