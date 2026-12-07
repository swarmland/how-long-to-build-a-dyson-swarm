import { auditAtYear, mercuryMass } from './model.js';

const labels = {
  growth: 'Factory growth rate',
  potential: 'Uncapped harvest',
  limit: 'Usable Mercury limit',
  harvested: 'Cumulative harvest',
  delivered: 'Delivered mass',
  film: 'Film mass per area',
  area: 'Collector area',
  target: 'Target sphere area',
  coverage: 'Target coverage'
};

export function equationAuditPanel(panel) {
  const list = panel.querySelector('dl');
  const chosenYear = panel.querySelector('#equation-year');
  const cap = panel.querySelector('#equation-cap');
  let current;
  const rows = Object.fromEntries(Object.entries(labels).map(([key, label]) => {
    const group = document.createElement('div');
    const heading = document.createElement('dt');
    heading.textContent = label;
    const content = document.createElement('dd');
    const expression = document.createElement('span');
    const result = document.createElement('strong');
    result.dataset.equationResult = key;
    content.append(expression, result);
    group.append(heading, content);
    list.append(group);
    return [key, { expression, result }];
  }));

  function draw() {
    if (!panel.open || !current) return;
    const { year, settings } = current;
    const { model, sample, potential, coverageFraction } = auditAtYear(settings, year);
    const { doubling, growth, initialRate, massLimit, usableMass, deliveryFraction,
      density, thickness, filmMassPerArea, orbitalRadiusMeters, areaTarget } = model;
    const equations = {
      growth: [`ln(2) ÷ ${doubling} yr`, `${growth} yr⁻¹`],
      potential: [`(${initialRate} kg/yr × expm1(${growth} yr⁻¹ × ${year} yr)) ÷ ${growth} yr⁻¹`, `${potential} kg`],
      limit: [`${mercuryMass} kg × ${usableMass}%`, `${massLimit} kg`],
      harvested: [`min(${potential} kg, ${massLimit} kg)`, `${sample.harvested} kg`],
      delivered: [`${sample.harvested} kg × ${deliveryFraction}`, `${sample.launched} kg`],
      film: [`${density} kg/m³ × ${thickness} μm × 1e−6 m/μm`, `${filmMassPerArea} kg/m²`],
      area: [`${sample.launched} kg ÷ ${filmMassPerArea} kg/m²`, `${sample.area} m²`],
      target: [`4 × π × (${orbitalRadiusMeters} m)²`, `${areaTarget} m²`],
      coverage: [`(${sample.area} m² ÷ ${areaTarget} m²) in percent`, `${coverageFraction * 100}%`]
    };
    for (const [key, [substitution, value]] of Object.entries(equations)) {
      rows[key].expression.textContent = substitution + ' = ';
      rows[key].result.textContent = value;
    }
    chosenYear.textContent = year;
    cap.textContent = potential >= massLimit ? 'Harvest is at the usable Mercury limit.' :
      'Harvest is below the usable Mercury limit.';
  }

  panel.addEventListener('toggle', draw);
  return {
    render(year, settings) {
      current = { year, settings };
      draw();
    }
  };
}
