import {
  collectorLossSource, collectorRecoveryRange, collectorRecoverySource, defaultCollectorLossPercent, replacementTimeline
} from './collector-replacement.js';
import { collectorEnergyRange, collectorEnergySource, collectorRecyclingEnergy } from './collector-recycling-energy.js';
import { joulesPerKilowattHour } from './refining-energy.js';
import { maxOperatingYears } from './energy-return.js';
import { renderSankey, showQuantities } from './sankey.js';

function drawFilm(group, quantities, root, first, second) {
  renderSankey(group.querySelector('svg'), quantities, [[root], [first, second]], [[root, first], [root, second]]);
  showQuantities(group, quantities, 'kg');
}

export function collectorReplacementPanel(panel, getSettings, downloadFile, getSwarmAllocation) {
  const rate = panel.querySelector('#collector-loss');
  const rateValue = panel.querySelector('#collector-loss-value');
  const recovery = panel.querySelector('#collector-film-recovery');
  const recoveryValue = panel.querySelector('#collector-film-recovery-value');
  const intensity = panel.querySelector('#collector-recycling-intensity');
  const intensityValue = panel.querySelector('#collector-recycling-intensity-value');
  const energyGroup = panel.querySelector('#collector-orbital-energy');
  const energyStatus = panel.querySelector('#collector-orbital-energy-status');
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
    const energies = { intercepted: budget.interceptedJ, mercury: budget.mercuryJ, draw: budget.drawJ, remaining: budget.remainingJ };
    renderSankey(energyDiagram, energies, [['intercepted'], ['mercury', 'draw', 'remaining']],
      [['intercepted', 'mercury'], ['intercepted', 'draw'], ['intercepted', 'remaining']]);
    showQuantities(energyGroup, energies, 'J');
    energyStatus.textContent = budget.shortfallJ > 0 ? 'Local swarm energy falls short of recycling demand.' :
      budget.demandJ === 0 ? 'No recycling energy is required in this interval.' :
        'Local swarm energy meets recycling demand in this interval.';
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
    values.expansion.textContent = row.deliveredKg + ' kg − ' + row.replacementKg + ' kg = ' + row.expansionKg + ' kg';
    values.active.textContent = row.previousArea + ' m² − ' + row.lostArea + ' m² + ((' + row.deliveredKg +
      ' kg + ' + row.recoveredKg + ' kg) ÷ ' + filmMassPerArea + ' kg/m²) = ' + row.activeArea + ' m²';
    drawFilm(retiredFilm, { retired: row.replacementNeedKg, recovered: row.recoveredKg, residue: row.unrecoveredKg },
      'retired', 'recovered', 'residue');
    drawFilm(virginFilm, { delivered: row.deliveredKg, replacement: row.replacementKg, expansion: row.expansionKg },
      'delivered', 'replacement', 'expansion');
    showEnergy(row);
  }

  function render() {
    if (!panel.open) return;
    rateValue.textContent = rate.value + '% per year';
    recoveryValue.textContent = recovery.value + '%';
    recovery.setAttribute('aria-valuetext', recovery.value + ' percent');
    const options = {
      lossPercent: rate.valueAsNumber, operatingYears: horizon.valueAsNumber, recoveryPercent: recovery.valueAsNumber
    };
    const settings = getSettings();
    powerSettings = { ...getSwarmAllocation(), intensityKWhPerKg: intensity.valueAsNumber };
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
      ''
    ];
    downloadFile('collector-replacement-year-' + selectedYear + '.md', 'text/markdown;charset=utf-8', report.join('\n'));
  });

  for (const control of [horizon, rate, recovery, intensity]) control.addEventListener('input', render);
  inspect.addEventListener('input', () => {
    if (!timeline || !inspect.validity.valid) return;
    selectedYear = inspect.valueAsNumber;
    showYear();
  });
  panel.addEventListener('toggle', render);
  rateValue.textContent = rate.value + '% per year';
  recoveryValue.textContent = recovery.value + '%';
  return { render };
}
