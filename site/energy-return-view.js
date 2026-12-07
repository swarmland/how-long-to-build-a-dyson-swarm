import { energyReturn, maxOperatingYears, modeledYearSeconds } from './energy-return.js';

const series = [
  ['eroi', '#energy-eroi-chart', '#f5bf85'],
  ['netJ', '#energy-net-chart', '#98e4d0']
];

function drawSeries(canvas, rows, key, color, selected) {
  const { width, height } = canvas.getBoundingClientRect();
  if (width <= 0 || height <= 0) return;
  const scale = window.devicePixelRatio || 1;
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const ctx = canvas.getContext('2d');
  ctx.scale(scale, scale);
  ctx.font = '12px sans-serif';
  ctx.fillStyle = '#dce3df';
  const values = rows.map(row => row[key]).filter(Number.isFinite);
  const low = Math.min(0, ...values);
  const high = Math.max(0, ...values) || (low === 0 ? 1 : 0);
  const normalize = Math.max(Math.abs(low), Math.abs(high));
  const ticks = [low, low / 2 + high / 2, high];
  const labels = ticks.map(value => value === 0 ? '0' : value.toExponential(1));
  const left = Math.ceil(Math.max(...labels.map(label => ctx.measureText(label).width))) + 8;
  const right = width - Math.ceil(ctx.measureText(String(rows.at(-1).year)).width / 2) - 5;
  if (right <= left) return;
  const bottom = height - 25;
  const x = year => left + (right - left) * year / rows.at(-1).year;
  const y = value => bottom - (bottom - 10) * (value / normalize - low / normalize) / (high / normalize - low / normalize);
  ctx.textAlign = 'right';

  for (const [index, tick] of ticks.entries()) {
    ctx.fillText(labels[index], left - 4, y(tick) + 4);
    ctx.beginPath();
    ctx.moveTo(left, y(tick));
    ctx.lineTo(right, y(tick));
    ctx.strokeStyle = '#43515a';
    ctx.stroke();
  }
  ctx.beginPath();
  ctx.moveTo(x(selected), 10);
  ctx.lineTo(x(selected), bottom);
  ctx.strokeStyle = '#829097';
  ctx.stroke();

  ctx.beginPath();
  let segment = false;
  for (const row of rows) {
    if (row[key] === null) {
      segment = false;
      continue;
    }
    if (segment) ctx.lineTo(x(row.year), y(row[key]));
    else ctx.moveTo(x(row.year), y(row[key]));
    segment = true;
  }
  ctx.strokeStyle = color;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.textAlign = 'center';
  for (const year of [0, Math.floor(rows.at(-1).year / 2), rows.at(-1).year]) {
    ctx.fillText(year, x(year), height - 6);
  }
}

export function energyReturnPanel(panel, getSettings, getIntensities, downloadCsv) {
  const power = panel.querySelector('#energy-output-density');
  const horizon = panel.querySelector('#energy-operating-years');
  const status = panel.querySelector('#energy-payback-status');
  const results = panel.querySelector('#energy-return-results');
  const inspect = panel.querySelector('#energy-inspect-year');
  const readout = panel.querySelector('#energy-year-values');
  const charts = series.map(([key, selector, color]) => [key, panel.querySelector(selector), color]);
  horizon.max = maxOperatingYears;

  let current;
  let fingerprint;
  let chosenYear;

  function draw() {
    if (!panel.open || !current) return;
    for (const [key, canvas, color] of charts) drawSeries(canvas, current.data.years, key, color, chosenYear);
  }

  function showYear() {
    const { cumulativeInvestmentJ, cumulativeOutputJ, netJ, eroi } = current.data.years[chosenYear];
    const ratio = eroi === null ? 'undefined' : String(eroi);
    readout.textContent = 'Invested ' + cumulativeInvestmentJ + ' J · Produced ' + cumulativeOutputJ +
      ' J · Net ' + netJ + ' J · EROI ' + ratio;
    draw();
  }

  function render() {
    if (!panel.open) return;
    const inputs = getIntensities();
    const options = {
      ...inputs, usefulWattsPerSquareMeter: power.valueAsNumber, operatingYears: horizon.valueAsNumber
    };
    const settings = { ...getSettings() };
    const next = JSON.stringify([settings, options]);
    if (next === fingerprint) return;
    fingerprint = next;
    current = undefined;
    results.hidden = true;
    if (Object.values(inputs).some(value => value === null) || power.value === '') {
      status.textContent = 'Enter the mining and delivery intensities above and a useful output.';
      return;
    }
    try {
      const data = energyReturn(settings, options);
      current = { data, settings, options };
      const last = data.years.at(-1);
      chosenYear = Math.min(chosenYear ?? data.paybackYear ?? last.year, last.year);
      inspect.value = chosenYear;
      inspect.max = last.year;
      status.textContent = data.paybackYear !== null ? 'First payback in year ' + data.paybackYear + '.' :
        last.cumulativeInvestmentJ === 0 ? 'EROI and payback are undefined at zero investment.' :
        'No energy payback through year ' + last.year + '.';
      results.hidden = false;
      showYear();
    } catch (error) {
      status.textContent = error.message;
    }
  }

  inspect.addEventListener('input', () => {
    if (!current || !inspect.validity.valid) return;
    chosenYear = inspect.valueAsNumber;
    showYear();
  });
  for (const input of [power, horizon]) input.addEventListener('input', render);
  panel.addEventListener('toggle', () => {
    render();
    draw();
  });
  const resize = new ResizeObserver(draw);
  for (const [, canvas] of charts) resize.observe(canvas);

  panel.querySelector('#download-energy-return').addEventListener('click', () => {
    if (!current) return;
    const { data, settings, options } = current;
    const headers = [
      'year', 'start_area_m2', 'investment_j', 'output_j', 'cumulative_investment_j', 'cumulative_output_j',
      'net_j', 'eroi_ratio', 'first_payback_year', 'depletion_year', 'modeled_year_seconds',
      'mining_j_per_kg', 'delivery_j_per_kg', 'useful_w_per_m2', 'operating_years_after_depletion',
      'doubling_years', 'efficiency_pct', 'thickness_um', 'seed_rate_million_kg_per_year', 'usable_mercury_pct',
      'density_kg_per_m3', 'radius_thousand_km'
    ];
    const assumptions = [
      data.paybackYear ?? '', data.depletionYear, modeledYearSeconds, options.miningJoulesPerKg,
      options.deliveryJoulesPerKg, options.usefulWattsPerSquareMeter, options.operatingYears,
      settings.doubling, settings.efficiency, settings.thickness, settings.seedRate,
      settings.usableMass, settings.density, settings.radius
    ];
    const rows = data.years.map(row => [
      row.year, row.areaAtStart, row.investedJ, row.producedJ, row.cumulativeInvestmentJ, row.cumulativeOutputJ,
      row.netJ, row.eroi ?? '', ...assumptions
    ]);
    downloadCsv('mercury-swarm-energy-return.csv', headers, rows);
  });

  return { render };
}
