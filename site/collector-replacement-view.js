import {
  collectorBusRange, collectorBusSource, collectorLossSource, collectorRecoveryRange, collectorRecoverySource, defaultCollectorLossPercent, orbitalPlantCapitalRange, orbitalPlantCapitalSource, replacementTimeline, stationkeepingRange, stationkeepingSource, transmitterMassRange, transmitterMassSource
} from './collector-replacement.js';
import { collectorEnergyRange, collectorEnergySource, collectorRecyclingEnergy } from './collector-recycling-energy.js';
import { rocketEquationSource, standardGravity } from './ideal-propellant.js';
import { joulesPerKilowattHour } from './refining-energy.js';
import { maxOperatingYears, modeledYearSeconds } from './energy-return.js';
import { electricStationkeepingIsp, electricStationkeepingSource, jetEnergySource, stationkeepingEnergy, thrusterEfficiencyRange, thrusterMassRange, thrusterMassSource } from './stationkeeping-energy.js';
import { renderSankey, showQuantities } from './sankey.js';

function drawFilm(group, quantities, root, branches) {
  renderSankey(group.querySelector('svg'), quantities, [[root], branches], branches.map(key => [root, key]));
  showQuantities(group, quantities, 'kg');
}

function deliveryBalance({ delivered, replacement, plant, transmitter, stationkeeping, thruster, support, expansion }) {
  return replacement + ' kg virgin replacement + ' + plant + ' kg recycling plant + ' + transmitter +
    ' kg transmitter + ' + stationkeeping + ' kg stationkeeping propellant + ' + thruster + ' kg thruster hardware + ' + support + ' kg structural support + ' + expansion + ' kg expansion film = ' + delivered + ' kg delivered';
}

function setSharedSlider(input, range, savedValue) {
  Object.assign(input, range);
  const value = Number(savedValue);
  if (savedValue?.trim() && Number.isFinite(value) && value >= range.min && value <= range.max) input.value = value;
}

export function collectorReplacementPanel(panel, getSettings, downloadFile, getSwarmAllocation, query, syncAddress) {
  const rate = panel.querySelector('#collector-loss');
  const rateValue = panel.querySelector('#collector-loss-value');
  const recovery = panel.querySelector('#collector-film-recovery');
  const recoveryValue = panel.querySelector('#collector-film-recovery-value');
  const intensity = panel.querySelector('#collector-recycling-intensity');
  const intensityValue = panel.querySelector('#collector-recycling-intensity-value');
  const plantMass = panel.querySelector('#collector-plant-mass');
  const plantMassNumber = panel.querySelector('#collector-plant-mass-number');
  const transmitter = panel.querySelector('#collector-transmitter-mass');
  const transmitterValue = panel.querySelector('#collector-transmitter-mass-value');
  const bus = panel.querySelector('#collector-support-share');
  const busValue = panel.querySelector('#collector-support-share-value');
  const stationkeeping = panel.querySelector('#stationkeeping-delta-v');
  const stationkeepingValue = panel.querySelector('#stationkeeping-delta-v-value');
  const stationkeepingIsp = panel.querySelector('#stationkeeping-isp');
  const stationkeepingIspValue = panel.querySelector('#stationkeeping-isp-value');
  const thrusterMass = panel.querySelector('#thruster-specific-mass');
  const thrusterMassValue = panel.querySelector('#thruster-specific-mass-value');
  const efficiency = panel.querySelector('#thruster-efficiency');
  const efficiencyValue = panel.querySelector('#thruster-efficiency-value');
  const heatGroup = panel.querySelector('#thruster-heat');
  const heatDiagram = heatGroup.querySelector('svg');
  const kilograms = new Intl.NumberFormat('en-US');
  const energyGroup = panel.querySelector('#collector-orbital-energy');
  const energyStatus = panel.querySelector('#collector-orbital-energy-status');
  const stationkeepingStatus = energyGroup.querySelector('#stationkeeping-energy-status');
  const energyDiagram = energyGroup.querySelector('svg');
  const horizon = panel.querySelector('#replacement-operating-years');
  const inspect = panel.querySelector('#replacement-inspect-year');
  const status = panel.querySelector('#replacement-status');
  const results = panel.querySelector('#replacement-results');
  const retiredFilm = panel.querySelector('#collector-retired-film');
  const virginFilm = panel.querySelector('#collector-virgin-film');
  const auditRows = [...panel.querySelectorAll('.replacement-audit dd')];
  const values = Object.fromEntries([...panel.querySelectorAll('[data-replacement-value]')]
    .map(output => [output.dataset.replacementValue, output]));
  panel.querySelector('#collector-loss-source').href = collectorLossSource;
  panel.querySelector('#collector-film-recovery-source').href = collectorRecoverySource;
  rate.value = defaultCollectorLossPercent;
  Object.assign(recovery, collectorRecoveryRange);
  Object.assign(intensity, collectorEnergyRange);
  Object.assign(plantMass, orbitalPlantCapitalRange);
  Object.assign(plantMassNumber, orbitalPlantCapitalRange);
  panel.querySelector('#collector-plant-mass-source').href = orbitalPlantCapitalSource;
  panel.querySelector('#collector-transmitter-source').href = transmitterMassSource;
  Object.assign(transmitter, transmitterMassRange);
  panel.querySelector('#collector-support-source').href = collectorBusSource;
  panel.querySelector('#stationkeeping-source').href = stationkeepingSource;
  setSharedSlider(bus, collectorBusRange, query.get('collector-support'));
  setSharedSlider(stationkeeping, stationkeepingRange, query.get('stationkeeping-dv'));
  panel.querySelector('#stationkeeping-isp-source').href = electricStationkeepingSource;
  setSharedSlider(stationkeepingIsp, electricStationkeepingIsp, query.get('stationkeeping-isp'));
  panel.querySelector('#thruster-mass-source').href = thrusterMassSource;
  setSharedSlider(thrusterMass, thrusterMassRange, query.get('thruster-mass'));
  panel.querySelector('#thruster-efficiency-source').href = thrusterMassSource;
  setSharedSlider(efficiency, thrusterEfficiencyRange, query.get('thruster-efficiency'));
  panel.querySelector('#collector-recycling-energy-source').href = collectorEnergySource;
  horizon.max = maxOperatingYears;

  let timeline;
  let fingerprint;
  let powerFingerprint;
  let powerSettings;
  let scenarioRadius;
  let selectedYear;

  function showEnergy(row) {
    const budget = collectorRecyclingEnergy(row, scenarioRadius, powerSettings);
    const electric = stationkeepingEnergy(row, budget, timeline.stationkeepingIsp, efficiency.valueAsNumber);
    const sinks = ['mercury', 'draw', 'stationkeepingEnergy', 'remaining'];
    const energies = { intercepted: budget.interceptedJ, mercury: budget.mercuryJ, draw: budget.drawJ,
      stationkeepingEnergy: electric.drawJ, remaining: electric.remainingJ };
    renderSankey(energyDiagram, energies, [['intercepted'], sinks], sinks.map(key => ['intercepted', key]));
    showQuantities(energyGroup, energies, 'J');
    const heatSinks = ['jet', 'thrusterHeat', 'processingHeat'];
    const heat = { input: electric.drawJ, jet: electric.usefulJetJ, thrusterHeat: electric.thrusterHeatJ,
      processingHeat: electric.processingHeatJ };
    renderSankey(heatDiagram, heat, [['input'], heatSinks], heatSinks.map(key => ['input', key]));
    showQuantities(heatGroup, heat, 'J');
    energyStatus.textContent = budget.shortfallJ > 0 ? 'Local swarm energy falls short of recycling demand.' :
      budget.demandJ === 0 ? 'No recycling energy is required in this interval.' :
        'Local swarm energy meets recycling demand in this interval.';
    stationkeepingStatus.textContent = electric.shortfallJ > 0 ? 'Local swarm energy falls short of stationkeeping demand.' :
      electric.demandJ === 0 ? 'No stationkeeping electricity is required in this interval.' :
        'Local swarm energy meets stationkeeping electricity demand.';
    values.orbitalIntensity.textContent = budget.intensityKWhPerKg + ' kWh/kg × ' + joulesPerKilowattHour +
      ' J/kWh = ' + budget.intensityJPerKg + ' J/kg';
    values.orbitalSupply.textContent = budget.interceptedWatts + ' W across ' + budget.shellCount +
      ' shell(s) at opening area ' + row.previousArea + ' m² × ' + budget.intervalSeconds + ' s = ' + budget.interceptedJ + ' J';
    values.orbitalMercury.textContent = budget.interceptedJ + ' J × ' + budget.allocationPercent + '% = ' + budget.mercuryJ + ' J';
    values.orbitalLocal.textContent = budget.interceptedJ + ' J − ' + budget.mercuryJ + ' J = ' + budget.localJ + ' J';
    values.orbitalDemand.textContent = row.recoveredKg + ' kg × ' + budget.intensityJPerKg + ' J/kg = ' + budget.demandJ + ' J';
    values.orbitalDraw.textContent = 'min(' + budget.localJ + ' J, ' + budget.demandJ + ' J) = ' + budget.drawJ + ' J';
    values.orbitalRemaining.textContent = budget.localJ + ' J − ' + budget.drawJ + ' J = ' + budget.remainingJ + ' J';
    values.orbitalShortfall.textContent = budget.demandJ + ' J − ' + budget.drawJ + ' J = ' + budget.shortfallJ + ' J';
    values.stationkeepingExhaust.textContent = standardGravity + ' m/s² × ' + timeline.stationkeepingIsp + ' s = ' +
      electric.exhaustSpeed + ' m/s';
    values.stationkeepingElectricDemand.textContent = '½ × ' + row.stationkeepingDrawKg + ' kg × (' +
      electric.exhaustSpeed + ' m/s)² ÷ ' + electric.systemEfficiency + ' = ' + electric.demandJ + ' J';
    values.stationkeepingElectricDraw.textContent = 'min(' + electric.availableJ + ' J, ' + electric.demandJ + ' J) = ' + electric.drawJ + ' J';
    values.stationkeepingElectricShortfall.textContent = electric.demandJ + ' J − ' + electric.drawJ + ' J = ' + electric.shortfallJ + ' J';
    values.stationkeepingPower.textContent = budget.intervalSeconds === 0 ? '0 W (no operating interval)' :
      electric.drawJ + ' J ÷ ' + budget.intervalSeconds + ' s = ' + electric.averageDrawWatts + ' W';
    values.systemEfficiency.textContent = electric.upstreamEfficiency + ' × ' + electric.efficiency + ' = ' + electric.systemEfficiency;
    values.terminalEnergy.textContent = electric.drawJ + ' J × ' + electric.upstreamEfficiency + ' = ' + electric.terminalJ + ' J';
    values.jetEnergy.textContent = electric.terminalJ + ' J × ' + electric.efficiency + ' = ' + electric.usefulJetJ + ' J';
    values.thrusterHeat.textContent = electric.terminalJ + ' J − ' + electric.usefulJetJ + ' J = ' + electric.thrusterHeatJ + ' J';
    values.processingHeat.textContent = electric.drawJ + ' J − ' + electric.terminalJ + ' J = ' + electric.processingHeatJ + ' J';
    values.thermalPower.textContent = budget.intervalSeconds === 0 ? '0 W (no operating interval)' :
      '(' + electric.thrusterHeatJ + ' J + ' + electric.processingHeatJ + ' J) ÷ ' + budget.intervalSeconds +
      ' s = ' + electric.averageHeatWatts + ' W';
    values.orbitalBalance.textContent = budget.mercuryJ + ' J Mercury allocation + ' + budget.drawJ + ' J recycling + ' +
      electric.drawJ + ' J stationkeeping + ' + electric.remainingJ + ' J unused = ' + budget.interceptedJ + ' J intercepted';
  }

  function showYear() {
    const { filmMassPerArea, areaTarget, recoveryPercent } = timeline;
    const row = timeline.years[selectedYear];
    const coverage = row.activeArea / areaTarget * 100;
    const grossCoverage = row.grossArea / areaTarget * 100;
    values.coverage.textContent = coverage + '% effective coverage · ' + grossCoverage + '% gross coverage';
    values.film.textContent = filmMassPerArea + ' kg/m²';
    values.loss.textContent = row.previousArea + ' m² × ' + rate.value + '% = ' + row.lostArea + ' m²';
    values.need.textContent = row.lostArea + ' m² × ' + filmMassPerArea + ' kg/m² = ' + row.replacementNeedKg + ' kg';
    values.recovered.textContent = row.replacementNeedKg + ' kg × ' + recoveryPercent + '% = ' + row.recoveredKg + ' kg';
    values.residue.textContent = row.replacementNeedKg + ' kg − ' + row.recoveredKg + ' kg = ' + row.unrecoveredKg + ' kg';
    values.replacement.textContent = 'min(' + row.unrecoveredKg + ' kg, ' + row.deliveredKg + ' kg) = ' + row.replacementKg + ' kg';
    values.unfunded.textContent = row.unrecoveredKg + ' kg − ' + row.replacementKg + ' kg = ' + row.unfundedKg + ' kg';
    values.plantTarget.textContent = row.capitalTargetKg + ' kg';
    values.plantReserve.textContent = 'min(' + (row.deliveredKg - row.replacementKg) + ' kg, max(0, ' +
      row.capitalTargetKg + ' kg − ' + row.openingPlantKg + ' kg)) = ' + row.newPlantKg + ' kg';
    values.plantInstalled.textContent = row.openingPlantKg + ' kg + ' + row.newPlantKg + ' kg = ' + row.installedPlantKg + ' kg';
    values.plantGap.textContent = 'max(0, ' + row.capitalTargetKg + ' kg − ' + row.installedPlantKg + ' kg) = ' +
      row.unfundedPlantKg + ' kg';
    values.transmitterPower.textContent = 'Opening area ' + row.previousArea + ' m² across ' + timeline.shellCount +
      ' shell(s), Mercury allocation ' + timeline.allocationPercent + '% = ' + row.allocatedKW + ' kW';
    values.transmitterTarget.textContent = row.allocatedKW + ' kW × ' + timeline.transmitterSpecificMass +
      ' kg/kW = ' + row.transmitterTargetKg + ' kg';
    values.transmitterReserve.textContent = 'min(' + (row.deliveredKg - row.replacementKg - row.newPlantKg) +
      ' kg, max(0, ' + row.transmitterTargetKg + ' kg − ' + row.openingTransmitterKg + ' kg)) = ' + row.newTransmitterKg + ' kg';
    values.transmitterInstalled.textContent = row.openingTransmitterKg + ' kg + ' + row.newTransmitterKg +
      ' kg = ' + row.installedTransmitterKg + ' kg';
    values.transmitterGap.textContent = 'max(0, ' + row.transmitterTargetKg + ' kg − ' + row.installedTransmitterKg +
      ' kg) = ' + row.unfundedTransmitterKg + ' kg';
    const openingSupportKg = timeline.years[selectedYear - 1]?.cumulative.support ?? 0;
    values.stationkeepingDry.textContent = row.previousArea + ' m² × ' + filmMassPerArea + ' kg/m² + ' +
      openingSupportKg + ' kg installed support + ' + row.thruster.openingKg + ' kg thruster hardware = ' + row.openingDryKg + ' kg';
    values.stationkeepingRatio.textContent = 'expm1(' + timeline.stationkeepingDeltaV + ' m/s ÷ (' + standardGravity +
      ' m/s² × ' + timeline.stationkeepingIsp + ' s)) = ' + timeline.stationkeepingPropellantRatio + ' kg/kg';
    values.stationkeepingDemand.textContent = row.openingDryKg + ' kg × ' + timeline.stationkeepingPropellantRatio +
      ' kg/kg = ' + row.stationkeepingDemandKg + ' kg';
    const afterTransmitterKg = row.deliveredKg - row.replacementKg - row.newPlantKg - row.newTransmitterKg;
    values.stationkeepingDraw.textContent = 'min(' + afterTransmitterKg + ' kg, ' +
      row.stationkeepingDemandKg + ' kg) = ' + row.stationkeepingDrawKg + ' kg';
    values.stationkeepingShortfall.textContent = row.stationkeepingDemandKg + ' kg − ' + row.stationkeepingDrawKg +
      ' kg = ' + row.stationkeepingShortfallKg + ' kg';
    const { thruster } = row;
    values.thrusterPower.textContent = '½ × ' + row.stationkeepingDrawKg + ' kg × (' + timeline.stationkeepingExhaustSpeed +
      ' m/s)² ÷ (' + timeline.terminalEfficiency + ' × ' + modeledYearSeconds + ' s × 1000 W/kW) = ' + thruster.terminalKW + ' kW';
    values.thrusterTarget.textContent = thruster.terminalKW + ' kW × ' + timeline.thrusterSpecificMass +
      ' kg/kW = ' + thruster.targetKg + ' kg';
    values.thrusterReserve.textContent = 'min(' + (afterTransmitterKg - row.stationkeepingDrawKg) + ' kg, max(0, ' +
      thruster.targetKg + ' kg − ' + thruster.openingKg + ' kg)) = ' + thruster.reservedKg + ' kg';
    values.thrusterInstalled.textContent = thruster.openingKg + ' kg + ' + thruster.reservedKg + ' kg = ' + thruster.installedKg + ' kg';
    values.thrusterGap.textContent = 'max(0, ' + thruster.targetKg + ' kg − ' + thruster.installedKg +
      ' kg) = ' + thruster.unfundedKg + ' kg';
    const delivery = { delivered: row.deliveredKg, replacement: row.replacementKg, plant: row.newPlantKg,
      transmitter: row.newTransmitterKg, stationkeeping: row.stationkeepingDrawKg, thruster: thruster.reservedKg, support: row.supportKg, expansion: row.expansionKg };
    values.support.textContent = row.expansionPackageKg + ' kg × ' + timeline.busPercent + '% = ' + row.supportKg + ' kg';
    values.expansion.textContent = row.expansionPackageKg + ' kg − ' + row.supportKg + ' kg = ' + row.expansionKg + ' kg';
    values.deliveryBalance.textContent = deliveryBalance(delivery);
    values.cumulativeDelivery.textContent = deliveryBalance(row.cumulative);
    const zeroSupportExpression = timeline.lossFraction === 0 || recoveryPercent === 100 ?
      row.grossArea + ' m² − (' + row.installedPlantKg + ' kg + ' + row.installedTransmitterKg + ' kg) ÷ ' + filmMassPerArea + ' kg/m²' :
      row.previousArea + ' m² − ' + row.lostArea + ' m² + ((' + row.deliveredKg + ' kg − ' + row.newPlantKg + ' kg − ' + row.newTransmitterKg +
      ' kg + ' + row.recoveredKg + ' kg) ÷ ' + filmMassPerArea + ' kg/m²)';
    const activeExpression = timeline.busPercent === 0 && timeline.stationkeepingDeltaV === 0 ? zeroSupportExpression :
      'min(' + row.grossArea + ' m², ' + row.previousArea + ' m² − ' + row.lostArea + ' m² + (' +
      row.replacementKg + ' kg + ' + row.recoveredKg + ' kg + ' + row.expansionKg + ' kg) ÷ ' + filmMassPerArea + ' kg/m²)';
    values.active.textContent = activeExpression + ' = ' + row.activeArea + ' m²';
    drawFilm(retiredFilm, { retired: row.replacementNeedKg, recovered: row.recoveredKg, residue: row.unrecoveredKg },
      'retired', ['recovered', 'residue']);
    drawFilm(virginFilm, delivery, 'delivered', ['replacement', 'plant', 'transmitter', 'stationkeeping', 'thruster', 'support', 'expansion']);
    showEnergy(row);
  }

  function render() {
    if (!panel.open) return;
    rateValue.textContent = rate.value + '% per year';
    recoveryValue.textContent = recovery.value + '%';
    recovery.setAttribute('aria-valuetext', recovery.value + ' percent');
    plantMassNumber.value = plantMass.value;
    plantMass.setAttribute('aria-valuetext', kilograms.format(plantMass.valueAsNumber) + ' kilograms');
    const swarm = getSwarmAllocation();
    transmitterValue.textContent = transmitter.value + ' kg/kW';
    transmitter.setAttribute('aria-valuetext', transmitter.value + ' kilograms per kilowatt');
    busValue.textContent = bus.value + '%';
    bus.setAttribute('aria-valuetext', bus.value + ' percent of the expansion package');
    stationkeepingValue.textContent = stationkeeping.value + ' m/s per year';
    stationkeeping.setAttribute('aria-valuetext', stationkeeping.value + ' metres per second per year');
    stationkeepingIspValue.textContent = stationkeepingIsp.value + ' s';
    stationkeepingIsp.setAttribute('aria-valuetext', stationkeepingIsp.value + ' seconds');
    thrusterMassValue.textContent = thrusterMass.value + ' kg/kW input';
    thrusterMass.setAttribute('aria-valuetext', thrusterMass.value + ' kilograms per terminal kilowatt');
    efficiencyValue.textContent = efficiency.value + '%';
    efficiency.setAttribute('aria-valuetext', efficiency.value + ' percent terminal efficiency');
    const options = {
      lossPercent: rate.valueAsNumber, operatingYears: horizon.valueAsNumber,
      recoveryPercent: recovery.valueAsNumber, plantCapitalKg: plantMass.valueAsNumber,
      transmitterSpecificMass: transmitter.valueAsNumber, busPercent: bus.valueAsNumber,
      stationkeepingDeltaV: stationkeeping.valueAsNumber, stationkeepingIsp: stationkeepingIsp.valueAsNumber,
      thrusterSpecificMass: thrusterMass.valueAsNumber, thrusterEfficiencyPercent: efficiency.valueAsNumber, ...swarm
    };
    const settings = getSettings();
    powerSettings = { ...swarm, intensityKWhPerKg: intensity.valueAsNumber };
    scenarioRadius = settings.radius;
    intensityValue.textContent = intensity.value + ' kWh/kg recovered';
    intensity.setAttribute('aria-valuetext', intensity.value + ' kilowatt-hours per recovered kilogram');
    const nextPower = JSON.stringify(powerSettings);
    const next = JSON.stringify([settings, options]);
    if (next === fingerprint) {
      if (timeline && nextPower !== powerFingerprint) showEnergy(timeline.years[selectedYear]);
      powerFingerprint = nextPower;
      return;
    }
    powerFingerprint = nextPower;
    fingerprint = next;
    try {
      timeline = replacementTimeline(settings, options);
      const end = timeline.years.at(-1).year;
      selectedYear = Math.min(selectedYear ?? timeline.depletionYear, end);
      inspect.value = selectedYear;
      inspect.max = end;
      status.textContent = 'Mercury depletion in year ' + timeline.depletionYear + '. ' +
        (timeline.completionYear === null ? 'Effective coverage stays below the target in this run.' :
          'Effective coverage first reaches the target in year ' + timeline.completionYear + '.');
      results.hidden = false;
      showYear();
    } catch (error) {
      timeline = undefined;
      results.hidden = true;
      status.textContent = error.message;
    }
  }

  panel.querySelector('#download-collector-replacement').addEventListener('click', () => {
    if (!timeline) return;
    const report = [
      '# In-orbit collector replacement audit',
      '',
      'Scenario A, elapsed year ' + selectedYear + '.',
      '',
      'Annual collector loss ' + rate.value + '%',
      'In-orbit collector film recovery ' + timeline.recoveryPercent + '%',
      'Orbital recycling plant mass ' + timeline.plantCapitalKg + ' kg',
      'Orbital transmitter specific mass ' + timeline.transmitterSpecificMass + ' kg/kW',
      'Stationkeeping delta-v ' + timeline.stationkeepingDeltaV + ' m/s per year at Isp ' + timeline.stationkeepingIsp + ' s',
      'Thruster specific mass ' + timeline.thrusterSpecificMass + ' kg/kW input',
      'Thruster terminal efficiency ' + efficiency.value + '%',
      'Collector structural support ' + timeline.busPercent + '% of the expansion package',
      'Orbital recycling energy intensity ' + powerSettings.intensityKWhPerKg + ' kWh/kg recovered',
      'Swarm geometry ' + powerSettings.shellCount + ' shell(s), Mercury allocation ' + powerSettings.allocationPercent + '%',
      '',
      values.coverage.textContent,
      '',
      ...auditRows.map(field => '- **' + field.previousElementSibling.textContent + '** — ' + field.textContent),
      '',
      '- [NASA P6 degradation measurements](' + collectorLossSource + ')',
      '- [JRC photovoltaic recycling study](' + collectorRecoverySource + ')',
      '- [FRELP recycling electricity inventory](' + collectorEnergySource + ')',
      '- [NASA rack-mounted recycler mass estimate](' + orbitalPlantCapitalSource + ')',
      '- [NASA orbital transmission mass budget](' + transmitterMassSource + ')',
      '- [NASA concentrator structural mass budget](' + collectorBusSource + ')',
      '- [NASA ACE and WIND stationkeeping experience](' + stationkeepingSource + ')',
      '- [NASA ideal rocket equation](' + rocketEquationSource + ')',
      '- [NASA NEXT propulsion efficiency and specific impulse](' + electricStationkeepingSource + ')',
      '- [JPL jet-power equation](' + jetEnergySource + ')',
      '- [NASA NEXT thruster specific mass](' + thrusterMassSource + ')',
      ''
    ];
    downloadFile('collector-replacement-year-' + selectedYear + '.md', 'text/markdown;charset=utf-8', report.join('\n'));
  });

  for (const control of [horizon, rate, recovery, intensity, plantMass, transmitter]) control.addEventListener('input', render);
  for (const control of [bus, stationkeeping, stationkeepingIsp, thrusterMass, efficiency]) control.addEventListener('input', () => {
    syncAddress();
    render();
  });
  plantMassNumber.addEventListener('input', () => {
    if (!plantMassNumber.validity.valid || plantMassNumber.value === '') return;
    plantMass.value = plantMassNumber.value;
    render();
  });
  plantMassNumber.addEventListener('blur', () => { plantMassNumber.value = plantMass.value; });
  inspect.addEventListener('input', () => {
    if (!timeline || !inspect.validity.valid) return;
    selectedYear = inspect.valueAsNumber;
    showYear();
  });
  panel.addEventListener('toggle', render);
  rateValue.textContent = rate.value + '% per year';
  recoveryValue.textContent = recovery.value + '%';
  return { render, shareParameters: () => ({
    'collector-support': bus.valueAsNumber === collectorBusRange.value ? undefined : bus.valueAsNumber,
    'stationkeeping-dv': stationkeeping.valueAsNumber === stationkeepingRange.value ? undefined : stationkeeping.valueAsNumber,
    'stationkeeping-isp': stationkeepingIsp.valueAsNumber === electricStationkeepingIsp.value ? undefined : stationkeepingIsp.valueAsNumber,
    'thruster-mass': thrusterMass.valueAsNumber === thrusterMassRange.value ? undefined : thrusterMass.valueAsNumber,
    'thruster-efficiency': efficiency.valueAsNumber === thrusterEfficiencyRange.value ? undefined : efficiency.valueAsNumber
  }) };
}
