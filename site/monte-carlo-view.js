import { scenarioRanges } from './model.js';
import { isSamplingInterval, monteCarloDefaults, monteCarloLimits, runMonteCarlo } from './monte-carlo.js';

const traces = [
  ['p10', '#fbcd8d', [6, 4]],
  ['p50', '#98e4d0', []],
  ['p90', '#c7b2ef', [2, 3]]
];

const boundUnits = {
  doubling: 'doubling_years',
  efficiency: 'delivery_percent',
  thickness: 'thickness_um',
  seedRate: 'initial_harvest_million_kg_per_year',
  usableMass: 'usable_mercury_percent',
  density: 'density_kg_per_m3',
  radius: 'orbital_radius_thousand_km'
};

function provenance(result, state) {
  const bounds = Object.entries(result.bounds);
  return {
    columns: ['seed', 'uncertainty_spread_percent', 'sample_count', 'reachable_count',
      ...bounds.flatMap(([key]) => [boundUnits[key] + '_min', boundUnits[key] + '_max'])],
    values: [state.seed, state.uncertaintyPercent, result.sampleCount, result.completedCount,
      ...bounds.flatMap(([, interval]) => interval)]
  };
}

function exportMonteCarlo(result, state, downloadCsv) {
  const { columns, values } = provenance(result, state);
  const completion = traces.map(([key]) => result.completion[key] ?? 'unreachable');
  const rows = result.years.map(({ year, p10, p50, p90 }) => [year, p10, p50, p90, ...completion, ...values]);
  downloadCsv('mercury-swarm-monte-carlo.csv', [
    'year', 'coverage_p10_percent', 'coverage_p50_percent', 'coverage_p90_percent',
    'completion_p10_year', 'completion_p50_year', 'completion_p90_year', ...columns
  ], rows);
}

function exportHistogram(result, state, downloadCsv) {
  const { columns, values } = provenance(result, state);
  const rows = result.histogram.bins.map(bin => ['reached', bin.startYear, bin.endYear, bin.count, ...values]);
  rows.push(['unreachable', '', '', result.histogram.unreachableCount, ...values]);
  downloadCsv('mercury-swarm-completion-histogram.csv', ['outcome', 'start_year', 'end_year', 'count', ...columns], rows);
}

function exportDrivers(result, state, downloadCsv) {
  const { columns, values } = provenance(result, state);
  const rows = result.drivers.map(({ key, rho }, i) => [key, i + 1, rho ?? 'unavailable', ...values]);
  downloadCsv('mercury-swarm-completion-drivers.csv', ['input', 'display_order', 'spearman_rho', ...columns], rows);
}

function diagnosticRow(label, value, width, left = 0) {
  const item = document.createElement('li');
  const title = document.createElement('span');
  title.textContent = label;
  const track = document.createElement('span');
  track.className = 'mc-diagnostic-track';
  track.setAttribute('aria-hidden', 'true');
  if (width !== null) {
    const bar = document.createElement('span');
    bar.style.width = width + '%';
    bar.style.left = left + '%';
    track.append(bar);
  }
  const number = document.createElement('span');
  number.className = 'mc-diagnostic-value';
  number.textContent = value;
  item.append(title, track, number);
  return item;
}

function renderDiagnostics(panel, result, fields) {
  const histogram = panel.querySelector('#mc-histogram');
  const bins = result.histogram.bins.map(({ startYear, endYear, count }) => {
    const label = startYear === endYear ? 'Year ' + startYear : 'Years ' + startYear + '–' + endYear;
    return diagnosticRow(label, count, 100 * count / result.sampleCount);
  });
  const unreachableCount = result.histogram.unreachableCount;
  const unreachable = diagnosticRow('Unreachable', unreachableCount, 100 * unreachableCount / result.sampleCount);
  unreachable.className = 'mc-unreachable';
  histogram.replaceChildren(...bins, unreachable);

  const drivers = panel.querySelector('#mc-drivers');
  const coefficient = new Intl.NumberFormat('en-US', { signDisplay: 'exceptZero', minimumFractionDigits: 3, maximumFractionDigits: 3 });
  drivers.replaceChildren(...result.drivers.map(({ key, rho }) => {
    const [, title] = fields.find(([field]) => field === key);
    const width = rho === null ? null : Math.abs(rho) * 50;
    return diagnosticRow(title, rho === null ? 'Unavailable' : coefficient.format(rho), width, rho < 0 ? 50 - width : 50);
  }));
}

function drawCoverage(canvas, years, inspected) {
  const { width, height } = canvas.getBoundingClientRect();
  if (width === 0 || height === 0) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.font = '12px sans-serif';
  const final = years.at(-1);
  const magnitude = Math.ceil(Math.log10(Math.max(100, final.p90)));
  const maxPercent = 10 ** magnitude;
  const labels = [0, ...Array.from({ length: magnitude + 1 }, (_, n) => 10 ** n)].map(value =>
    [value, (value >= 1e6 ? value.toExponential() : value) + '%']);
  const left = Math.ceil(Math.max(...labels.map(([, label]) => ctx.measureText(label).width))) + 8;
  const right = width - Math.ceil(ctx.measureText(String(final.year)).width / 2) - 4;
  const top = 12;
  const bottom = height - 26;
  const x = year => left + (right - left) * year / Math.max(1, final.year);
  const y = percent => bottom - (bottom - top) * Math.log1p(percent) / Math.log1p(maxPercent);
  ctx.textAlign = 'right';
  for (const [value, label] of labels) {
    ctx.fillStyle = '#dce3df';
    ctx.fillText(label, left - 4, y(value) + 4);
    ctx.beginPath();
    ctx.moveTo(left, y(value));
    ctx.lineTo(right, y(value));
    ctx.strokeStyle = value === 100 ? '#c19b65' : '#43515a';
    ctx.stroke();
  }
  ctx.textAlign = 'center';
  for (const year of new Set([0, Math.floor(final.year / 2), final.year])) {
    ctx.fillText(String(year), x(year), height - 6);
  }
  ctx.beginPath();
  for (const row of years) ctx.lineTo(x(row.year), y(row.p90));
  for (let index = years.length - 1; index >= 0; index--) {
    const row = years[index];
    ctx.lineTo(x(row.year), y(row.p10));
  }
  ctx.closePath();
  ctx.fillStyle = 'rgba(152, 228, 208, 0.15)';
  ctx.fill();

  for (const [key, color, dash] of [traces[0], traces[2], traces[1]]) {
    ctx.beginPath();
    for (const row of years) ctx.lineTo(x(row.year), y(row[key]));
    ctx.setLineDash(dash);
    ctx.lineWidth = key === 'p50' ? 2.5 : 1.5;
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.moveTo(x(inspected), top);
  ctx.lineTo(x(inspected), bottom);
  ctx.strokeStyle = '#dce3df';
  ctx.stroke();
}

function samplingBoundsForm(panel, query, fields, apply) {
  const form = panel.querySelector('#mc-bounds-form');
  const container = form.querySelector('#mc-bounds-fields');
  const error = form.querySelector('#mc-bounds-error');
  const overrides = {};
  const inputs = fields.map(([key, title, unit]) => {
    const fieldset = document.createElement('fieldset');
    const legend = document.createElement('legend');
    legend.textContent = title + ' (' + unit + ')';
    fieldset.append(legend);
    const { min, max } = scenarioRanges[key];
    const endpoints = ['low', 'high'].map((side, i) => {
      const label = document.createElement('label');
      label.textContent = i === 0 ? 'Minimum' : 'Maximum';
      const input = document.createElement('input');
      Object.assign(input, { id: 'mc-' + key + '-' + side, type: 'number', min, max, step: 1 });
      label.append(input);
      fieldset.append(label);
      return input;
    });
    const raw = endpoints.map(input => query.get(input.id));
    if (raw.every(value => /^\d+$/.test(value ?? '')) && isSamplingInterval(key, raw.map(Number))) {
      overrides[key] = raw.map(Number);
      endpoints.forEach((input, i) => { input.value = overrides[key][i]; });
    }
    container.append(fieldset);
    return { key, title, endpoints };
  });

  form.addEventListener('submit', event => {
    event.preventDefault();
    const next = {};
    error.textContent = '';
    for (const { key, title, endpoints } of inputs) {
      if (endpoints.every(input => input.value === '' && !input.validity.badInput)) continue;
      const values = endpoints.map(input => input.valueAsNumber);
      if (!isSamplingInterval(key, values)) {
        error.textContent = title + ' needs two whole values within its limits, with minimum at or below maximum.';
        endpoints[0].focus();
        return;
      }
      next[key] = values;
    }
    apply(next);
  });
  return { overrides, inputs };
}

export function monteCarloPanel(panel, query, getSettings, changed, fields, downloadCsv) {
  const spread = panel.querySelector('#mc-spread');
  const seed = panel.querySelector('#mc-seed');
  const chart = panel.querySelector('#mc-chart');
  const year = panel.querySelector('#mc-year');
  const completion = panel.querySelector('#mc-completion');
  const readout = panel.querySelector('#mc-readout');
  const percent = new Intl.NumberFormat('en-US', { maximumSignificantDigits: 4 });
  const state = {
    uncertaintyPercent: monteCarloDefaults.uncertaintyPercent,
    seed: monteCarloDefaults.seed
  };
  let result;
  let fingerprint;
  const diagnostics = panel.querySelector('#mc-diagnostics');
  const savedYear = query.get('mc-year');
  let inspected = /^\d+$/.test(savedYear ?? '') && Number.isSafeInteger(Number(savedYear)) ? Number(savedYear) : undefined;

  function draw() {
    if (panel.open && result) drawCoverage(chart, result.years, inspected);
  }

  function showYear() {
    const row = result.years[inspected];
    readout.textContent = 'Year ' + inspected + ' coverage · ' + traces.map(([key]) =>
      key.toUpperCase() + ' ' + percent.format(row[key]) + '%').join(' · ');
    draw();
  }

  function render() {
    if (!panel.open) return;
    const settings = getSettings();
    const next = JSON.stringify([settings, state]);
    if (next === fingerprint) {
      draw();
      return;
    }
    result = runMonteCarlo(settings, state);
    fingerprint = next;
    const finalYear = result.years.at(-1).year;
    inspected = Math.min(inspected ?? finalYear, finalYear);
    year.max = finalYear;
    year.value = inspected;
    completion.textContent = result.completedCount + ' of ' + result.sampleCount + ' runs reach the target. Completion year · ' +
      traces.map(([key]) => key.toUpperCase() + ' ' + (result.completion[key] ?? 'unreachable')).join(' · ');
    showYear();
    renderDiagnostics(panel, result, fields);
    changed();
  }

  for (const [input, name, max] of [
    [spread, 'uncertaintyPercent', monteCarloLimits.maxUncertaintyPercent],
    [seed, 'seed', monteCarloLimits.maxSeed]
  ]) {
    input.max = max;
    const raw = query.get(input.id);
    const value = Number(raw);
    if (/^\d+$/.test(raw ?? '') && Number.isSafeInteger(value) && value <= max) state[name] = value;
    input.value = state[name];
    input.addEventListener('change', () => {
      if (input.validity.valid && Number.isSafeInteger(input.valueAsNumber)) state[name] = input.valueAsNumber;
      input.value = state[name];
      changed();
      render();
    });
  }
  const { overrides, inputs } = samplingBoundsForm(panel, query, fields, bounds => {
    state.bounds = bounds;
    changed();
    render();
  });
  state.bounds = overrides;

  year.addEventListener('input', () => {
    if (result && year.validity.valid && Number.isInteger(year.valueAsNumber)) {
      inspected = year.valueAsNumber;
      showYear();
      changed();
    }
  });
  year.addEventListener('blur', () => { year.value = inspected; });
  panel.open = query.get('mc') === '1';
  diagnostics.open = query.get('mc-diagnostics-open') === '1';
  diagnostics.addEventListener('toggle', changed);
  panel.addEventListener('toggle', () => {
    changed();
    render();
  });
  new ResizeObserver(draw).observe(chart);
  for (const [id, download] of [
    ['mc-download', exportMonteCarlo], ['mc-download-histogram', exportHistogram], ['mc-download-drivers', exportDrivers]
  ]) {
    panel.querySelector('#' + id).addEventListener('click', () => {
      if (!panel.open) return;
      render();
      download(result, state, downloadCsv);
    });
  }

  function shareParameters() {
    const parameters = {
      mc: Number(panel.open), 'mc-spread': state.uncertaintyPercent, 'mc-seed': state.seed,
      'mc-year': inspected, 'mc-diagnostics-open': diagnostics.open ? 1 : undefined
    };
    for (const { key, endpoints } of inputs) {
      endpoints.forEach((input, i) => { parameters[input.id] = state.bounds[key]?.[i]; });
    }
    return parameters;
  }

  function snapshot() {
    const latestYear = inspected ?? runMonteCarlo(getSettings(), state).years.at(-1).year;
    return {
      open: panel.open, diagnosticsOpen: diagnostics.open, year: latestYear,
      spread: state.uncertaintyPercent, seed: state.seed, bounds: state.bounds
    };
  }
  return { render, shareParameters, snapshot };
}
