import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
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
  assert.equal(await panel.getByRole('link', { name: 'MESSENGER surface composition, Table 4' }).getAttribute('href'), 'https://doi.org/10.1029/2012JE004178');
  const budget = panel.locator('#slag-propellant');
  const recovery = budget.getByRole('slider', { name: 'Recoverable slag fraction' });
  const budgetGraph = budget.getByRole('img', { name: 'Selected-year refining and propellant mass flows' });
  const budgetValue = async key => parseFloat(await budget.locator('[data-slag-mass="' + key + '"]').textContent());
  assert.equal(await recovery.inputValue(), '0');
  assert.equal(await budgetValue('propellant'), 0);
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

  await page.locator('#efficiency').fill('60');
  await rate.fill('50');
  await page.getByText('Physical assumptions', { exact: true }).click();
  await page.locator('#usableMass').fill('50');
  await page.getByRole('slider', { name: 'Orbital plane-change angle' }).fill('12');
  await page.getByRole('slider', { name: 'Specific impulse (Isp)' }).fill('2000');
  await page.getByRole('slider', { name: 'Flow year' }).press('End');
  const initialYear = await page.locator('#flow-year-number').inputValue();
  assert.equal(await budgetValue('delivered'), 0);
  assert.equal(await budgetValue('propellant'), 0);
  assert.match(await budget.locator('#slag-propellant-status').textContent(), /stays below the target/);

  const flow = page.locator('#process-flows');
  const audit = flow.locator('#equation-audit');
  await audit.locator('summary').click();
  await recovery.fill('5');
  const boundDelivery = await budgetValue('delivered');
  assert.ok(boundDelivery > 0 && boundDelivery < await value('delivered'));
  const usedPropellant = await budgetValue('propellant');
  assert.ok(usedPropellant > 0);
  close(boundDelivery + await budgetValue('undelivered') + usedPropellant +
    await budgetValue('residualSlag'), await budgetValue('harvested'));
  assert.equal(await budgetGraph.locator('path').count(), 6);
  assert.equal(await page.locator('#flow-year-number').inputValue(), initialYear);
  const result = key => audit.locator('[data-equation-result="' + key + '"]');
  close(parseFloat(await result('slagBudgetDelivered').textContent()), boundDelivery);
  close(parseFloat(await result('slagBudgetUsed').textContent()), usedPropellant);
  close(parseFloat(await result('slagCumulativePartition').textContent()), 1.6505e23);
  const event = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const report = await readFile(await (await event).path(), 'utf8');
  assert.match(report, /Recoverable slag fraction \| 5 \| %/);
  assert.match(report, /MESSENGER feedstock proxy/);
  for (const key of ['slagBudgetDelivered', 'slagBudgetUsed', 'slagCumulativePartition']) {
    assert.ok(report.includes(await result(key).locator('..').textContent()));
  }
  await recovery.fill('100');
  close(await budgetValue('delivered'), await value('delivered'));
  assert.ok(await budgetValue('delivered') > boundDelivery);

  const capital = panel.locator('#factory-capital');
  const ratio = capital.getByRole('slider', { name: 'Factory capital per annual throughput' });
  const capitalGraph = capital.getByRole('img', { name: 'Selected-year refining and factory capital mass flows' });
  const capitalValue = async key => parseFloat(await capital.locator('[data-capital-mass="' + key + '"]').textContent());
  assert.equal(await ratio.inputValue(), '0.84');
  assert.match(await capital.getByRole('link').getAttribute('href'), /20205008294/);
  await page.locator('#flow-year-number').fill('1');
  await ratio.press('Home');
  assert.equal(await capitalValue('capital'), 0);
  close(await capitalValue('delivered'), await value('delivered'));
  await ratio.fill('0.84');
  const firstRefined = await value('refined');
  const seed = 0.84 * 1e9 * 0.50;
  const target = firstRefined * 0.84;
  close(await capitalValue('capital'), target - seed);
  close(await capitalValue('delivered'), (firstRefined - (target - seed)) * 0.60);
  close(parseFloat(await result('factoryCapitalInstalled').textContent()), target);
  assert.equal(await capitalGraph.locator('path').count(), 5);

  await ratio.press('End');
  assert.equal(await ratio.inputValue(), '100');
  close(await capitalValue('capital'), firstRefined);
  assert.equal(await capitalValue('delivered'), 0);
  assert.ok(parseFloat(await result('factoryCapitalUnfunded').textContent()) > 0);
  close(await capitalValue('capital') + await capitalValue('delivered') +
    await capitalValue('undelivered') + await capitalValue('slag'), await capitalValue('harvested'));
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const capEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const capReport = await readFile(await (await capEvent).path(), 'utf8');
  assert.match(capReport, /Factory capital per annual throughput \| 100 \| kg\/\(kg\/yr\)/);
  assert.match(capReport, /NASA factory capital proxy/);
  for (const key of ['factoryCapitalRequired','factoryCapitalInvested','factoryCapitalUnfunded','factoryCapitalCumulative']) {
    assert.ok(capReport.includes(await result(key).locator('..').textContent()));
  }
}
