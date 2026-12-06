import { simulate, defaults, targetArea } from './model.js';

const settings = { ...defaults };
const controls = document.querySelector('#controls');
const canvas = document.querySelector('canvas');
const reference = simulate(defaults);
const fromDisk = location.protocol === 'file:';
const query = new URLSearchParams(fromDisk ? location.hash.slice(1) : location.search);
const scaleChoice = document.querySelector('#vertical-scale');
scaleChoice.value = query.get('scale') === 'linear' ? 'linear' : 'log';
scaleChoice.addEventListener('change', () => {
  syncAddress();
  chart();
});
let current;
const inspector = document.querySelector('#inspect-year');
const yearParam = query.get('year');
const yearNumber = Number(yearParam);
let inspectedYear = /^\d+$/.test(yearParam ?? '') && Number.isSafeInteger(yearNumber) ? yearNumber : 0;

function syncAddress() {
  const url = new URL(location.href);
  const params = fromDisk ? new URLSearchParams(url.hash.slice(1)) : url.searchParams;
  const parameters = { ...settings, year: inspectedYear, scale: scaleChoice.value };
  const omitted = { ...defaults, year: 0, scale: 'log' };
  for (const [name, value] of Object.entries(parameters)) {
    if (value === omitted[name]) params.delete(name);
    else params.set(name, value);
  }
  if (fromDisk) url.hash = params.toString();
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
document.querySelector('#download-series').addEventListener('click', () => {
  const header = 'year,harvested_kg,launched_kg,collector_area_m2,doubling_years,delivery_percent,thickness_um';
  const rows = current.years.map(({ year, harvested, launched, area }) =>
    [year, harvested, launched, area, settings.doubling, settings.efficiency, settings.thickness].join(','));
  const file = new Blob([[header, ...rows, ''].join('\r\n')], { type: 'text/csv;charset=utf-8' });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'mercury-swarm.csv';
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
});
function rowValues(row) {
  return [row.harvested, row.launched, row.area / 1e6].map(value => value.toExponential(4));
}
const targetPercent = new Intl.NumberFormat('en-US', { style: 'percent', maximumSignificantDigits: 4 });
function describeCoverage(area) {
  const text = targetPercent.format(area / targetArea);
  if (text === '100%' && area !== targetArea) {
    return area < targetArea ? 'just under 100%' : 'just over 100%';
  }
  return text;
}
function updateInspection() {
  syncAddress();
  const row = current.years[inspectedYear];
  const baseline = reference.years[Math.min(inspectedYear, reference.years.length - 1)];
  document.querySelector('#year-comparison').textContent = 'At year ' + inspectedYear +
    ', the current scenario covers ' + describeCoverage(row.area) +
    ' of the target. The default covers ' + describeCoverage(baseline.area) + '.';
  const [harvested, launched, area] = rowValues(row);
  document.querySelector('#year-values').textContent =
    harvested + ' kg harvested · ' + launched + ' kg launched · ' + area + ' km² of collectors';
}
const inspectOutcome = document.querySelector('#inspect-outcome');
inspectOutcome.addEventListener('click', () => {
  inspectedYear = current.completionYear ?? current.years.at(-1).year;
  inspector.value = inspectedYear;
  updateInspection();
  chart();
});
inspector.addEventListener('input', () => {
  if (!inspector.validity.valid || !Number.isInteger(inspector.valueAsNumber)) return;
  inspectedYear = inspector.valueAsNumber;
  updateInspection();
  chart();
});
inspector.addEventListener('change', () => {
  const requested = inspector.valueAsNumber;
  if (Number.isFinite(requested)) {
    inspectedYear = Math.min(current.years.length - 1, Math.max(0, Math.round(requested)));
  }
  inspector.value = inspectedYear;
  updateInspection();
  chart();
});
for (const [key, title, min, max, unit] of [
  ['doubling', 'Factory doubling time', 1, 50, 'years'],
  ['efficiency', 'Launch efficiency', 0, 100, '%'],
  ['thickness', 'Collector thickness', 1, 5000, 'μm']
]) {
  const group = document.createElement('div');
  group.className = 'scenario-control';
  group.innerHTML = '<label></label><div class="quantity"><input type="number" required step="1"><span></span></div><input type="range">';
  const label = group.querySelector('label');
  label.textContent = title;
  label.htmlFor = key;
  const exact = group.querySelector('input[type=number]');
  exact.setAttribute('aria-label', title + ' in ' + unit);
  const unitLabel = group.querySelector('span');
  unitLabel.id = key + '-unit';
  unitLabel.textContent = unit;
  const input = group.querySelector('input[type=range]');
  input.id = key;
  input.setAttribute('aria-label', title);
  input.setAttribute('aria-describedby', unitLabel.id);
  const raw = query.get(key);
  const requested = Number(raw);
  if (raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(requested) && requested >= min && requested <= max) {
    settings[key] = requested;
  }
  Object.assign(input, { min, max, value: settings[key] });
  Object.assign(exact, { min, max, value: settings[key] });
  function update(value) {
    settings[key] = value;
    input.value = value;
    if (exact.valueAsNumber !== value) exact.value = value;
    render();
  }
  input.oninput = () => update(input.valueAsNumber);
  exact.oninput = () => {
    if (exact.validity.valid) update(exact.valueAsNumber);
  };
  exact.onblur = () => { exact.value = settings[key]; };
  controls.append(group);
}

function chart() {
  const { width, height } = canvas.getBoundingClientRect();
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  const last = current.years.at(-1);
  // Round the horizon up to an integral century.
  const referenceEnd = reference.years.at(-1);
  const horizon = Math.ceil(Math.max(last.year, referenceEnd.year) / 100) * 100;
  const peak = Math.max(100, Math.max(last.area, referenceEnd.area) / targetArea * 100);
  const linear = scaleChoice.value === 'linear';
  const magnitude = 10 ** Math.floor(Math.log10(peak));
  const maxPercent = linear ? Math.ceil(peak / magnitude) * magnitude : 10 ** Math.ceil(Math.log10(peak));
  const ticks = linear ? [0, 1, 2, 3, 4].map(i => i * maxPercent / 4) :
    [0, 1, 10, 100, 1000, 10000, 100000, 1000000].filter(p => p <= maxPercent);
  const y = p => {
    const fraction = linear ? p / maxPercent : Math.log1p(p) / Math.log1p(maxPercent);
    return height - 28 - fraction * (height - 42);
  };
  ctx.font = '12px sans-serif';
  const widestTick = Math.max(...ticks.map(p => ctx.measureText(p + '%').width));
  const plotLeft = Math.ceil(widestTick) + 8;
  const plotRight = width - Math.ceil(ctx.measureText(String(horizon)).width / 2) - 4;
  const x = t => plotLeft + t / horizon * (plotRight - plotLeft);
  function gridLine(percent, color) {
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(x(0), y(percent)); ctx.lineTo(x(horizon), y(percent)); ctx.stroke();
  }
  for (const p of ticks) {
    ctx.fillStyle = '#dce3df'; ctx.textAlign = 'right'; ctx.fillText(p + '%', plotLeft - 4, y(p) + 4);
    gridLine(p, '#43515a');
  }
  gridLine(100, '#c19b65');
  ctx.textAlign = 'center';
  for (const t of [0, horizon / 2, horizon]) ctx.fillText(t, x(t), height - 6);
  function drawSeries(series, color, dash, lineWidth) {
    ctx.beginPath();
    for (const row of series.years) ctx.lineTo(x(row.year), y(100 * row.area / targetArea));
    ctx.lineTo(x(horizon), y(100 * series.years.at(-1).area / targetArea));
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  drawSeries(current, '#98e4d0', [], 3);
  drawSeries(reference, '#fbcd8d', [7, 5], 1.5);
  const row = current.years[inspectedYear];
  ctx.setLineDash([]);
  ctx.beginPath();
  ctx.arc(x(row.year), y(100 * row.area / targetArea), 4, 0, 2 * Math.PI);
  ctx.fillStyle = '#14222b';
  ctx.fill();
  ctx.strokeStyle = '#ffffff';
  ctx.stroke();
}
const annualResults = document.querySelector('#annual-results');
const tableBody = annualResults.querySelector('tbody');
function renderAnnualTable() {
  tableBody.innerHTML = current.years.map(r =>
    '<tr><td>' + [r.year, ...rowValues(r)].join('</td><td>') + '</td></tr>').join('');
}
annualResults.addEventListener('toggle', () => {
  if (annualResults.open) renderAnnualTable();
  else tableBody.replaceChildren();
});

function render() {
  current = simulate(settings);
  const last = current.years.at(-1);
  document.querySelector('#result').textContent = current.completionYear === null ? 'Unreachable' : current.completionYear + ' years';
  let comparison = 'Default reaches the target in ' + reference.completionYear + ' years.';
  if (current.completionYear !== null) {
    const delta = current.completionYear - reference.completionYear;
    comparison = delta === 0 ? 'Same completion year as the default.' :
      Math.abs(delta) + (Math.abs(delta) === 1 ? ' year ' : ' years ') + (delta < 0 ? 'earlier' : 'later') + ' than the default (' + reference.completionYear + ' years).';
  }
  document.querySelector('#comparison').textContent = comparison;
  document.querySelector('#summary').textContent = 'Mercury is exhausted in year ' + last.year + ', yielding ' + describeCoverage(last.area) + ' of the target.';
  if (current.completionYear === null) {
    const explanation = settings.efficiency === 0
      ? 'At 0% launch efficiency, no collector material reaches orbit.'
      : 'At this launch efficiency, the available mass can cover the target with film up to ' +
        current.maxThicknessMicrons + ' μm thick.';
    document.querySelector('#summary').textContent += ' ' + explanation;
  }
  inspectOutcome.textContent = current.completionYear === null ? 'Inspect depletion year' : 'Inspect first year at target';
  inspector.max = last.year;
  inspectedYear = Math.min(inspectedYear, last.year);
  inspector.value = inspectedYear;
  updateInspection();
  if (annualResults.open) renderAnnualTable();
  chart();
}
new ResizeObserver(chart).observe(canvas);
render();
