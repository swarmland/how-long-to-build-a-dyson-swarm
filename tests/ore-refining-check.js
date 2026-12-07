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
  const radiator = panel.locator('#radiator-capital');
  const radiatorMass = radiator.getByRole('slider', { name: 'Radiator specific mass' });
  assert.equal(await radiatorMass.inputValue(), '3.9');
  assert.match(await radiator.getByRole('link').getAttribute('href'), /20230014839.*page=12/);
  await radiatorMass.press('Home');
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
  const plant = panel.locator('#surface-plant');
  const specific = plant.getByRole('slider', { name: 'Surface power plant specific mass' });
  const plantGraph = plant.getByRole('img', { name: 'Selected-year refining and equipment mass flows' });
  const plantValue = async key => parseFloat(await plant.locator('[data-plant-mass="' + key + '"]').textContent());
  const plantField = key => plant.locator('#surface-plant-' + key);
  const mining = page.locator('#flow-mining');
  const delivery = page.locator('#flow-delivery');
  assert.equal(await specific.inputValue(), '150');
  assert.match(await plant.getByRole('link', { name: 'NASA conceptual surface power requirements' }).getAttribute('href'), /^https:\/\/www\.nasa\.gov\//);
  await mining.fill('');
  assert.equal(await plantField('required').textContent(), 'Unavailable');
  assert.equal(await result('surfacePlantPower').textContent(), 'Unavailable');
  assert.equal(await plantValue('plant'), 0);

  await ratio.fill('0.84');
  await page.locator('#refining-intensity').fill('0');
  await page.locator('#propellant-production-intensity').fill('0');
  await mining.fill('100000');
  await delivery.fill('0');
  const expectedKW = await plantValue('harvested') * 1e5 / (31_536_000 * 1000);
  close(parseFloat(await plantField('demand').textContent()), expectedKW);
  const needed = expectedKW * 150;
  close(await plantValue('plant'), needed);
  close(parseFloat(await plantField('installed').textContent()), needed);
  assert.equal(parseFloat(await plantField('gap').textContent()), 0);
  close(await plantValue('capital'), await capitalValue('capital'));
  close(await plantValue('delivered'), await capitalValue('delivered') - needed * 0.60);
  assert.equal(await plantGraph.locator('path').count(), 6);

  await specific.press('Home');
  assert.equal(await plantValue('plant'), 0);
  close(await plantValue('delivered'), await capitalValue('delivered'));
  assert.equal(await plantGraph.locator('path[data-flow="plant"]').count(), 0);

  await specific.fill('150');
  await mining.fill('1000000000000');
  close(await plantValue('plant'), firstRefined - await capitalValue('capital'));
  assert.equal(await plantValue('delivered'), 0);
  assert.ok(parseFloat(await plantField('gap').textContent()) > 0);
  close(await plantValue('slag') + await plantValue('capital') + await plantValue('plant'), await plantValue('harvested'));
  close(parseFloat(await result('surfacePlantReserved').textContent()), await plantValue('plant'));
  assert.equal(await page.locator('#flow-year-number').inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const plantEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const plantReport = await readFile(await (await plantEvent).path(), 'utf8');
  assert.match(plantReport, /Surface power plant specific mass \| 150 \| kg\/kW/);
  assert.match(plantReport, /NASA surface plant mass proxy/);
  for (const key of ['surfacePlantPower', 'surfacePlantRequired', 'surfacePlantReserved',
    'surfacePlantInstalled', 'surfacePlantGap', 'surfacePlantPartition', 'surfacePlantCumulative']) {
    assert.ok(plantReport.includes(await result(key).locator('..').textContent()));
  }

  const launcher = plant.locator('#launcher-capital');
  const launcherMass = launcher.getByRole('slider', { name: 'Mass-driver capital mass' });
  const assistance = page.locator('#mass-driver-share');
  const launcherField = async key => Number((await launcher.locator('#launcher-capital-' + key).textContent())
    .replaceAll(',', '').split(' ')[0]);
  assert.equal(await launcherMass.inputValue(), '250000');
  assert.match(await launcher.getByRole('link').getAttribute('href'), /19790024054.*page=225/);
  await mining.fill('100000');
  await rate.fill('1');
  assert.equal(await plantValue('launcher'), 0);
  assert.match(await launcher.locator('#launcher-capital-status').textContent(), /assistance is off/);
  const noLauncher = await plantValue('delivered');
  await assistance.fill('50');
  close(await launcherField('installed'), 250000);
  close(await plantValue('launcher'), 250000);
  close(await plantValue('delivered'), noLauncher - 150000);
  assert.equal(await plantGraph.locator('path').count(), 7);

  await launcherMass.press('Home');
  assert.equal(await launcherMass.inputValue(), '0');
  assert.equal(await plantValue('launcher'), 0);
  assert.equal(await plantValue('delivered'), noLauncher);
  assert.equal(await plantGraph.locator('path[data-flow="launcher"]').count(), 0);

  await launcherMass.press('End');
  assert.equal(await launcherMass.inputValue(), '10000000');
  const spent = await plantValue('launcher');
  close(spent, await plantValue('refined') - await plantValue('capital') - await plantValue('plant'));
  assert.ok(await launcherField('gap') > 0);
  assert.equal(await plantValue('delivered'), 0);
  close(spent + await plantValue('capital') + await plantValue('plant') +
    await plantValue('slag'), await plantValue('harvested'));
  close(parseFloat(await result('launcherCapitalReserved').textContent()), spent);
  assert.equal(await page.locator('#flow-year-number').inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const launcherEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const launcherReport = await readFile(await (await launcherEvent).path(), 'utf8');
  assert.ok(launcherReport.includes('Mass-driver capital mass | 10000000 | kg'));
  assert.match(launcherReport, /NASA launcher capital mass proxy/);
  for (const key of ['launcherCapitalTarget', 'launcherCapitalReserved', 'launcherCapitalInstalled',
    'launcherCapitalGap', 'launcherCapitalPartition', 'launcherCapitalCumulative']) {
    assert.ok(launcherReport.includes(await result(key).locator('..').textContent()));
  }

  const equipment = plant.locator('#capital-lifetime');
  const lifetime = equipment.getByRole('slider', { name: 'Capital equipment lifetime' });
  const equipmentMass = async key => parseFloat(await equipment.locator('#capital-lifetime-' + key).textContent());
  assert.equal(await lifetime.inputValue(), '10');
  assert.match(await equipment.getByRole('link').getAttribute('href'), /nasa\.gov.*artemis-concept-awards/);
  await launcherMass.fill('250000');
  await rate.fill('50');
  const initialEquipment = (await plantValue('capital')) + (await plantValue('plant')) + (await plantValue('launcher'));
  const seedMass = 0.84 * 1e9 * 0.50;
  const recycling = plant.locator('#capital-recycling');
  const recyclingYield = recycling.getByRole('slider', { name: 'Capital equipment recovery yield' });
  const recoveryGraph = recycling.getByRole('img', { name: 'Selected-year retired equipment and recovery mass flows' });
  const recycledMass = async key => parseFloat(await recycling.locator('[data-flow-value="' + key + '"]').textContent());
  assert.equal(await recyclingYield.inputValue(), '90');
  assert.match(await recycling.getByRole('link').getAttribute('href'), /jrc58527/);
  await recyclingYield.press('Home');
  await lifetime.press('Home');
  assert.equal(await lifetime.inputValue(), '0');
  assert.equal(await equipmentMass('retired'), 0);
  assert.equal(await plantValue('replacement'), 0);
  assert.equal(await plantGraph.locator('path[data-flow="replacement"]').count(), 0);
  const filmBeforeReplacement = await plantValue('delivered');
  await lifetime.fill('1');
  close(await equipmentMass('retired'), seedMass);
  close(await equipmentMass('funded'), seedMass);
  close(await equipmentMass('active'), seedMass + initialEquipment);
  close(await plantValue('delivered'), filmBeforeReplacement - seedMass * 0.60);
  assert.equal(await plantGraph.locator('path').count(), 8);

  await mining.fill('1000000000000');
  close(await equipmentMass('retired'), seedMass);
  close(await equipmentMass('backlog'), seedMass);
  assert.equal(await equipmentMass('funded'), 0);
  assert.equal(await plantValue('delivered'), 0);
  close(parseFloat(await result('equipmentBacklog').textContent()), seedMass);
  assert.equal(await page.locator('#flow-year-number').inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const equipmentEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const equipmentReport = await readFile(await (await equipmentEvent).path(), 'utf8');
  assert.ok(equipmentReport.includes('Capital equipment lifetime | 1 | years'));
  assert.match(equipmentReport, /NASA capital lifetime proxy/);
  for (const key of ['equipmentRetired', 'equipmentReplacement', 'equipmentBacklog',
    'equipmentCommissioned', 'equipmentActive', 'equipmentPartition', 'equipmentCumulative']) {
    assert.ok(equipmentReport.includes(await result(key).locator('..').textContent()));
  }

  assert.equal(await recyclingYield.inputValue(), '0');
  assert.equal(await recycledMass('recovered'), 0);
  close(await recycledMass('residue'), seedMass);
  await recyclingYield.fill('90');
  close(await recycledMass('recovered'), seedMass * 0.9);
  close(await recycledMass('residue'), seedMass * 0.1);
  close(await equipmentMass('funded'), seedMass * 0.9);
  close(await equipmentMass('backlog'), seedMass * 0.1);
  assert.equal(await equipmentMass('virgin'), 0);
  assert.equal(await recoveryGraph.locator('path').count(), 2);
  assert.equal(await plantGraph.locator('path[data-flow="replacement"]').count(), 0);

  await recyclingYield.press('End');
  assert.equal(await recyclingYield.inputValue(), '100');
  close(await recycledMass('recovered'), seedMass);
  close(await equipmentMass('funded'), seedMass);
  assert.equal(await recycledMass('residue'), 0);
  assert.equal(await equipmentMass('backlog'), 0);
  assert.equal(await recoveryGraph.locator('path').count(), 1);
  assert.equal(await plantValue('delivered'), 0);

  await recyclingYield.fill('50');
  await mining.fill('100000');
  close(await recycledMass('retired'), seedMass);
  close(await recycledMass('recovered') + await recycledMass('residue'), seedMass);
  close(await equipmentMass('virgin'), seedMass * 0.5);
  close(await plantValue('replacement'), seedMass * 0.5);
  close(await equipmentMass('funded'), seedMass);
  close(await plantValue('delivered'), filmBeforeReplacement - seedMass * 0.5 * 0.60);
  const harvestedSplit = await plantValue('slag') + await plantValue('capital') + await plantValue('plant') +
    await plantValue('launcher') + await plantValue('replacement') + await plantValue('delivered') + await plantValue('undelivered');
  close(harvestedSplit, await plantValue('harvested'));
  assert.equal(await page.locator('#flow-year-number').inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const recyclingEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const recyclingReport = await readFile(await (await recyclingEvent).path(), 'utf8');
  assert.ok(recyclingReport.includes('Capital equipment recovery yield | 50 | %'));
  assert.match(recyclingReport, /European Commission JRC scrap yield proposal/);
  for (const key of ['equipmentRecovered', 'equipmentResidue', 'equipmentRecoveryCumulative', 'equipmentReplacement',
    'equipmentTotalReplacement', 'equipmentBacklog', 'equipmentPartition', 'equipmentCumulative']) {
    assert.ok(recyclingReport.includes(await result(key).locator('..').textContent()));
  }

  const energy = plant.locator('#capital-recycling-energy');
  const intensity = energy.getByRole('slider', { name: 'Capital recycling energy intensity' });
  const energyReadout = energy.locator('#capital-recycling-energy-value');
  const energyFlow = energy.getByRole('img', { name: 'Selected-year process demand and recycling energy flows' });
  const energyValue = async key => parseFloat(await energy.locator('[data-flow-value="' + key + '"]').textContent());
  const powerStatus = page.locator('#mercury-power-status');
  assert.equal(await intensity.inputValue(), '1.202');
  assert.match(await energy.getByRole('link').getAttribute('href'), /JRC134682.*page=82/);
  const recovered = await recycledMass('recovered');
  const expectedRecyclingJ = recovered * 4_327_200;
  close(parseFloat(await energyReadout.textContent()), expectedRecyclingJ);
  await lifetime.press('Home');
  assert.equal(parseFloat(await energyReadout.textContent()), 0);
  await lifetime.fill('1');
  close(parseFloat(await energyReadout.textContent()), expectedRecyclingJ);
  await delivery.fill('');
  close(parseFloat(await energyReadout.textContent()), expectedRecyclingJ);
  assert.equal(await result('mercuryDemand').textContent(), 'Unavailable');
  assert.equal(await energyFlow.isVisible(), false);
  await delivery.fill('0');
  await intensity.press('Home');
  const powerLimitJ = parseFloat(await result('mercuryAvailableEnergy').textContent());
  await mining.fill(String((powerLimitJ - expectedRecyclingJ * 0.5) / await plantValue('harvested')));
  assert.equal(parseFloat(await energyReadout.textContent()), 0);
  assert.match(await powerStatus.textContent(), /within the ideal power ceiling/);
  await intensity.fill('1.202');
  close(parseFloat(await energyReadout.textContent()), expectedRecyclingJ);
  assert.match(await powerStatus.textContent(), /Power-limited/);
  close(await energyValue('recycling'), expectedRecyclingJ);
  close(await energyValue('total'), await energyValue('baseline') + expectedRecyclingJ);
  assert.equal(await energyFlow.locator('path').count(), 2);
  close(parseFloat(await result('mercuryDemand').textContent()), await energyValue('total'));
  close(await recycledMass('recovered'), recovered);
  assert.equal(await page.locator('#flow-year-number').inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const energyEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const energyReport = await readFile(await (await energyEvent).path(), 'utf8');
  assert.ok(energyReport.includes('Capital recycling energy intensity | 1.202 | kWh/kg recovered'));
  assert.match(energyReport, /European Commission JRC secondary aluminium energy inventory/);
  for (const key of ['recyclingEnergyIntensity', 'recyclingEnergyMass', 'recyclingEnergyAnnual', 'mercuryDemand', 'mercuryEnergyShortfall']) {
    assert.ok(energyReport.includes(await result(key).locator('..').textContent()));
  }

  const receiver = plant.locator('#rectenna-capital');
  const specificMass = receiver.getByRole('slider', { name: 'Rectenna specific mass' });
  const receiverField = async key => parseFloat(await receiver.locator('#rectenna-' + key).textContent());
  assert.equal(await specificMass.inputValue(), '1');
  assert.match(await receiver.getByRole('link').getAttribute('href'), /19940006885/);
  assert.equal(await receiverField('installed'), 0);
  assert.equal(await plantValue('receiver'), 0);
  await mining.fill('100000');
  await page.locator('#flow-year-number').fill('2');
  await specificMass.fill('0.001');
  await page.locator('#swarm-power-share').fill('1');
  const receivedKW = parseFloat(await result('swarmReceivedPower').textContent()) / 1000;
  assert.ok(receivedKW > 0);
  close(await receiverField('received'), receivedKW);
  close(await receiverField('installed'), receivedKW * 0.001);
  close(await plantValue('receiver'), receivedKW * 0.001);
  assert.equal(await receiverField('gap'), 0);
  assert.equal(await plantGraph.locator('path[data-flow="receiver"]').count(), 1);
  const fundedFilm = await plantValue('delivered');
  await specificMass.press('Home');
  assert.equal(await plantValue('receiver'), 0);
  assert.equal(await receiverField('installed'), 0);
  assert.equal(await plantGraph.locator('path[data-flow="receiver"]').count(), 0);
  close(await plantValue('delivered'), fundedFilm + receivedKW * 0.001 * 0.60);

  await specificMass.fill('1');
  await page.locator('#beamed-power').fill('1');
  close(await receiverField('received'), 1e12 + receivedKW);
  assert.ok(await receiverField('gap') > 0);
  assert.equal(await plantValue('delivered'), 0);
  const otherReserves = await plantValue('capital') + await plantValue('plant') +
    await plantValue('launcher') + await plantValue('replacement');
  close(await plantValue('receiver') + otherReserves, await plantValue('refined'));
  close(await plantValue('slag') + otherReserves + await plantValue('receiver'), await plantValue('harvested'));
  close(parseFloat(await result('receiverReserved').textContent()), await plantValue('receiver'));
  assert.equal(await page.locator('#flow-year-number').inputValue(), '2');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const receiverEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const receiverReport = await readFile(await (await receiverEvent).path(), 'utf8');
  assert.ok(receiverReport.includes('Rectenna specific mass | 1 | kg/kW'));
  assert.match(receiverReport, /NASA thin-film receiver mass proxy/);
  for (const key of ['receiverPower', 'receiverRequired', 'receiverReserved', 'receiverInstalled', 'receiverGap',
    'receiverPartition', 'receiverCumulative']) {
    assert.ok(receiverReport.includes(await result(key).locator('..').textContent()));
  }

  const radiatorField = async key => radiator.locator('#radiator-' + key).textContent();
  await page.locator('#beamed-power').fill('0');
  await page.locator('#swarm-power-share').fill('0');
  await page.locator('#mass-driver-share').fill('0');
  await lifetime.press('Home');
  await page.locator('#flow-year-number').fill('1');
  await mining.fill('');
  assert.equal(await radiatorField('required'), 'Unavailable');
  assert.equal(await result('radiatorHeat').textContent(), 'Unavailable');
  assert.equal(await plantValue('radiator'), 0);

  await mining.fill('100000');
  const heatKW = await plantValue('harvested') * 1e5 / 31_536_000_000;
  close(parseFloat(await radiatorField('heat')), heatKW);
  assert.equal(await plantValue('radiator'), 0);
  const filmBeforeCooling = await plantValue('delivered');
  await radiatorMass.fill('3.9');
  close(await plantValue('radiator'), heatKW * 3.9);
  close(parseFloat(await radiatorField('installed')), heatKW * 3.9);
  assert.equal(parseFloat(await radiatorField('gap')), 0);
  close(await plantValue('delivered'), filmBeforeCooling - heatKW * 3.9 * 0.60);
  assert.equal(await plantGraph.locator('path[data-flow="radiator"]').count(), 1);

  await mining.fill('100000000');
  assert.ok(parseFloat(await radiatorField('gap')) > 0);
  assert.ok(await plantValue('radiator') > 0);
  const capitalAndPlant = await plantValue('capital') + await plantValue('plant');
  close(await plantValue('radiator'), await plantValue('refined') - capitalAndPlant);
  assert.equal(await plantValue('delivered'), 0);
  close(await plantValue('slag') + capitalAndPlant + await plantValue('radiator'), await plantValue('harvested'));
  close(parseFloat(await result('radiatorReserved').textContent()), await plantValue('radiator'));
  assert.equal(await page.locator('#flow-year-number').inputValue(), '1');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const radiatorEvent = page.waitForEvent('download');
  await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
  const radiatorReport = await readFile(await (await radiatorEvent).path(), 'utf8');
  assert.ok(radiatorReport.includes('Radiator specific mass | 3.9 | kg/kW thermal'));
  assert.match(radiatorReport, /NASA radiator mass proxy/);
  for (const key of ['radiatorHeat', 'radiatorRequired', 'radiatorReserved', 'radiatorInstalled', 'radiatorGap',
    'radiatorPartition', 'radiatorCumulative']) {
    assert.ok(radiatorReport.includes(await result(key).locator('..').textContent()));
  }

}
