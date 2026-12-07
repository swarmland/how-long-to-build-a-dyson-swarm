import { launcherCapitalRange, launcherCapitalSource, launcherCapitalTimeline } from './launcher-capital.js';
import { renderSankey } from './sankey.js';
import { surfacePlantMassRange, surfacePlantSource, surfacePowerPlantTimeline } from './surface-power-plant.js';

const layers = [['harvested'], ['refined', 'slag'], ['capital', 'plant', 'launcher', 'delivered', 'undelivered']];
const links = [
  ['harvested', 'refined'], ['harvested', 'slag'],
  ['refined', 'capital'], ['refined', 'plant'], ['refined', 'launcher'], ['refined', 'delivered'], ['refined', 'undelivered']
];

export function surfacePowerPlantPanel(panel, query, changed) {
  const slider = panel.querySelector('#surface-plant-specific-mass');
  const label = panel.querySelector('#surface-plant-value');
  const status = panel.querySelector('#surface-plant-status');
  const diagram = panel.querySelector('svg');
  const massFields = [...panel.querySelectorAll('[data-plant-mass]')];
  const fieldSelectors = {
    averageKW: '#surface-plant-demand', requiredMass: '#surface-plant-required',
    installedMass: '#surface-plant-installed', unmetMass: '#surface-plant-gap'
  };
  const fields = Object.entries(fieldSelectors).map(([field, selector]) => [field, panel.querySelector(selector)]);
  const { min, max, value: defaultMass } = surfacePlantMassRange;
  const raw = query.get('surface-plant-mass');
  const saved = Number(raw);
  const value = raw?.trim() && Number.isInteger(saved) && saved >= min && saved <= max ? saved : defaultMass;
  Object.assign(slider, { min, max, value });
  panel.querySelector('#surface-plant-source').href = surfacePlantSource;
  slider.addEventListener('input', changed);

  const launcherSlider = panel.querySelector('#launcher-capital-mass');
  const launcherLabel = panel.querySelector('#launcher-capital-value');
  const launcherStatus = panel.querySelector('#launcher-capital-status');
  const launcherFields = [
    ['target', panel.querySelector('#launcher-capital-required')],
    ['installedMass', panel.querySelector('#launcher-capital-installed')],
    ['unmetMass', panel.querySelector('#launcher-capital-gap')]
  ];
  const savedLauncherMass = query.get('launcher-capital-mass');
  const parsedLauncherMass = Number(savedLauncherMass);
  const launcherRange = launcherCapitalRange;
  const launcherValue = savedLauncherMass?.trim() && Number.isInteger(parsedLauncherMass) &&
    parsedLauncherMass >= launcherRange.min && parsedLauncherMass <= launcherRange.max && parsedLauncherMass % 1000 === 0
    ? parsedLauncherMass : launcherRange.value;
  Object.assign(launcherSlider, { min: launcherRange.min, max: launcherRange.max, value: launcherValue });
  panel.querySelector('#launcher-capital-source').href = launcherCapitalSource;
  launcherSlider.addEventListener('input', changed);
  const kilograms = new Intl.NumberFormat('en-US');

  let previousFactory;
  let previousAnnual;
  let previousSlag;
  let previousOptions;
  let timeline;
  let previousPowerTimeline;
  let previousLauncherKey;
  let launcherTimeline;

  function render(year, factory, annual, slag, demandOptions, assistedPercent) {
    const specificMass = slider.valueAsNumber;
    const options = { ...demandOptions, specificMass };
    const key = JSON.stringify(options);
    if (previousFactory !== factory || previousAnnual !== annual || previousSlag !== slag || previousOptions !== key) {
      timeline = surfacePowerPlantTimeline(factory, annual, slag, options);
      previousFactory = factory;
      previousAnnual = annual;
      previousSlag = slag;
      previousOptions = key;
    }
    const row = timeline.years[year];
    label.textContent = specificMass + ' kg/kW';
    slider.setAttribute('aria-valuetext', specificMass + ' kilograms per kilowatt');
    for (const [field, element] of fields) {
      const unit = field === 'averageKW' ? ' kW' : ' kg';
      element.textContent = row[field] === null ? 'Unavailable' : row[field].toExponential() + unit;
    }
    status.textContent = row.averageKW === null ? 'Annual demand is unavailable. Enter valid mining and delivery intensities.' :
      row.unmetMass > 0 ? 'Refined material falls short of the required plant mass.' : 'Installed plant mass meets the selected year’s demand.';
    const capitalMass = launcherSlider.valueAsNumber;
    const launcherKey = capitalMass + '/' + assistedPercent;
    if (previousPowerTimeline !== timeline || previousLauncherKey !== launcherKey) {
      launcherTimeline = launcherCapitalTimeline(timeline, annual, { assistedPercent, capitalMass });
      previousPowerTimeline = timeline;
      previousLauncherKey = launcherKey;
    }
    const launcher = launcherTimeline.years[year];
    launcherLabel.textContent = kilograms.format(capitalMass) + ' kg';
    launcherSlider.setAttribute('aria-valuetext', kilograms.format(capitalMass) + ' kilograms');
    for (const [field, element] of launcherFields) element.textContent = kilograms.format(launcher[field]) + ' kg';
    if (assistedPercent === 0) {
      launcherStatus.textContent = 'Launch assistance is off.';
    } else if (capitalMass === 0) {
      launcherStatus.textContent = 'Launcher capital mass is set to zero.';
    } else if (launcher.target === 0) {
      launcherStatus.textContent = 'The capital target starts with the first planned dispatch.';
    } else if (launcher.unmetMass > 0) {
      launcherStatus.textContent = 'Refined material falls short of the launcher capital target.';
    } else {
      launcherStatus.textContent = 'The launcher capital target is funded.';
    }

    renderSankey(diagram, launcher.annual, layers, links);
    for (const element of massFields) element.textContent = launcher.annual[element.dataset.plantMass].toExponential() + ' kg';
    return { row, specificMass, launcherBudget: { row: launcher, capitalMass } };
  }

  function specificMass() {
    return slider.valueAsNumber === defaultMass ? undefined : slider.valueAsNumber;
  }

  function launcherMass() {
    return launcherSlider.valueAsNumber === launcherRange.value ? undefined : launcherSlider.valueAsNumber;
  }

  return { render, specificMass, launcherMass };
}
