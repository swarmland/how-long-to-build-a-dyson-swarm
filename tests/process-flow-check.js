import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

export async function checkProcessFlows(page, address) {
  await page.goto(address);
  await page.reload();
  const panel = page.locator('#process-flows');
  await panel.getByText('Yearly mass and energy flows', { exact: true }).click();
  const mass = panel.locator('#flow-mass');
  const energy = panel.locator('#flow-energy');
  const scrubber = panel.getByRole('slider', { name: 'Flow year' });
  const exactYear = panel.getByRole('spinbutton', { name: 'Exact flow year' });
  const mining = panel.getByRole('spinbutton', { name: 'Mining intensity (J/kg)' });
  const delivery = panel.getByRole('spinbutton', { name: 'Delivery intensity (J/kg)' });
  const status = panel.locator('#flow-status');
  const beam = panel.getByRole('slider', { name: 'Received beamed power' });
  const powerStatus = panel.locator('#mercury-power-status');
  const powerEnergy = panel.locator('#mercury-power-energy');
  const powerShortfall = panel.locator('#mercury-power-shortfall');
  const value = (group, key) => group.locator('[data-flow-value="' + key + '"]');
  const quantity = async (group, key, unit) => {
    const [number, actualUnit] = (await value(group, key).textContent()).split(' ');
    assert.equal(actualUnit, unit);
    return Number(number);
  };
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  await value(mass, 'potential').filter({ hasText: /kg/ }).waitFor({ state: 'visible' });
  assert.equal(await scrubber.inputValue(), '444');
  assert.equal(await exactYear.inputValue(), '444');
  assert.equal(await mass.locator('svg path').count(), 4);
  assert.equal(await energy.isVisible(), false);
  assert.match(await status.textContent(), /Enter both intensities/);
  assert.equal(await beam.inputValue(), '0');
  assert.equal(await powerShortfall.textContent(), 'Unavailable');
  assert.match(await powerStatus.textContent(), /Enter both process intensities/);

  await mining.fill('2');
  assert.equal(await energy.isVisible(), false);
  await delivery.fill('3');
  assert.equal(await energy.isVisible(), true);
  const mined = await quantity(mass, 'harvested', 'kg');
  const delivered = await quantity(mass, 'delivered', 'kg');
  close(mined, 1.7633583421492942e22);
  close(delivered, 1.0580150052895765e22);
  close(await quantity(mass, 'curtailed', 'kg'), 4.793213222655338e21);
  const miningJoules = await quantity(energy, 'mining', 'J');
  const deliveryJoules = await quantity(energy, 'delivery', 'J');
  close(miningJoules, mined * 2);
  close(deliveryJoules, delivered * 3);
  close(await quantity(energy, 'total', 'J'), miningJoules + deliveryJoules);
  assert.equal(await energy.locator('svg path').count(), 2);
  const width = key => energy.locator('rect[data-node="' + key + '"]').getAttribute('height').then(Number);
  close(await width('mining') / await width('total'), miningJoules / (miningJoules + deliveryJoules));

  await scrubber.press('Home');
  assert.equal(await exactYear.inputValue(), '0');
  assert.equal(await mass.locator('svg path').count(), 0);
  assert.equal(await energy.locator('svg path').count(), 0);
  assert.equal(await quantity(mass, 'potential', 'kg'), 0);
  assert.equal(await quantity(energy, 'total', 'J'), 0);
  assert.equal(await powerEnergy.textContent(), '0.0000e+0 J');
  assert.equal(await powerShortfall.textContent(), '0.0000e+0 J');

  await exactYear.fill('444');
  assert.equal(await scrubber.inputValue(), '444');
  await page.locator('#efficiency').fill('0');
  assert.equal(await quantity(mass, 'delivered', 'kg'), 0);
  assert.equal(await mass.locator('path[data-flow="delivered"]').count(), 0);
  assert.equal(await quantity(energy, 'delivery', 'J'), 0);
  close(await quantity(energy, 'total', 'J'), mined * 2);

  await mining.fill('0');
  assert.equal(await energy.isVisible(), true);
  assert.equal(await quantity(energy, 'total', 'J'), 0);
  await mining.fill('-1');
  assert.equal(await energy.isVisible(), false);
  assert.match(await status.textContent(), /nonnegative energy intensities/);

  await page.locator('#efficiency').fill('60');
  await exactYear.fill('1');
  await mining.fill('10000000000000000');
  await delivery.fill('0');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  assert.equal(await panel.locator('#mercury-power-solar').textContent(), '169.86 PW');
  assert.equal(await powerEnergy.textContent(), '5.3567e+24 J');
  assert.match(await powerStatus.textContent(), /Power-limited/);
  const audit = panel.locator('#equation-audit');
  await audit.locator('summary').click();
  const result = key => audit.locator('[data-equation-result="' + key + '"]');
  await result('mercuryEnergyShortfall').filter({ hasText: / J/ }).waitFor({ state: 'visible' });
  const demand = await quantity(energy, 'total', 'J');
  const solarEnergy = 5.356723950164589e24;
  close(parseFloat(await result('mercuryEnergyShortfall').textContent()), demand - solarEnergy);
  await beam.fill('200');
  assert.equal(await beam.getAttribute('aria-valuetext'), '200 petawatts');
  assert.equal(await powerShortfall.textContent(), '0.0000e+0 J');
  assert.match(await powerStatus.textContent(), /within the ideal power ceiling/);
  close(parseFloat(await result('mercuryAvailableEnergy').textContent()), solarEnergy + 2e17 * 31536000);
  assert.equal(await result('mercuryFlowShare').textContent(), '1');
  assert.equal(await exactYear.inputValue(), '1');
  const event = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const report = await readFile(await (await event).path(), 'utf8');
  assert.match(report, /Received beamed power \| 200 \| PW/);
  assert.match(report, /NASA projected solar input/);
  for (const key of ['mercuryProjectedDisk','mercuryBeamedPower','mercuryAvailableEnergy','mercuryDemand','mercuryEnergyShortfall']) {
    assert.ok(report.includes(await result(key).locator('..').textContent()));
  }
}
