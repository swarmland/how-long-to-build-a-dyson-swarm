import assert from 'node:assert/strict';

export async function checkShellGeometry(page, address) {
  await page.goto(address);
  await page.reload();
  const panel = page.locator('#process-flows');
  await panel.getByText('Yearly mass and energy flows', { exact: true }).click();
  const geometry = panel.locator('#shell-geometry');
  const planet = geometry.locator('#mercury-remnant');
  const ring = geometry.locator('#swarm-shell-coverage');
  const remaining = geometry.locator('#remaining-mercury');
  const usable = geometry.locator('#remaining-usable');
  const remnantRadius = geometry.locator('#mercury-remnant-radius');
  const escapeSpeed = geometry.locator('#mercury-escape-speed');
  const escapeEnergy = geometry.locator('#mercury-escape-energy');
  const coverage = geometry.locator('#shell-coverage-value');
  const orbit = geometry.locator('#shell-orbital-radius');
  const scrubber = panel.getByRole('slider', { name: 'Flow year' });
  const exact = panel.getByRole('spinbutton', { name: 'Exact flow year' });
  const fraction = async () => Number((await ring.getAttribute('stroke-dasharray')).split(' ')[0]);
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);

  await coverage.filter({ hasText: /%/ }).waitFor({ state: 'visible' });
  assert.equal(await geometry.getByRole('img').count(), 2);
  assert.equal(await ring.getAttribute('pathLength'), '1');
  assert.equal(await exact.inputValue(), '444');
  assert.equal(await planet.getAttribute('r'), '0');
  assert.equal(await remaining.textContent(), '0e+0 kg');
  assert.equal(await remnantRadius.textContent(), '0.00 km');
  assert.equal(await escapeSpeed.textContent(), '0.000 km/s');
  assert.equal(await escapeEnergy.textContent(), '0.000 MJ/kg');
  assert.equal(await fraction(), 1);
  assert.ok(Number((await coverage.textContent()).slice(0, -1)) > 100);

  await scrubber.press('Home');
  assert.equal(await exact.inputValue(), '0');
  assert.equal(await planet.getAttribute('r'), '50');
  assert.equal(await remaining.textContent(), '3.301e+23 kg');
  assert.equal(await remnantRadius.textContent(), '2439.70 km');
  assert.equal(await escapeSpeed.textContent(), '4.250 km/s');
  assert.equal(await escapeEnergy.textContent(), '9.031 MJ/kg');
  assert.equal(await coverage.textContent(), '0%');
  assert.equal(await fraction(), 0);

  await exact.fill('350');
  await page.getByText('Physical assumptions', { exact: true }).click();
  await page.locator('#radius').fill('50000');
  const atFifty = await fraction();
  assert.ok(atFifty > 0 && atFifty < 1);
  await page.locator('#radius').fill('100000');
  assert.equal(await exact.inputValue(), '350');
  assert.equal(await orbit.textContent(), '100,000,000 km');
  close(atFifty, (await fraction()) * 4);

  await page.locator('#usableMass').fill('50');
  await scrubber.press('End');
  close(Number(await planet.getAttribute('r')), 50 * Math.cbrt(0.5));
  assert.equal(await usable.textContent(), '0e+0 kg');
  assert.equal(await remaining.textContent(), '1.6505e+23 kg');
  assert.equal(await remnantRadius.textContent(), '1936.39 km');
  assert.equal(await escapeSpeed.textContent(), '3.373 km/s');
  assert.equal(await escapeEnergy.textContent(), '5.689 MJ/kg');

  const currentYear = await scrubber.inputValue();
  await page.locator('#efficiency').fill('0');
  assert.equal(await exact.inputValue(), currentYear);
  assert.equal(await coverage.textContent(), '0%');
  assert.equal(await fraction(), 0);
  close(Number(await planet.getAttribute('r')), 50 * Math.cbrt(0.5));
}
