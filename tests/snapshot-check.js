import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { decodeSnapshot } from '../site/simulator-snapshot.js';

const open = (page, section) => page.locator(section + ' > summary').click();

async function downloadSnapshot(page) {
  const pending = page.waitForEvent('download');
  await page.getByRole('button', { name: 'Download JSON snapshot' }).click();
  const download = await pending;
  assert.equal(download.suggestedFilename(), 'mercury-swarm-snapshot.json');
  return readFile(await download.path(), 'utf8');
}

export async function checkSnapshots(page, address) {
  await page.goto(address);
  await page.reload();
  await page.locator('#efficiency').fill('0');
  await page.getByText('Physical assumptions', { exact: true }).click();
  await page.getByRole('slider', { name: 'PV temperature coefficient' }).press('End');
  await page.getByRole('slider', { name: 'Orbital plane-change angle' }).fill('60');
  await page.getByRole('slider', { name: 'Specific impulse (Isp)' }).fill('1000');
  await open(page, '#compare-controls');
  await page.getByLabel('Scenario B preset').selectOption('slow');
  await page.getByLabel('Inspect year', { exact: true }).fill('550');
  await page.locator('#vertical-scale').selectOption('linear');
  await open(page, '#annual-results');
  await open(page, '#sensitivity');

  await open(page, '#monte-carlo');
  await page.locator('#mc-completion').filter({ hasText: /runs reach the target/ }).waitFor({ state: 'visible' });
  await page.locator('#mc-spread').fill('0');
  await page.locator('#mc-spread').press('Tab');
  await page.locator('#mc-seed').fill('42');
  await page.locator('#mc-seed').press('Tab');
  await page.getByText('Customize sampling bounds', { exact: true }).click();
  await page.locator('#mc-efficiency-low').fill('0');
  await page.locator('#mc-efficiency-high').fill('0');
  await page.getByRole('button', { name: 'Apply bounds' }).click();
  await page.locator('#mc-year').fill('300');
  await open(page, '#mc-diagnostics');

  await open(page, '#parameter-grid');
  await page.locator('#grid-x').selectOption('thickness');
  await page.locator('#grid-x-min').fill('1740');
  await page.locator('#grid-x-max').fill('1741');
  await page.locator('#grid-y-min').fill('59');
  await page.locator('#grid-y-max').fill('60');
  await page.locator('#grid-points').fill('2');
  await page.getByRole('button', { name: 'Apply sweep' }).click();
  assert.equal(await page.locator('#grid-table td').count(), 4);

  await open(page, '#process-flows');
  await page.locator('#remaining-mercury').filter({ hasText: /kg/ }).waitFor({ state: 'visible' });
  await page.locator('#flow-year-number').fill('350');
  await page.getByRole('spinbutton', { name: 'Collector shells' }).fill('3');
  await page.getByRole('slider', { name: 'Received beamed power' }).fill('200');
  await page.getByRole('slider', { name: 'Share of swarm power sent' }).fill('2');
  await page.getByRole('slider', { name: 'End-to-end transfer efficiency' }).fill('50');
  await page.getByRole('slider', { name: 'Mass-driver launch fraction' }).fill('40');
  await page.getByRole('slider', { name: 'Refining and smelting intensity' }).fill('20.75');
  await page.getByRole('slider', { name: 'Propellant production intensity' }).fill('60');
  await open(page, '#ore-refining');
  await page.getByRole('slider', { name: 'Usable ore fraction' }).fill('50');
  await page.getByRole('slider', { name: 'Recoverable slag fraction' }).fill('25');
  await page.getByRole('slider', { name: 'Factory capital per annual throughput' }).fill('1.23');
  await page.locator('#surface-plant-specific-mass').fill('500');
  await page.locator('#launcher-capital-mass').fill('500000');
  await page.locator('#capital-lifetime-years').fill('0');
  await page.locator('#capital-recovery-percent').fill('0');
  await page.locator('#capital-recycling-intensity').fill('3.125');
  await page.locator('#rectenna-specific-mass').fill('0.8');
  await page.locator('#radiator-specific-mass').fill('12.5');
  await page.locator('#flow-mining').fill('0');
  await open(page, '#equation-audit');
  await page.locator('#equation-audit').getByText('350', { exact: true }).waitFor({ state: 'visible' });
  await open(page, '#snapshot-tools');

  const text = await downloadSnapshot(page);
  const expected = decodeSnapshot(text);
  assert.equal(expected.scenarioA.efficiency, 0);
  assert.equal(expected.pvCoefficient, 0);
  assert.equal(expected.planeAngle, 60);
  assert.equal(expected.specificImpulse, 1000);
  assert.equal(expected.scenarioB.doubling, 20);
  assert.equal(expected.year, 550);
  assert.equal(expected.scale, 'linear');
  assert.deepEqual(expected.monteCarlo.bounds, { efficiency: [0, 0] });
  assert.equal(expected.monteCarlo.seed, 42);
  assert.equal(expected.monteCarlo.year, 300);
  assert.deepEqual(expected.grid.horizontal, { key: 'thickness', min: 1740, max: 1741 });
  assert.deepEqual(expected.flow, {
    open: true, auditOpen: true, year: 350, shellCount: 3, oreFraction: 50, slagRecovery: 25, beamedPowerPW: 200, swarmShare: 2, swarmEfficiency: 50, assistedLaunchPercent: 40, refiningIntensity: 20.75, propellantProductionIntensity: 60, capitalRatio: 1.23, surfacePlantMass: 500, launcherCapitalMass: 500000, capitalLifetime: 0, capitalRecovery: 0, capitalRecyclingIntensity: 3.125, rectennaMass: 0.8, radiatorMass: 12.5, miningJoulesPerKg: 0, deliveryJoulesPerKg: null
  });

  const fresh = await page.context().browser().newPage({ offline: address.startsWith('file:') });
  const errors = [];
  fresh.on('pageerror', error => errors.push(error.message));
  if (address.startsWith('file:')) {
    fresh.on('request', request => {
      const url = request.url();
      if (url.split('#')[0] !== address && !url.startsWith('data:') && !url.startsWith('blob:')) errors.push(url);
    });
  }
  try {
    await fresh.goto(address);
    await open(fresh, '#snapshot-tools');
    const file = fresh.locator('#import-snapshot');
    await file.setInputFiles({
      name: 'broken.json', mimeType: 'application/json', buffer: Buffer.from('{')
    });
    await fresh.locator('#snapshot-error').filter({ hasText: /not valid JSON/ }).waitFor({ state: 'visible' });
    assert.equal(await fresh.locator('#result').textContent(), '403 years');
    assert.equal(await fresh.locator('#efficiency').inputValue(), '60');
    assert.equal(await fresh.locator('#pv-temperature-coefficient').inputValue(), '-0.4');

    await file.setInputFiles({
      name: 'mercury-swarm-snapshot.json', mimeType: 'application/json', buffer: Buffer.from(text)
    });
    await fresh.locator('#equation-audit').getByText('350', { exact: true }).waitFor({ state: 'visible' });
    assert.equal(await fresh.locator('#result').textContent(), 'Unreachable');
    assert.equal(await fresh.locator('#pv-temperature-coefficient').inputValue(), '0');
    assert.equal(await fresh.locator('#plane-change-angle').inputValue(), '60');
    assert.equal(await fresh.locator('#specific-impulse').inputValue(), '1000');
    assert.equal(await fresh.getByLabel('Scenario B preset').inputValue(), 'slow');
    assert.equal(await fresh.getByLabel('Inspect year', { exact: true }).inputValue(), '550');
    assert.equal(await fresh.locator('#mc-year').inputValue(), '300');
    assert.equal(await fresh.locator('#grid-table td').count(), 4);
    assert.equal(await fresh.locator('#flow-mining').inputValue(), '0');
    assert.equal(await fresh.getByRole('spinbutton', { name: 'Collector shells' }).inputValue(), '3');
    assert.equal(await fresh.locator('#beamed-power').inputValue(), '200');
    assert.equal(await fresh.locator('#swarm-power-share').inputValue(), '2');
    assert.equal(await fresh.locator('#swarm-power-efficiency').inputValue(), '50');
    assert.equal(await fresh.locator('#mass-driver-share').inputValue(), '40');
    assert.equal(await fresh.locator('#refining-intensity').inputValue(), '20.75');
    assert.equal(await fresh.locator('#propellant-production-intensity').inputValue(), '60');
    assert.equal(await fresh.locator('#usable-ore-percent').inputValue(), '50');
    assert.equal(await fresh.locator('#slag-recovery').inputValue(), '25');
    assert.equal(await fresh.locator('#factory-capital-ratio').inputValue(), '1.23');
    assert.equal(await fresh.locator('#surface-plant-specific-mass').inputValue(), '500');
    assert.equal(await fresh.locator('#launcher-capital-mass').inputValue(), '500000');
    assert.equal(await fresh.locator('#capital-lifetime-years').inputValue(), '0');
    assert.equal(await fresh.locator('#capital-recovery-percent').inputValue(), '0');
    assert.equal(await fresh.locator('#capital-recycling-intensity').inputValue(), '3.125');
    assert.equal(await fresh.locator('#rectenna-specific-mass').inputValue(), '0.8');
    assert.equal(await fresh.locator('#radiator-specific-mass').inputValue(), '12.5');
    assert.equal(await fresh.locator('#flow-delivery').inputValue(), '');
    assert.equal(await fresh.locator('#annual-results').getAttribute('open'), '');
    assert.equal(await fresh.locator('#sensitivity').getAttribute('open'), '');
    await open(fresh, '#snapshot-tools');
    assert.equal(await downloadSnapshot(fresh), text);
    const legacy = JSON.parse(text);
    delete legacy.state.pvCoefficient;
    delete legacy.state.planeAngle;
    delete legacy.state.specificImpulse;
    delete legacy.state.flow.shellCount;
    delete legacy.state.flow.oreFraction;
    delete legacy.state.flow.slagRecovery;
    delete legacy.state.flow.capitalRatio;
    delete legacy.state.flow.surfacePlantMass;
    delete legacy.state.flow.launcherCapitalMass;
    delete legacy.state.flow.capitalLifetime;
    delete legacy.state.flow.capitalRecovery;
    delete legacy.state.flow.capitalRecyclingIntensity;
    delete legacy.state.flow.rectennaMass;
    delete legacy.state.flow.radiatorMass;
    delete legacy.state.flow.beamedPowerPW;
    delete legacy.state.flow.swarmShare;
    delete legacy.state.flow.swarmEfficiency;
    delete legacy.state.flow.assistedLaunchPercent;
    delete legacy.state.flow.refiningIntensity;
    delete legacy.state.flow.propellantProductionIntensity;
    await file.setInputFiles({
      name: 'legacy-snapshot.json', mimeType: 'application/json', buffer: Buffer.from(JSON.stringify(legacy))
    });
    await fresh.waitForFunction(() => document.querySelector('#pv-temperature-coefficient').value === '-0.4');
    assert.equal(await fresh.locator('#orbital-pv-multiplier').textContent(), '16.54%');
    assert.equal(await fresh.locator('#plane-change-angle').inputValue(), '0');
    assert.equal(await fresh.locator('#specific-impulse').inputValue(), '350');
    assert.equal(await fresh.getByRole('spinbutton', { name: 'Collector shells' }).inputValue(), '1');
    assert.equal(await fresh.locator('#beamed-power').inputValue(), '0');
    assert.equal(await fresh.locator('#swarm-power-share').inputValue(), '0');
    assert.equal(await fresh.locator('#swarm-power-efficiency').inputValue(), '100');
    assert.equal(await fresh.locator('#mass-driver-share').inputValue(), '0');
    assert.equal(await fresh.locator('#refining-intensity').inputValue(), '22.85');
    assert.equal(await fresh.locator('#propellant-production-intensity').inputValue(), '55');
    assert.equal(await fresh.locator('#usable-ore-percent').inputValue(), '7.1');
    assert.equal(await fresh.locator('#slag-recovery').inputValue(), '0');
    assert.equal(await fresh.locator('#factory-capital-ratio').inputValue(), '0.84');
    assert.equal(await fresh.locator('#surface-plant-specific-mass').inputValue(), '150');
    assert.equal(await fresh.locator('#launcher-capital-mass').inputValue(), '250000');
    assert.equal(await fresh.locator('#capital-lifetime-years').inputValue(), '10');
    assert.equal(await fresh.locator('#capital-recovery-percent').inputValue(), '90');
    assert.equal(await fresh.locator('#capital-recycling-intensity').inputValue(), '1.202');
    assert.equal(await fresh.locator('#rectenna-specific-mass').inputValue(), '1');
    assert.equal(await fresh.locator('#radiator-specific-mass').inputValue(), '3.9');
    assert.deepEqual(errors, []);
  } finally {
    await fresh.close();
  }
}
