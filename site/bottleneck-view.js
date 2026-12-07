import { materialBottlenecks } from './material-bottlenecks.js';

const bands = [
  ['delivered', '#98e4d0'],
  ['undelivered', '#fbcd8d'],
  ['curtailed', '#c7b2ef']
];

function drawChart(canvas, annual, selected) {
  const { width, height } = canvas.getBoundingClientRect();
  if (!width || !height) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.font = '12px sans-serif';

  const end = annual.at(-1).year;
  const max = Math.max(...annual.map(row => row.potential));
  const tick = 10 ** Math.floor(Math.log10(max));
  const peak = Math.ceil(max / tick) * tick;
  const ticks = [0, peak / 2, peak].map(value => value === 0 ? '0' : value.toExponential(1));
  const left = Math.ceil(Math.max(...ticks.map(label => ctx.measureText(label).width))) + 8;
  const right = width - Math.ceil(ctx.measureText(String(end)).width / 2) - 5;
  const bottom = height - 25;
  const x = year => left + (right - left) * year / end;
  const y = mass => bottom - (bottom - 10) * mass / peak;

  ctx.textAlign = 'right';
  for (const [index, label] of ticks.entries()) {
    const line = y(peak * index / 2);
    ctx.fillStyle = '#dce3df';
    ctx.fillText(label, left - 4, line + 4);
    ctx.beginPath();
    ctx.moveTo(left, line);
    ctx.lineTo(right, line);
    ctx.strokeStyle = '#43515a';
    ctx.stroke();
  }
  const lower = annual.map(() => 0);
  for (const [key, color] of bands) {
    ctx.beginPath();
    ctx.moveTo(x(0), y(lower[0] + annual[0][key]));
    for (let i = 1; i < annual.length; i++) ctx.lineTo(x(i), y(lower[i] + annual[i][key]));
    for (let i = annual.length - 1; i >= 0; i--) ctx.lineTo(x(i), y(lower[i]));
    ctx.closePath();
    ctx.fillStyle = color;
    ctx.fill();
    for (const row of annual) lower[row.year] += row[key];
  }

  ctx.textAlign = 'center';
  ctx.fillStyle = '#dce3df';
  for (const year of [0, Math.floor(end / 2), end]) ctx.fillText(year, x(year), height - 6);
  ctx.beginPath();
  ctx.moveTo(x(selected), 10);
  ctx.lineTo(x(selected), bottom);
  ctx.strokeStyle = '#e9f0ef';
  ctx.setLineDash([4, 4]);
  ctx.stroke();
}

export function bottleneckPanel(panel, settings, downloadCsv) {
  const canvas = panel.querySelector('canvas');
  const yearInput = panel.querySelector('#bottleneck-year');
  const table = panel.querySelector('tbody');
  const readout = panel.querySelector('output');
  let result;
  let fingerprint;
  let selected;

  function updateInspection() {
    const { delivered, undelivered, curtailed, potential } = result.annual[selected];
    yearInput.value = selected;
    readout.textContent = [
      ['Delivered film', delivered], ['Delivery losses', undelivered],
      ['Harvest curtailed', curtailed], ['Potential harvest', potential]
    ].map(([label, mass]) => label + ' ' + mass.toExponential(4) + ' kg').join(' · ');
    drawChart(canvas, result.annual, selected);
  }

  function render() {
    if (!panel.open) return;
    const scenario = settings();
    const nextFingerprint = JSON.stringify(scenario);
    if (nextFingerprint !== fingerprint) {
      const inspectEnd = !result || selected === result.depletionYear;
      result = materialBottlenecks(scenario);
      fingerprint = nextFingerprint;
      selected = inspectEnd ? result.depletionYear : Math.min(selected, result.depletionYear);
      yearInput.max = result.depletionYear;

      const milestones = result.coverage.map(({ percent, year }) => [percent + '% of target coverage', year]);
      milestones.push(['Usable material depleted', result.depletionYear]);
      table.replaceChildren(...milestones.map(([label, year]) => {
        const row = document.createElement('tr');
        const heading = document.createElement('th');
        heading.scope = 'row';
        heading.textContent = label;
        const value = row.insertCell();
        value.textContent = year ?? 'Unreachable';
        row.prepend(heading);
        return row;
      }));
    }
    updateInspection();
  }

  yearInput.addEventListener('input', () => {
    if (!yearInput.validity.valid) return;
    selected = yearInput.valueAsNumber;
    updateInspection();
  });
  yearInput.addEventListener('blur', () => { yearInput.value = selected; });
  panel.addEventListener('toggle', () => {
    if (panel.open) render();
    else {
      table.replaceChildren();
      fingerprint = undefined;
    }
  });
  new ResizeObserver(() => {
    if (panel.open && result) drawChart(canvas, result.annual, selected);
  }).observe(canvas);

  panel.querySelector('button').addEventListener('click', () => {
    const { doubling, efficiency, thickness, seedRate, usableMass, density, radius } = settings();
    downloadCsv('mercury-swarm-bottlenecks.csv', [
      'year', 'potential_harvest_kg', 'harvested_kg', 'curtailed_harvest_kg', 'delivery_loss_kg', 'delivered_film_kg',
      'doubling_years', 'delivery_percent', 'thickness_um', 'initial_harvest_million_kg_per_year',
      'usable_mercury_percent', 'density_kg_per_m3', 'orbital_radius_thousand_km'
    ], result.annual.map(({ year, potential, harvested, curtailed, undelivered, delivered }) => [
      year, potential, harvested, curtailed, undelivered, delivered, doubling, efficiency, thickness, seedRate,
      usableMass, density, radius
    ]));
  });
  return { render };
}
