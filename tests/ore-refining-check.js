import assert from 'node:assert/strict';
import { oreRefiningTimeline } from '../site/ore-refining.js';

export async function checkOreRefining(page, address) {
  await page.goto(address);
  await page.reload();
  await page.locator('#process-flows > summary').click();
  const panel = page.locator('#ore-refining');
  await panel.locator('summary').click();
  const status = panel.locator('#ore-status');
  await status.filter({ hasText: /first reaches the target in year 441/ }).waitFor({ state: 'visible' });
  const rate = panel.getByRole('slider', { name: 'Usable ore fraction' });
  const graph = panel.getByRole('img', { name: 'Selected-year ore refining and delivery mass flows' });
  assert.equal(await rate.inputValue(), '7.1');
  assert.equal(await panel.locator('#usable-ore-value').textContent(), '7.1% by mass');
  assert.equal(await panel.getByRole('link').getAttribute('href'), 'https://doi.org/10.1029/2012JE004178');
  assert.equal(await graph.locator('path').count(), 4);

  const value = async key => Number((await panel.locator('[data-flow-value="' + key + '"]').textContent()).split(' ')[0]);
  const reference = oreRefiningTimeline();
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  for (const [key, mass] of Object.entries(reference.years[444].annual)) close(await value(key), mass);
  assert.match(await panel.locator('#ore-coverage').textContent(), /Year 444.*cumulative collector coverage/);

  await page.locator('#flow-year-number').fill('1');
  assert.match(await panel.locator('#ore-coverage').textContent(), /Year 1 ·/);
  for (const [key, mass] of Object.entries(reference.years[1].annual)) close(await value(key), mass);

  await rate.fill('0');
  assert.equal(await graph.locator('path').count(), 1);
  assert.equal(await value('harvested'), await value('slag'));
  assert.equal(await value('delivered'), 0);
  assert.match(await status.textContent(), /stays below the target/);

  await rate.fill('100');
  assert.equal(await graph.locator('path').count(), 3);
  assert.equal(await value('slag'), 0);
  assert.equal(await value('refined'), await value('harvested'));
  assert.match(await status.textContent(), /first reaches the target in year 403/);

  await page.locator('#efficiency').fill('0');
  assert.equal(await value('refined'), await value('undelivered'));
  assert.equal(await value('delivered'), 0);
  assert.match(await status.textContent(), /stays below the target/);
}
