import { radiatorCapitalRange, radiatorCapitalSource, radiatorCapitalTimeline } from './radiator-capital.js';

export function radiatorCapitalPanel(panel, query, changed) {
  const slider = panel.querySelector('#radiator-specific-mass');
  const label = panel.querySelector('#radiator-specific-mass-value');
  const fields = {
    thermalKW: panel.querySelector('#radiator-heat'),
    requiredMass: panel.querySelector('#radiator-required'),
    installedMass: panel.querySelector('#radiator-installed'),
    unmetMass: panel.querySelector('#radiator-gap')
  };
  const { min, max, value: defaultMass } = radiatorCapitalRange;
  const raw = query.get('radiator-specific-mass');
  const saved = Number(raw);
  const initial = raw?.trim() && Number.isFinite(saved) && saved >= min && saved <= max ? saved : defaultMass;
  Object.assign(slider, { min, max, value: initial });
  panel.querySelector('#radiator-source').href = radiatorCapitalSource;
  slider.addEventListener('input', changed);
  let priorReceiver;
  let priorSettings;
  let timeline;

  function render(year, receiver, plant, equipment, recyclingIntensity) {
    const specificMass = slider.valueAsNumber;
    const fingerprint = JSON.stringify([specificMass, recyclingIntensity]);
    if (priorReceiver !== receiver || priorSettings !== fingerprint) {
      timeline = radiatorCapitalTimeline(receiver, plant, equipment, { specificMass, recyclingIntensity });
      priorReceiver = receiver;
      priorSettings = fingerprint;
    }
    const row = timeline.years[year];
    label.textContent = specificMass + ' kg/kW thermal';
    slider.setAttribute('aria-valuetext', specificMass + ' kilograms per thermal kilowatt');
    for (const [name, field] of Object.entries(fields)) {
      const value = row[name];
      field.textContent = value === null ? 'Unavailable' : value.toExponential() + (name === 'thermalKW' ? ' kW' : ' kg');
    }
    return { row, specificMass };
  }

  function snapshot() {
    return slider.valueAsNumber === defaultMass ? undefined : slider.valueAsNumber;
  }

  return { render, snapshot };
}
