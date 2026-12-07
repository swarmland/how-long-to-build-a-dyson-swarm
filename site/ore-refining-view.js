import { factoryCapitalRange, factoryCapitalSource, factoryCapitalTimeline } from './factory-capital.js';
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

const capitalLayers = [['harvested'], ['refined', 'slag'], ['capital', 'delivered', 'undelivered']];
const capitalLinks = [
  ['harvested', 'refined'], ['harvested', 'slag'], ['refined', 'capital'],
  ['refined', 'delivered'], ['refined', 'undelivered']
];

export function oreRefiningPanel(panel, query, settings, maneuverInputs, changed) {
  const rate = panel.querySelector('#usable-ore-percent');
  const rateValue = panel.querySelector('#usable-ore-value');
  const coverage = panel.querySelector('#ore-coverage');
  const status = panel.querySelector('#ore-status');
  const diagram = panel.querySelector(':scope > svg');
  const quantities = panel.querySelector(':scope > .flow-values');
  panel.querySelector('#usable-ore-source').href = usableOreSource;
  const budgetPanel = panel.querySelector('#slag-propellant');
  const recovery = budgetPanel.querySelector('#slag-recovery');
  const recoveryValue = budgetPanel.querySelector('#slag-recovery-value');
  const budgetCoverage = budgetPanel.querySelector('#slag-propellant-coverage');
  const budgetStatus = budgetPanel.querySelector('#slag-propellant-status');
  const budgetDiagram = budgetPanel.querySelector('svg');
  const budgetMasses = [...budgetPanel.querySelectorAll('[data-slag-mass]')];
  const capitalPanel = panel.querySelector('#factory-capital');
  const capitalSlider = capitalPanel.querySelector('#factory-capital-ratio');
  const capitalLabel = capitalPanel.querySelector('#factory-capital-value');
  const capitalStatus = capitalPanel.querySelector('#factory-capital-status');
  const capitalCoverage = capitalPanel.querySelector('#factory-capital-coverage');
  const capitalDiagram = capitalPanel.querySelector('svg');
  const capitalMasses = [...capitalPanel.querySelectorAll('[data-capital-mass]')];
  const stockFields = Object.fromEntries(['required', 'installed', 'gap'].map(key =>
    [key, capitalPanel.querySelector('#factory-capital-' + key)]));
  const { min: minCapital, max: maxCapital, value: defaultCapital } = factoryCapitalRange;
  const rawCapital = query.get('capital-ratio');
  const savedCapital = Number(rawCapital);
  const initialCapital = rawCapital?.trim() && Number.isFinite(savedCapital) &&
    savedCapital >= minCapital && savedCapital <= maxCapital ? savedCapital : defaultCapital;
  Object.assign(capitalSlider, { min: minCapital, max: maxCapital, value: initialCapital });
  capitalPanel.querySelector('#factory-capital-source').href = factoryCapitalSource;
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
  let capitalFingerprint;
  let capitalTimeline;

  function capitalBudget() {
    const scenario = settings();
    const ratio = capitalSlider.valueAsNumber;
    const next = JSON.stringify([scenario, rate.valueAsNumber, ratio]);
    if (next !== capitalFingerprint) {
      capitalTimeline = factoryCapitalTimeline(scenario, rate.valueAsNumber, ratio);
      capitalFingerprint = next;
    }
    return capitalTimeline;
  }

  function renderCapital() {
    const current = capitalBudget();
    const row = current.years[selected];
    capitalLabel.textContent = current.capitalRatio.toFixed(2) + ' kg per kg/year';
    capitalSlider.setAttribute('aria-valuetext', current.capitalRatio + ' kilograms per kilogram per year');
    stockFields.required.textContent = row.requiredCapital.toExponential() + ' kg';
    stockFields.installed.textContent = row.installedCapital.toExponential() + ' kg';
    stockFields.gap.textContent = row.unmetCapital.toExponential() + ' kg';
    renderSankey(capitalDiagram, row.annual, capitalLayers, capitalLinks);
    for (const value of capitalMasses) value.textContent = row.annual[value.dataset.capitalMass].toExponential() + ' kg';
    capitalCoverage.textContent = 'Year ' + selected + ' · ' + (row.area / current.areaTarget * 100) +
      '% cumulative coverage with capital reserves';
    capitalStatus.textContent = current.completionYear === null ? 'Coverage stays below the target after equipment investment.' :
      'Coverage first reaches the target in year ' + current.completionYear + ' after equipment investment.';
  }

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
    showQuantities(quantities, row.annual, 'kg');
    coverage.textContent = 'Year ' + selected + ' · ' + (row.area / timeline.areaTarget * 100) +
      '% cumulative collector coverage';
    budgetRender();
    renderCapital();
  }

  for (const input of [rate, recovery, capitalSlider]) {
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
      ...(recovery.valueAsNumber === defaultSlagRecoveryPercent ? {} : { slagRecovery: recovery.valueAsNumber }),
      ...(capitalSlider.valueAsNumber === defaultCapital ? {} : { capitalRatio: capitalSlider.valueAsNumber })
    };
  }
  return { render, budget, capitalBudget, snapshot };
}
