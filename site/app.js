import { simulate, defaults, targetArea } from './model.js';

const settings = { ...defaults };
const controls = document.querySelector('#controls');
const canvas = document.querySelector('canvas');
let current;
for (const [key, title, min, max, unit] of [
  ['doubling', 'Factory doubling time', 1, 50, 'years'],
  ['efficiency', 'Launch efficiency', 0, 100, '%'],
  ['thickness', 'Collector thickness', 1, 5000, 'μm']
]) {
  const label = document.createElement('label');
  label.innerHTML = title + ' <output></output><input type="range">';
  const input = label.querySelector('input');
  input.id = key;
  input.setAttribute('aria-label', title);
  Object.assign(input, { min, max, value: defaults[key] });
  const show = () => label.querySelector('output').textContent = input.value + ' ' + unit;
  show();
  input.oninput = () => { settings[key] = Number(input.value); show(); render(); };
  controls.append(label);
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
  const horizon = Math.ceil(last.year / 100) * 100;
  const x = t => 48 + t / horizon * (width - 72);
  // Log1p retains zero and keeps the exponential growth legible.
  const maxPercent = Math.max(100, 10 ** Math.ceil(Math.log10(last.area / targetArea * 100 || 1)));
  const y = p => height - 28 - Math.log1p(p) / Math.log1p(maxPercent) * (height - 42);
  ctx.font = '12px sans-serif';
  for (const p of [0, 1, 10, 100, 1000, 10000, 100000, 1000000].filter(p => p <= maxPercent)) {
    ctx.fillStyle = '#dce3df'; ctx.textAlign = 'right'; ctx.fillText(p + '%', 45, y(p) + 4);
    ctx.strokeStyle = p === 100 ? '#c19b65' : '#43515a';
    ctx.beginPath(); ctx.moveTo(x(0), y(p)); ctx.lineTo(x(horizon), y(p)); ctx.stroke();
  }
  ctx.textAlign = 'center';
  for (const t of [0, horizon / 2, horizon]) ctx.fillText(t, x(t), height - 6);
  ctx.beginPath();
  for (const row of current.years) ctx.lineTo(x(row.year), y(100 * row.area / targetArea));
  ctx.strokeStyle = '#98e4d0'; ctx.lineWidth = 3; ctx.stroke();
}
function render() {
  current = simulate(settings);
  const last = current.years.at(-1);
  document.querySelector('#result').textContent = current.completionYear === null ? 'Unreachable' : current.completionYear + ' years';
  document.querySelector('#summary').textContent = 'Mercury is exhausted in year ' + last.year + ', yielding ' + (100 * last.area / targetArea).toLocaleString('en-US', {maximumFractionDigits:2}) + '% of the target.';
  document.querySelector('tbody').innerHTML = current.years.map(r =>
    '<tr><td>' + [r.year, r.harvested.toExponential(4), r.launched.toExponential(4), (r.area / 1e6).toExponential(4)].join('</td><td>') + '</td></tr>').join('');
  chart();
}
new ResizeObserver(chart).observe(canvas);
render();
