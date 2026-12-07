import assert from 'node:assert/strict';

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
  const status = panel.getByRole('status');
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
}
