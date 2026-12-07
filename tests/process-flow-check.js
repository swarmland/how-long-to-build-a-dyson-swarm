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
  const refiningSlider = panel.getByRole('slider', { name: 'Refining and smelting intensity' });
  const refiningReadout = panel.locator('#mercury-refining-energy');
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
  assert.equal(await refiningSlider.inputValue(), '22.85');
  assert.ok(parseFloat(await refiningReadout.textContent()) > 0);
  assert.match(await panel.getByRole('link', { name: 'U.S. DOE refining and smelting energy table' }).getAttribute('href'), /energy\.gov/);
  assert.equal(await powerShortfall.textContent(), 'Unavailable');
  assert.match(await powerStatus.textContent(), /Enter both process intensities/);
  const ore = panel.locator('#ore-refining');
  await ore.locator('summary').click();
  await ore.getByRole('slider', { name: 'Capital recycling energy intensity' }).press('Home');
  await ore.locator('summary').click();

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
  const demand = await quantity(energy, 'total', 'J') + parseFloat(await result('refiningEnergy').textContent());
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

  const swarmShare = panel.getByRole('slider', { name: 'Share of swarm power sent' });
  const swarmEfficiency = panel.getByRole('slider', { name: 'End-to-end transfer efficiency' });
  assert.equal(await swarmShare.inputValue(), '0');
  assert.equal(await swarmEfficiency.inputValue(), '100');
  await beam.fill('1');
  await exactYear.fill('0');
  await swarmShare.fill('2');
  await swarmEfficiency.fill('50');
  assert.equal(await result('swarmReceivedPower').textContent(), '0 W');
  await exactYear.fill('403');
  await mining.fill('100000000000');
  await swarmEfficiency.fill('0');
  assert.equal(await result('swarmReceivedPower').textContent(), '0 W');
  assert.match(await powerStatus.textContent(), /Power-limited/);
  await swarmEfficiency.fill('50');
  close(parseFloat(await result('swarmInterceptedPower').textContent()), 3.6782207085709404e26);
  close(parseFloat(await result('swarmReceivedPower').textContent()), 3.6782207085709405e24);
  close(parseFloat(await result('swarmTransferLosses').textContent()), 3.6782207085709405e24);
  assert.match(await powerStatus.textContent(), /Power-limited/);
  await swarmEfficiency.fill('100');
  assert.equal(await result('swarmTransferLosses').textContent(), '0 W');
  close(parseFloat(await result('swarmReceivedPower').textContent()), 7.356441417141881e24);
  assert.match(await powerStatus.textContent(), /within the ideal power ceiling/);
  assert.equal(await beam.inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');

  const swarmEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const swarmReport = await readFile(await (await swarmEvent).path(), 'utf8');
  assert.match(swarmReport, /Share of swarm power sent \| 2 \| %/);
  assert.match(swarmReport, /NASA space-based solar power study/);
  for (const key of ['swarmStartArea', 'swarmReceivedPower', 'swarmTransferLosses', 'mercuryAvailableEnergy']) {
    assert.ok(swarmReport.includes(await result(key).locator('..').textContent()));
  }

  const launch = panel.getByRole('slider', { name: 'Mass-driver launch fraction' });
  assert.equal(await launch.inputValue(), '0');
  await exactYear.fill('1');
  assert.equal(await result('launchIdealWork').textContent(), '0 J');
  const film = await quantity(mass, 'delivered', 'kg');
  const localRocket = film * Math.expm1(4249.838325648991 / (350 * 9.80665));
  close(parseFloat(await result('launchLocalPropellant').textContent()), localRocket);
  await launch.fill('40');
  assert.equal(await launch.getAttribute('aria-valuetext'), '40 percent');
  close(parseFloat(await result('launchPropellantSaved').textContent()), 0.4 * localRocket);
  close(parseFloat(await result('launchLocalPropellant').textContent()), 0.6 * localRocket);
  const idealWork = 0.4 * film * 9030562.897077508;
  close(parseFloat(await result('launchIdealWork').textContent()), idealWork);
  close(parseFloat(await result('launchAveragePower').textContent()), idealWork / 31536000);
  await launch.press('End');
  assert.equal(await result('launchLocalPropellant').textContent(), '0 kg');
  close(parseFloat(await result('launchPropellantSaved').textContent()), localRocket);
  assert.equal(await page.locator('#result').textContent(), '403 years');

  await page.getByText('Physical assumptions', { exact: true }).click();
  await page.getByRole('slider', { name: 'Orbital plane-change angle' }).fill('30');
  const downstream = parseFloat(await result('launchDownstreamPropellant').textContent());
  assert.ok(downstream > 0);
  await launch.fill('40');
  close(parseFloat(await result('launchDownstreamPropellant').textContent()), downstream);
  const launchEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const launchReport = await readFile(await (await launchEvent).path(), 'utf8');
  assert.match(launchReport, /Mass-driver launch fraction \| 40 \| %/);
  assert.match(launchReport, /Kinetic-energy equation/);
  for (const key of ['launchStackMass','launchDownstreamPropellant','launchIdealWork','launchAveragePower']) {
    assert.ok(launchReport.includes(await result(key).locator('..').textContent()));
  }
  await scrubber.press('Home');
  assert.equal(await result('launchAveragePower').textContent(), '0 W');
  assert.equal(await result('launchLocalPropellant').textContent(), '0 kg');

  await beam.fill('0');
  await swarmShare.fill('0');
  await mining.fill('0');
  await delivery.fill('0');
  await scrubber.press('End');
  await refiningSlider.press('Home');
  assert.equal(await result('refiningEnergy').textContent(), '0 J');
  assert.match(await powerStatus.textContent(), /within the ideal power ceiling/);
  await refiningSlider.fill('22.85');
  assert.equal(await result('refiningIntensity').textContent(), '82260000 J/kg');
  const annualHarvest = await quantity(mass, 'harvested', 'kg');
  close(parseFloat(await result('refiningEnergy').textContent()), annualHarvest * 0.071 * 82260000);
  assert.match(await powerStatus.textContent(), /Power-limited/);
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const refineryEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const refineryReport = await readFile(await (await refineryEvent).path(), 'utf8');
  assert.match(refineryReport, /Refining and smelting intensity \| 22.85 \| kWh\/kg refined/);
  assert.match(refineryReport, /U.S. DOE terrestrial process-energy proxy/);
  for (const key of ['annualRefinedMass','refiningIntensity','refiningEnergy','mercuryDemand','mercuryEnergyShortfall']) {
    assert.ok(refineryReport.includes(await result(key).locator('..').textContent()));
  }
  await ore.locator('summary').click();
  await ore.getByRole('slider', { name: 'Usable ore fraction' }).fill('0');
  assert.equal(await result('refiningEnergy').textContent(), '0 J');
  assert.match(await powerStatus.textContent(), /within the ideal power ceiling/);

  const production = panel.getByRole('slider', { name: 'Propellant production intensity' });
  const recovery = ore.getByRole('slider', { name: 'Recoverable slag fraction' });
  assert.equal(await production.inputValue(), '55');
  assert.match(await panel.getByRole('link', { name: 'U.S. DOE system energy benchmark' }).getAttribute('href'), /energy\.gov/);
  await refiningSlider.press('Home');
  await ore.getByRole('slider', { name: 'Usable ore fraction' }).fill('50');
  await page.getByRole('slider', { name: 'Orbital plane-change angle' }).fill('12');
  await page.getByRole('slider', { name: 'Specific impulse (Isp)' }).fill('2000');
  assert.equal(await result('propellantProductionEnergy').textContent(), '0 J');
  await recovery.fill('5');
  const allocatedPropellant = parseFloat(await result('slagBudgetUsed').textContent());
  assert.ok(allocatedPropellant > 0);
  assert.equal(await result('propellantProductionIntensity').textContent(), '198000000 J/kg');
  close(parseFloat(await result('propellantProductionEnergy').textContent()), allocatedPropellant * 198000000);
  close(parseFloat(await result('mercuryDemand').textContent()), allocatedPropellant * 198000000);
  assert.match(await powerStatus.textContent(), /Power-limited/);
  const productionEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const productionReport = await readFile(await (await productionEvent).path(), 'utf8');
  assert.match(productionReport, /Propellant production intensity \| 55 \| kWh\/kg propellant/);
  assert.match(productionReport, /U.S. DOE hydrogen system-status proxy/);
  for (const key of ['propellantProductionIntensity','propellantProductionEnergy','mercuryDemand','mercuryEnergyShortfall']) {
    assert.ok(productionReport.includes(await result(key).locator('..').textContent()));
  }
  await production.press('Home');
  assert.equal(await result('propellantProductionEnergy').textContent(), '0 J');
  close(parseFloat(await result('slagBudgetUsed').textContent()), allocatedPropellant);
  assert.match(await powerStatus.textContent(), /within the ideal power ceiling/);
  assert.equal(await page.locator('#result').textContent(), '403 years');
}
