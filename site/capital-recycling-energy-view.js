import { capitalRecyclingDemand, capitalRecyclingEnergyRange, capitalRecyclingEnergySource } from './capital-recycling-energy.js';
import { renderSankey, showQuantities } from './sankey.js';

const layers = [['total'], ['baseline', 'recycling']];
const links = [['total', 'baseline'], ['total', 'recycling']];

export function capitalRecyclingEnergyPanel(panel, query, changed) {
  const slider = panel.querySelector('#capital-recycling-intensity');
  const label = panel.querySelector('#capital-recycling-intensity-value');
  const energyValue = panel.querySelector('#capital-recycling-energy-value');
  const breakdown = panel.querySelector('#capital-recycling-energy-breakdown');
  const diagram = breakdown.querySelector('svg');
  const status = panel.querySelector('#capital-recycling-energy-status');
  const { min, max, value: defaultValue } = capitalRecyclingEnergyRange;
  const raw = query.get('capital-recycling-intensity');
  const saved = Number(raw);
  const initial = raw?.trim() && Number.isFinite(saved) && saved >= min && saved <= max ? saved : defaultValue;
  Object.assign(slider, { min, max, value: initial });
  panel.querySelector('#capital-recycling-energy-source').href = capitalRecyclingEnergySource;
  slider.addEventListener('input', changed);

  function render(recoveredMass, baseDemandJ) {
    const intensity = slider.valueAsNumber;
    const energy = capitalRecyclingDemand(recoveredMass, intensity, baseDemandJ);
    label.textContent = intensity.toFixed(3) + ' kWh/kg recovered';
    slider.setAttribute('aria-valuetext', intensity + ' kilowatt-hours per recovered kilogram');
    energyValue.textContent = energy.recyclingJ.toExponential() + ' J';
    const available = energy.totalDemandJ !== null;
    breakdown.hidden = !available;
    status.hidden = available;
    if (available) {
      const quantities = { total: energy.totalDemandJ, baseline: energy.baseDemandJ, recycling: energy.recyclingJ };
      renderSankey(diagram, quantities, layers, links);
      showQuantities(breakdown, quantities, 'J');
    }
    return energy;
  }

  function snapshot() {
    return slider.valueAsNumber === defaultValue ? undefined : slider.valueAsNumber;
  }

  return { render, snapshot };
}
