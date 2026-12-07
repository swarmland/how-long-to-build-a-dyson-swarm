import { defaultUsableOrePercent, oreRefiningTimeline, usableOreSource } from './ore-refining.js';
import { defaultSlagRecoveryPercent, slagPropellantTimeline } from './slag-propellant.js';
import { renderSankey, showQuantities } from './sankey.js';

const layers = [['harvested'], ['refined', 'slag'], ['delivered', 'undelivered']];
const links = [
  ['harvested', 'refined'], ['harvested', 'slag'],
  ['refined', 'delivered'], ['refined', 'undelivered']
];

const budgetLayers = [['harvested'], ['refined', 'slag'], ['delivered', 'undelivered', 'propellant', 'residualSlag']];
const budgetLinks = [
  ['harvested', 'refined'], ['harvested', 'slag'], ['refined', 'delivered'], ['refined', 'undelivered'],
  ['slag', 'propellant'], ['slag', 'residualSlag']
];

export function oreRefiningPanel(panel, query, settings, maneuverInputs, changed) {
  const rate = panel.querySelector('#usable-ore-percent');
  const rateValue = panel.querySelector('#usable-ore-value');
  const coverage = panel.querySelector('#ore-coverage');
  const status = panel.querySelector('#ore-status');
  const diagram = panel.querySelector('svg');
  panel.querySelector('#usable-ore-source').href = usableOreSource;
  const budgetPanel = panel.querySelector('#slag-propellant');
  const recovery = budgetPanel.querySelector('#slag-recovery');
  const recoveryValue = budgetPanel.querySelector('#slag-recovery-value');
  const budgetCoverage = budgetPanel.querySelector('#slag-propellant-coverage');
  const budgetStatus = budgetPanel.querySelector('#slag-propellant-status');
  const budgetDiagram = budgetPanel.querySelector('svg');
  const budgetMasses = [...budgetPanel.querySelectorAll('[data-slag-mass]')];
  const sourceOre = query.get('ore-fraction');
  const sourceRecovery = query.get('slag-recovery');
  const savedOre = Number(sourceOre);
  const savedRecovery = Number(sourceRecovery);
  rate.value = sourceOre !== null && /^\d+(?:\.\d)?$/.test(sourceOre) && savedOre >= 0 && savedOre <= 100
    ? savedOre : defaultUsableOrePercent;
  recovery.value = sourceRecovery !== null && /^\d+$/.test(sourceRecovery) && savedRecovery >= 0 && savedRecovery <= 100
    ? savedRecovery : defaultSlagRecoveryPercent;

  let fingerprint;
  let timeline;
  let selected;
  let budgetFingerprint;
  let budgetTimeline;

  function budget() {
    const scenario = settings();
    const { planeAngle, specificImpulse } = maneuverInputs();
    const options = { usableOrePercent: rate.valueAsNumber, recoveryPercent: recovery.valueAsNumber, planeAngle, specificImpulse };
    const next = JSON.stringify([scenario, options]);
    if (next !== budgetFingerprint) {
      budgetTimeline = slagPropellantTimeline(scenario, options);
      budgetFingerprint = next;
    }
    return budgetTimeline;
  }

  function budgetRender() {
    recoveryValue.textContent = recovery.value + '% by mass';
    const current = budget();
    const row = current.years[selected];
    renderSankey(budgetDiagram, row.annual, budgetLayers, budgetLinks);
    for (const value of budgetMasses) value.textContent = row.annual[value.dataset.slagMass].toExponential() + ' kg';
    budgetCoverage.textContent = 'Year ' + selected + ' · ' + (row.area / current.areaTarget * 100) +
      '% cumulative coverage with slag propellant';
    budgetStatus.textContent = current.completionYear === null ? 'Coverage stays below the target with the available propellant.' :
      'Coverage first reaches the target in year ' + current.completionYear + ' with the available propellant.';
  }

  function render(year) {
    selected = year;
    if (!panel.open || selected === undefined) return;
    rateValue.textContent = rate.value + '% by mass';
    const scenario = settings();
    const next = JSON.stringify([scenario, rate.valueAsNumber]);
    if (next !== fingerprint) {
      timeline = oreRefiningTimeline(scenario, rate.valueAsNumber);
      fingerprint = next;
      status.textContent = timeline.completionYear === null ? 'Refined collector coverage stays below the target.' :
        'Refined collector coverage first reaches the target in year ' + timeline.completionYear + '.';
    }
    const row = timeline.years[selected];
    renderSankey(diagram, row.annual, layers, links);
    showQuantities(panel, row.annual, 'kg');
    coverage.textContent = 'Year ' + selected + ' · ' + (row.area / timeline.areaTarget * 100) +
      '% cumulative collector coverage';
    budgetRender();
  }

  for (const input of [rate, recovery]) {
    input.addEventListener('input', () => {
      render(selected);
      changed();
    });
  }
  panel.addEventListener('toggle', () => render(selected));
  rateValue.textContent = rate.value + '% by mass';
  recoveryValue.textContent = recovery.value + '% by mass';
  function snapshot() {
    return {
      ...(rate.valueAsNumber === defaultUsableOrePercent ? {} : { oreFraction: rate.valueAsNumber }),
      ...(recovery.valueAsNumber === defaultSlagRecoveryPercent ? {} : { slagRecovery: recovery.valueAsNumber })
    };
  }
  return { render, budget, snapshot };
}
