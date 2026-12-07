import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { replacementTimeline } from '../site/collector-replacement.js';

export async function checkCollectorReplacement(page, address) {
  await page.goto(address);
  await page.reload();
  const panel = page.locator('#collector-replacement');
  await panel.locator('summary').click();
  const rate = panel.getByRole('slider', { name: 'Annual collector loss' });
  const recovery = panel.getByRole('slider', { name: 'In-orbit collector film recovery' });
  const retiredGroup = panel.locator('#collector-retired-film');
  const virginGroup = panel.locator('#collector-virgin-film');
  const retiredGraph = retiredGroup.getByRole('img');
  const virginGraph = virginGroup.getByRole('img');
  const diagramMass = async (group, key) => parseFloat(await group.locator('[data-flow-value="' + key + '"]').textContent());
  const status = panel.locator('#replacement-status');
  await status.filter({ hasText: /Mercury depletion in year 444/ }).waitFor({ state: 'visible' });
  assert.equal(await recovery.inputValue(), '90.8');
  assert.equal(await panel.locator('#collector-film-recovery-value').textContent(), '90.8%');
  assert.match(await panel.getByRole('link', { name: 'JRC photovoltaic recycling study' }).getAttribute('href'), /JRC100783/);
  const plant = panel.getByRole('slider', { name: 'Orbital recycling plant mass' });
  const plantNumber = panel.getByRole('spinbutton', { name: 'Exact plant mass (kg)' });
  assert.equal(await plant.inputValue(), '150');
  assert.equal(await plantNumber.inputValue(), '150');
  assert.match(await panel.getByRole('link', { name: 'NASA rack-mounted recycler mass estimate' }).getAttribute('href'), /20250004020/);
  const transmitter = panel.getByRole('slider', { name: 'Orbital transmitter specific mass' });
  assert.equal(await transmitter.inputValue(), '0.76');
  assert.match(await panel.getByRole('link', { name: 'NASA orbital transmission mass budget' }).getAttribute('href'), /19760008509.*page=127/);
  const stationkeeping = panel.getByRole('slider', { name: 'Annual stationkeeping delta-v' });
  assert.equal(await stationkeeping.inputValue(), '1');
  const stationkeepingIsp = panel.getByRole('slider', { name: 'Stationkeeping specific impulse' });
  assert.equal(await stationkeepingIsp.inputValue(), '4190');
  const thrusterMass = panel.getByRole('slider', { name: 'Thruster specific mass' });
  assert.equal(await thrusterMass.inputValue(), '1.86');
  const terminalEfficiency = panel.getByRole('slider', { name: 'Thruster terminal efficiency' });
  assert.equal(await terminalEfficiency.inputValue(), '71');
  assert.match(await panel.getByRole('link', { name: 'NASA NEXT terminal efficiency' }).getAttribute('href'),
    /20080012739.*page=7/);
  assert.match(await panel.getByRole('link', { name: 'NASA NEXT thruster mass and terminal efficiency' }).getAttribute('href'),
    /20080012739.*page=7/);
  await thrusterMass.press('Home');
  assert.match(await panel.getByRole('link', { name: 'NASA NEXT propulsion performance' }).getAttribute('href'),
    /20080010688.*page=15/);
  assert.match(await panel.getByRole('link', { name: 'NASA ACE and WIND stationkeeping experience' }).getAttribute('href'),
    /20110008638/);
  await stationkeeping.press('Home');
  const support = panel.getByRole('slider', { name: 'Collector structural support' });
  assert.equal(await support.inputValue(), '47.5');
  assert.match(await panel.getByRole('link', { name: 'NASA concentrator structural mass budget' }).getAttribute('href'),
    /19880017013.*page=62/);
  await support.press('Home');
  await transmitter.press('Home');
  await plant.press('Home');
  await recovery.press('Home');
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
  await recovery.fill('50');
  const partial = replacementTimeline({}, { lossPercent: 10, recoveryPercent: 50, operatingYears: 100 });
  const postDepletion = partial.years[445];
  close(await value('recovered'), postDepletion.recoveredKg);
  close(await value('residue'), postDepletion.unrecoveredKg);
  close(await value('unfunded'), postDepletion.unfundedKg);
  assert.equal(await value('replacement'), 0);
  assert.equal(await value('expansion'), 0);
  assert.equal(await inspect.inputValue(), '445');
  close(await value('active'), postDepletion.previousArea * 0.95);
  close(await diagramMass(retiredGroup, 'retired'),
    await diagramMass(retiredGroup, 'recovered') + await diagramMass(retiredGroup, 'residue'));
  assert.equal(await retiredGraph.locator('path').count(), 2);
  assert.equal(await virginGraph.locator('path').count(), 0);
  await inspect.fill('444');
  const deliveredYear = partial.years[444];
  close(await value('replacement'), deliveredYear.replacementKg);
  close(await value('expansion'), deliveredYear.expansionKg);
  close(await diagramMass(virginGroup, 'delivered'),
    await diagramMass(virginGroup, 'replacement') + await diagramMass(virginGroup, 'expansion'));
  assert.equal(await virginGraph.locator('path').count(), 2);

  await inspect.fill('445');
  await recovery.press('End');
  assert.equal(await recovery.inputValue(), '100');
  assert.equal(await inspect.inputValue(), '445');
  assert.equal(await value('active'), row.grossArea);
  assert.equal(await value('residue'), 0);
  assert.equal(await value('unfunded'), 0);
  assert.equal(await retiredGraph.locator('path').count(), 1);
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const auditEvent = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const download = await auditEvent;
  assert.equal(download.suggestedFilename(), 'collector-replacement-year-445.md');
  const report = await readFile(await download.path(), 'utf8');
  assert.match(report, /elapsed year 445/);
  assert.match(report, /In-orbit collector film recovery 100%/);
  assert.match(report, /JRC photovoltaic recycling study/);
  for (const key of ['recovered', 'residue', 'replacement', 'unfunded', 'expansion', 'active']) {
    assert.ok(report.includes(await read(key)));
  }
  const intensity = panel.getByRole('slider', { name: 'Orbital recycling energy intensity' });
  const energyGroup = panel.locator('#collector-orbital-energy');
  const energyGraph = energyGroup.getByRole('img');
  const energyStatus = energyGroup.locator('#collector-orbital-energy-status');
  assert.equal(await intensity.inputValue(), '0.125');
  assert.match(await panel.getByRole('link', { name: 'FRELP recycling electricity inventory' }).getAttribute('href'), /Latunussa/);
  close(await value('orbitalDemand'), await value('recovered') * 450000);
  assert.equal(await value('orbitalShortfall'), 0);
  await intensity.press('Home');
  assert.equal(await value('orbitalDemand'), 0);
  assert.equal(await value('orbitalDraw'), 0);
  assert.equal(await energyGraph.locator('path[data-flow="draw"]').count(), 0);
  await intensity.fill('0.25');
  close(await value('orbitalDemand'), await value('recovered') * 900000);

  const process = page.locator('#process-flows');
  await process.locator(':scope > summary').click();
  const mercury = process.getByRole('slider', { name: 'Share of swarm power sent' });
  const shells = process.locator('#shell-count');
  await inspect.fill('350');
  const priorSupply = await value('orbitalSupply');
  await shells.fill('2');
  assert.ok(await value('orbitalSupply') < priorSupply);
  const demand = await value('orbitalDemand');
  await mercury.fill('100');
  assert.equal(await value('orbitalDemand'), demand);
  assert.equal(await value('orbitalDraw'), 0);
  assert.equal(await value('orbitalShortfall'), demand);
  assert.match(await energyStatus.textContent(), /falls short/);
  assert.equal(await energyGraph.locator('path').count(), 1);
  await mercury.fill('50');
  assert.equal(await value('orbitalShortfall'), 0);
  close(await diagramMass(energyGroup, 'intercepted'), await diagramMass(energyGroup, 'mercury') +
    await diagramMass(energyGroup, 'draw') + await diagramMass(energyGroup, 'remaining'));
  assert.equal(await energyGraph.locator('path').count(), 3);
  assert.equal(await inspect.inputValue(), '350');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const orbitalEvent = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const orbitalReport = await readFile(await (await orbitalEvent).path(), 'utf8');
  assert.match(orbitalReport, /Orbital recycling energy intensity 0.25 kWh\/kg recovered/);
  assert.match(orbitalReport, /Mercury allocation 50%/);
  assert.match(orbitalReport, /FRELP recycling electricity inventory/);
  for (const key of ['orbitalIntensity', 'orbitalSupply', 'orbitalMercury', 'orbitalDemand', 'orbitalDraw', 'orbitalShortfall']) {
    assert.ok(orbitalReport.includes(await read(key)));
  }
  await inspect.fill('2');
  assert.equal(await plant.inputValue(), '0');
  assert.equal(await plantNumber.inputValue(), '0');
  assert.equal(await value('plantReserve'), 0);
  assert.equal(await virginGraph.locator('path[data-flow="plant"]').count(), 0);

  await plantNumber.fill('150');
  assert.equal(await plant.inputValue(), '150');
  assert.equal(await value('plantTarget'), 150);
  assert.equal(await value('plantReserve'), 150);
  assert.equal(await value('plantInstalled'), 150);
  assert.equal(await value('plantGap'), 0);
  const exact = replacementTimeline({}, { lossPercent: 10, recoveryPercent: 100, plantCapitalKg: 150 }).years[2];
  close(await value('active'), exact.grossArea - 150 / baseline.filmMassPerArea);
  close(await diagramMass(virginGroup, 'plant'), 150);

  await recovery.fill('50');
  assert.ok(await diagramMass(virginGroup, 'replacement') > 0);
  assert.equal(await virginGraph.locator('path').count(), 3);
  await plant.press('End');
  assert.equal(await plant.inputValue(), '10000000000');
  assert.equal(await plantNumber.inputValue(), '10000000000');
  assert.equal(await value('expansion'), 0);
  assert.ok(await value('plantGap') > 0);
  const delivered = await diagramMass(virginGroup, 'delivered');
  close(await value('plantReserve'), delivered - await value('replacement'));
  close(delivered, await diagramMass(virginGroup, 'replacement') + await diagramMass(virginGroup, 'plant') +
    await diagramMass(virginGroup, 'expansion'));
  assert.equal(await inspect.inputValue(), '2');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const plantEvent = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const plantReport = await readFile(await (await plantEvent).path(), 'utf8');
  assert.match(plantReport, /Orbital recycling plant mass 10000000000 kg/);
  assert.match(plantReport, /NASA rack-mounted recycler mass estimate/);
  for (const key of ['plantTarget', 'plantReserve', 'plantInstalled', 'plantGap', 'expansion', 'active']) {
    assert.ok(plantReport.includes(await read(key)));
  }
  await plantNumber.fill('150');
  await mercury.fill('0');
  await transmitter.fill('0.001');
  assert.equal(await value('transmitterPower'), 0);
  assert.equal(await value('transmitterReserve'), 0);
  assert.equal(await virginGraph.locator('path[data-flow="transmitter"]').count(), 0);

  await mercury.fill('1');
  const allocatedKW = await value('transmitterPower');
  assert.ok(allocatedKW > 0);
  close(await value('transmitterTarget'), allocatedKW * 0.001);
  close(await value('transmitterReserve'), allocatedKW * 0.001);
  close(await value('transmitterInstalled'), allocatedKW * 0.001);
  assert.equal(await value('transmitterGap'), 0);
  assert.equal(await virginGraph.locator('path').count(), 4);
  assert.equal(await inspect.inputValue(), '2');

  await mercury.fill('100');
  await transmitter.fill('0.76');
  assert.ok(await value('transmitterGap') > 0);
  assert.equal(await value('expansion'), 0);
  const virginTotal = await diagramMass(virginGroup, 'delivered');
  close(virginTotal, await diagramMass(virginGroup, 'replacement') + await diagramMass(virginGroup, 'plant') +
    await diagramMass(virginGroup, 'transmitter') + await diagramMass(virginGroup, 'expansion'));
  close(await value('transmitterReserve'), await diagramMass(virginGroup, 'transmitter'));
  assert.equal(await inspect.inputValue(), '2');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const transmitterEvent = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const transmitterReport = await readFile(await (await transmitterEvent).path(), 'utf8');
  assert.ok(transmitterReport.includes('Orbital transmitter specific mass 0.76 kg/kW'));
  assert.match(transmitterReport, /NASA orbital transmission mass budget/);
  for (const key of ['transmitterPower', 'transmitterTarget', 'transmitterReserve', 'transmitterInstalled', 'transmitterGap', 'expansion']) {
    assert.ok(transmitterReport.includes(await read(key)));
  }
  await inspect.fill('445');
  assert.equal(await value('transmitterReserve'), 0);
  assert.ok(await value('transmitterInstalled') > 0);
  await page.locator('#efficiency').fill('0');
  assert.equal(await value('active'), 0);
  assert.match(await status.textContent(), /stays below the target/);

  await page.locator('#efficiency').fill('60');
  await rate.press('Home');
  await transmitter.press('Home');
  await inspect.fill('1');
  assert.equal(await diagramMass(virginGroup, 'support'), 0);
  const firstDelivery = await diagramMass(virginGroup, 'delivered');
  close(await diagramMass(virginGroup, 'expansion'), firstDelivery);
  await support.fill('47.5');
  close(await value('support'), firstDelivery * 0.475);
  close(await value('expansion'), firstDelivery * 0.525);
  assert.equal(await virginGraph.locator('path[data-flow="support"]').count(), 1);

  await inspect.fill('2');
  const secondDelivery = await diagramMass(virginGroup, 'delivered');
  close(await diagramMass(virginGroup, 'support') + await diagramMass(virginGroup, 'expansion'), secondDelivery);
  close(await value('deliveryBalance'), secondDelivery);
  close(await value('cumulativeDelivery'), firstDelivery + secondDelivery);
  assert.match(await read('cumulativeDelivery'), /structural support.*expansion film/);
  const supportDownload = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const supportReport = await readFile(await (await supportDownload).path(), 'utf8');
  assert.match(supportReport, /Collector structural support 47.5% of the expansion package/);
  assert.match(supportReport, /19880017013.*page=62/);
  for (const key of ['support', 'expansion', 'deliveryBalance', 'cumulativeDelivery']) {
    assert.ok(supportReport.includes(await read(key)));
  }

  await support.press('End');
  close(await diagramMass(virginGroup, 'support'), secondDelivery);
  assert.equal(await diagramMass(virginGroup, 'expansion'), 0);
  assert.equal(await value('active'), 0);
  assert.equal(await page.locator('#result').textContent(), '403 years');
  await support.fill('25');
  const shared = new URL(page.url());
  const sharedParams = shared.protocol === 'file:' ? new URLSearchParams(shared.hash.slice(1)) : shared.searchParams;
  assert.equal(sharedParams.get('collector-support'), '25');
  await page.goto(shared.href);
  await page.reload();
  if (!await support.isVisible()) await panel.locator('summary').click();
  assert.equal(await support.inputValue(), '25');
  assert.equal(await stationkeeping.inputValue(), '0');
  assert.equal(await page.locator('#result').textContent(), '403 years');

  await status.filter({ hasText: /Mercury depletion in year 444/ }).waitFor({ state: 'visible' });
  await rate.press('Home');
  await transmitter.press('Home');
  await stationkeeping.fill('1');
  await inspect.fill('1');
  assert.equal(await value('stationkeepingDemand'), 0);
  assert.equal(await virginGraph.locator('path[data-flow="stationkeeping"]').count(), 0);

  await inspect.fill('2');
  close(await value('stationkeepingDry'), firstDelivery);
  close(await value('stationkeepingDemand'), firstDelivery * Math.expm1(1 / (9.80665 * 4190)));
  close(await value('stationkeepingDraw'), await value('stationkeepingDemand'));
  assert.equal(await value('stationkeepingShortfall'), 0);
  close(await diagramMass(virginGroup, 'stationkeeping'), await value('stationkeepingDraw'));
  assert.equal(await virginGraph.locator('path[data-flow="stationkeeping"]').count(), 1);
  close(await value('deliveryBalance'), secondDelivery);
  close(await value('cumulativeDelivery'), firstDelivery + secondDelivery);
  assert.match(await read('deliveryBalance'), /stationkeeping propellant/);

  if (!await mercury.isVisible()) await process.locator(':scope > summary').click();
  await mercury.fill('50');
  await stationkeepingIsp.fill('2000');
  const propellantAt2000 = await value('stationkeepingDraw');
  const electricityAt2000 = await value('stationkeepingElectricDemand');
  close(electricityAt2000, 0.5 * propellantAt2000 * (9.80665 * 2000) ** 2 / 0.67);
  close(await value('stationkeepingPower'), electricityAt2000 / 31536000);
  close(await diagramMass(energyGroup, 'stationkeepingEnergy'), electricityAt2000);
  assert.equal(await energyGraph.locator('path[data-flow="stationkeepingEnergy"]').count(), 1);
  close(await diagramMass(energyGroup, 'intercepted'), await diagramMass(energyGroup, 'mercury') +
    await diagramMass(energyGroup, 'draw') + await diagramMass(energyGroup, 'stationkeepingEnergy') +
    await diagramMass(energyGroup, 'remaining'));
  await stationkeepingIsp.fill('4000');
  assert.ok(await value('stationkeepingDraw') < propellantAt2000);
  assert.ok(await value('stationkeepingElectricDemand') > electricityAt2000);

  await page.getByText('Physical assumptions', { exact: true }).click();
  const transferIsp = page.locator('#specific-impulse');
  const beforeTransferChange = await value('stationkeepingElectricDemand');
  await transferIsp.fill('600');
  assert.equal(await stationkeepingIsp.inputValue(), '4000');
  assert.equal(await value('stationkeepingElectricDemand'), beforeTransferChange);
  await mercury.fill('100');
  assert.equal(await value('stationkeepingElectricDraw'), 0);
  assert.equal(await value('stationkeepingPower'), 0);
  assert.equal(await value('stationkeepingElectricShortfall'), beforeTransferChange);
  assert.match(await energyGroup.locator('#stationkeeping-energy-status').textContent(), /falls short/);
  assert.equal(await energyGraph.locator('path[data-flow="stationkeepingEnergy"]').count(), 0);

  await stationkeepingIsp.fill('100');
  close(await value('stationkeepingDemand'), firstDelivery * Math.expm1(1 / (9.80665 * 100)));
  await stationkeeping.press('End');
  close(await value('stationkeepingDraw'), secondDelivery);
  assert.ok(await value('stationkeepingShortfall') > 0);
  assert.equal(await diagramMass(virginGroup, 'expansion'), 0);
  assert.equal(await inspect.inputValue(), '2');
  const stationkeepingDownload = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const stationkeepingReport = await readFile(await (await stationkeepingDownload).path(), 'utf8');
  assert.match(stationkeepingReport, /Stationkeeping delta-v 1000 m\/s per year at Isp 100 s/);
  assert.match(stationkeepingReport, /20110008638/);
  assert.match(stationkeepingReport, /NASA NEXT propulsion efficiency and specific impulse/);
  assert.match(stationkeepingReport, /JPL jet-power equation/);
  for (const key of ['stationkeepingDry', 'stationkeepingRatio', 'stationkeepingDemand', 'stationkeepingDraw',
    'stationkeepingShortfall', 'deliveryBalance', 'cumulativeDelivery', 'stationkeepingExhaust',
    'stationkeepingElectricDemand', 'stationkeepingElectricDraw', 'stationkeepingElectricShortfall',
    'stationkeepingPower', 'orbitalBalance']) {
    assert.ok(stationkeepingReport.includes(await read(key)));
  }
  await inspect.fill('445');
  assert.equal(await value('stationkeepingDraw'), 0);
  assert.ok(await value('stationkeepingDemand') > 0);
  assert.equal(await value('stationkeepingShortfall'), await value('stationkeepingDemand'));
  assert.equal(await page.locator('#result').textContent(), '403 years');
  await stationkeeping.fill('12.5');
  await stationkeepingIsp.fill('3200');
  const stationkeepingUrl = new URL(page.url());
  const stationkeepingParams = stationkeepingUrl.protocol === 'file:' ?
    new URLSearchParams(stationkeepingUrl.hash.slice(1)) : stationkeepingUrl.searchParams;
  assert.equal(stationkeepingParams.get('stationkeeping-dv'), '12.5');
  assert.equal(stationkeepingParams.get('stationkeeping-isp'), '3200');
  assert.equal(stationkeepingParams.get('isp'), '600');
  await page.goto(stationkeepingUrl.href);
  await page.reload();
  if (!await stationkeeping.isVisible()) await panel.locator('summary').click();
  assert.equal(await stationkeeping.inputValue(), '12.5');
  assert.equal(await stationkeepingIsp.inputValue(), '3200');
  assert.equal(await transferIsp.inputValue(), '600');

  await status.filter({ hasText: /Mercury depletion in year 444/ }).waitFor({ state: 'visible' });
  await rate.press('Home');
  await transmitter.press('Home');
  await stationkeeping.fill('1');
  await stationkeepingIsp.fill('4190');
  await inspect.fill('2');
  assert.equal(await value('thrusterReserve'), 0);
  assert.equal(await virginGraph.locator('path[data-flow="thruster"]').count(), 0);
  const terminalKW = 0.5 * await value('stationkeepingDraw') * (9.80665 * 4190) ** 2 / (0.71 * 31536000 * 1000);
  close(await value('thrusterPower'), terminalKW);
  await thrusterMass.fill('1.86');
  close(await value('thrusterTarget'), terminalKW * 1.86);
  close(await value('thrusterInstalled'), terminalKW * 1.86);
  close(await diagramMass(virginGroup, 'thruster'), terminalKW * 1.86);
  assert.equal(await value('thrusterGap'), 0);
  assert.equal(await virginGraph.locator('path[data-flow="thruster"]').count(), 1);

  await stationkeeping.fill('250');
  await thrusterMass.press('End');
  close(await value('thrusterReserve'), secondDelivery - await value('stationkeepingDraw'));
  assert.ok(await value('thrusterGap') > 0);
  assert.equal(await diagramMass(virginGroup, 'expansion'), 0);
  close(await value('deliveryBalance'), secondDelivery);
  close(await value('cumulativeDelivery'), firstDelivery + secondDelivery);
  assert.match(await read('deliveryBalance'), /stationkeeping propellant.*thruster hardware/);
  assert.equal(await inspect.inputValue(), '2');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const thrusterDownload = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const thrusterReport = await readFile(await (await thrusterDownload).path(), 'utf8');
  assert.match(thrusterReport, /Thruster specific mass 10000 kg\/kW input/);
  assert.match(thrusterReport, /20080012739/);
  for (const key of ['thrusterPower', 'thrusterTarget', 'thrusterReserve', 'thrusterInstalled', 'thrusterGap',
    'deliveryBalance', 'cumulativeDelivery']) {
    assert.ok(thrusterReport.includes(await read(key)));
  }
  await thrusterMass.fill('5.25');
  const thrusterUrl = new URL(page.url());
  const thrusterParams = thrusterUrl.protocol === 'file:' ? new URLSearchParams(thrusterUrl.hash.slice(1)) : thrusterUrl.searchParams;
  assert.equal(thrusterParams.get('thruster-mass'), '5.25');
  await page.goto(thrusterUrl.href);
  await page.reload();
  if (!await thrusterMass.isVisible()) await panel.locator('summary').click();
  assert.equal(await thrusterMass.inputValue(), '5.25');

  await status.filter({ hasText: /Mercury depletion in year 444/ }).waitFor({ state: 'visible' });
  await rate.press('Home');
  await transmitter.press('Home');
  await stationkeeping.fill('1');
  if (!await mercury.isVisible()) await process.locator(':scope > summary').click();
  await mercury.fill('50');
  await inspect.fill('2');
  const nominalDemand = await value('stationkeepingElectricDemand');
  const nominalTerminalKW = await value('thrusterPower');
  const nominalJetJ = await value('jetEnergy');
  await terminalEfficiency.fill('50');
  close(await value('stationkeepingElectricDemand'), nominalDemand * 0.71 / 0.5);
  close(await value('thrusterPower'), nominalTerminalKW * 0.71 / 0.5);
  close(await value('jetEnergy'), nominalJetJ);
  const heatGroup = panel.locator('#thruster-heat');
  const heatGraph = heatGroup.getByRole('img');
  const jet = await diagramMass(heatGroup, 'jet');
  const thrusterHeat = await diagramMass(heatGroup, 'thrusterHeat');
  const processingHeat = await diagramMass(heatGroup, 'processingHeat');
  close(await diagramMass(heatGroup, 'input'), jet + thrusterHeat + processingHeat);
  close(await diagramMass(heatGroup, 'input'), await value('stationkeepingElectricDraw'));
  close(await value('thermalPower'), (thrusterHeat + processingHeat) / 31536000);
  close(thrusterHeat, jet);
  assert.ok(processingHeat > 0);
  assert.equal(await heatGraph.locator('path').count(), 3);

  await terminalEfficiency.press('End');
  assert.equal(await value('thrusterHeat'), 0);
  assert.ok(await value('processingHeat') > 0);
  assert.equal(await heatGraph.locator('path[data-flow="thrusterHeat"]').count(), 0);
  await terminalEfficiency.fill('55');
  await mercury.fill('100');
  assert.equal(await value('thermalPower'), 0);
  assert.equal(await value('jetEnergy'), 0);
  assert.ok(await value('stationkeepingElectricShortfall') > 0);
  assert.equal(await heatGraph.locator('path').count(), 0);
  assert.equal(await inspect.inputValue(), '2');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  const heatDownload = page.waitForEvent('download');
  await panel.getByRole('button', { name: 'Download collector replacement audit' }).click();
  const heatReport = await readFile(await (await heatDownload).path(), 'utf8');
  assert.match(heatReport, /Thruster terminal efficiency 55%/);
  assert.match(heatReport, /20080012739/);
  for (const key of ['systemEfficiency', 'terminalEnergy', 'jetEnergy', 'thrusterHeat', 'processingHeat', 'thermalPower']) {
    assert.ok(heatReport.includes(await read(key)));
  }
  const heatUrl = new URL(page.url());
  const heatParams = heatUrl.protocol === 'file:' ? new URLSearchParams(heatUrl.hash.slice(1)) : heatUrl.searchParams;
  assert.equal(heatParams.get('thruster-efficiency'), '55');
  await page.goto(heatUrl.href);
  await page.reload();
  if (!await terminalEfficiency.isVisible()) await panel.locator('summary').click();
  assert.equal(await terminalEfficiency.inputValue(), '55');
}
