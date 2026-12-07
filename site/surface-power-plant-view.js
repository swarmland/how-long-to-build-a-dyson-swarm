import { renderSankey } from './sankey.js';
import { surfacePlantMassRange, surfacePlantSource, surfacePowerPlantTimeline } from './surface-power-plant.js';

const layers = [['harvested'], ['refined', 'slag'], ['capital', 'plant', 'delivered', 'undelivered']];
const links = [
  ['harvested', 'refined'], ['harvested', 'slag'],
  ['refined', 'capital'], ['refined', 'plant'], ['refined', 'delivered'], ['refined', 'undelivered']
];

export function surfacePowerPlantPanel(panel, query, changed) {
  const slider = panel.querySelector('input');
  const label = panel.querySelector('output');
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

  let previousFactory;
  let previousAnnual;
  let previousSlag;
  let previousOptions;
  let timeline;

  function render(year, factory, annual, slag, demandOptions) {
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
    renderSankey(diagram, row.annual, layers, links);
    for (const element of massFields) element.textContent = row.annual[element.dataset.plantMass].toExponential() + ' kg';
    return { row, specificMass };
  }

  function specificMass() {
    return slider.valueAsNumber === defaultMass ? undefined : slider.valueAsNumber;
  }

  return { render, specificMass };
}
