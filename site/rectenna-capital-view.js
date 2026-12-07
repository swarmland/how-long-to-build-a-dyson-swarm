import { rectennaCapitalRange, rectennaCapitalSource, rectennaCapitalTimeline } from './rectenna-capital.js';

export function rectennaCapitalPanel(panel, query, changed) {
  const slider = panel.querySelector('#rectenna-specific-mass');
  const label = panel.querySelector('#rectenna-specific-mass-value');
  const fields = {
    receivedKW: panel.querySelector('#rectenna-received'),
    requiredMass: panel.querySelector('#rectenna-required'),
    installedMass: panel.querySelector('#rectenna-installed'),
    unmetMass: panel.querySelector('#rectenna-gap')
  };
  const { min, max, value: defaultMass } = rectennaCapitalRange;
  const raw = query.get('rectenna-specific-mass');
  const saved = Number(raw);
  const initial = raw?.trim() && Number.isFinite(saved) && saved >= min && saved <= max ? saved : defaultMass;
  Object.assign(slider, { min, max, value: initial });
  panel.querySelector('#rectenna-source').href = rectennaCapitalSource;
  slider.addEventListener('input', changed);
  let priorEquipment;
  let priorOrbit;
  let priorSettings;
  let timeline;

  function render(year, equipment, orbitalYears, radius, power) {
    const specificMass = slider.valueAsNumber;
    const settings = { ...power, specificMass };
    const fingerprint = JSON.stringify([radius, settings]);
    if (priorEquipment !== equipment || priorOrbit !== orbitalYears || priorSettings !== fingerprint) {
      timeline = rectennaCapitalTimeline(equipment, orbitalYears, radius, settings);
      priorEquipment = equipment;
      priorOrbit = orbitalYears;
      priorSettings = fingerprint;
    }
    const row = timeline.years[year];
    label.textContent = specificMass + ' kg/kW';
    slider.setAttribute('aria-valuetext', specificMass + ' kilograms per kilowatt');
    for (const [name, field] of Object.entries(fields)) {
      field.textContent = row[name].toExponential() + (name === 'receivedKW' ? ' kW' : ' kg');
    }
    return { row, specificMass, timeline };
  }

  function snapshot() {
    return slider.valueAsNumber === defaultMass ? undefined : slider.valueAsNumber;
  }

  return { render, snapshot };
}
