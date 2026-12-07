import { heliocentricPropellant, specificImpulseRange } from './ideal-propellant.js';
import { planeChange, planeChangeAngleRange, planeChangeSource } from './plane-change.js';
import { circularReleaseBeta, radiationPressure, radiationPressureSource } from './radiation-pressure.js';
import { nasaThermalBalanceSource, photovoltaicThermal, photovoltaicThermalDefaults,
  pvwattsTemperatureSource, stefanBoltzmannSource, validPvTemperatureCoefficient } from './photovoltaic-thermal.js';
import { hohmannEquationSource, hohmannTransfer } from './hohmann-transfer.js';
import { collectorReplacementPanel } from './collector-replacement-view.js';
import { goalSeekPanel } from './goal-seek-view.js';
import { snapshotTools } from './snapshot-view.js';
import { processFlowPanel } from './process-flow-view.js';
import { bottleneckPanel } from './bottleneck-view.js';
import { simulate, defaults, assumptionDefaults, scenarioRanges, collectorFilmMassPerArea, orbitalEnvironment, solarLuminositySource } from './model.js';
import { sensitivityPercent, sweepCompletion } from './sensitivity.js';
import { monteCarloDefaults } from './monte-carlo.js';
import { monteCarloPanel } from './monte-carlo-view.js';
import { parameterGridPanel } from './parameter-grid-view.js';

const scenarioDefaults = { ...defaults, ...assumptionDefaults };
const settings = { ...scenarioDefaults };
const controls = document.querySelector('#controls');
const canvas = document.querySelector('#swarm-chart');
const orbitalArea = document.querySelector('#orbital-shell-area');
const orbitalIrradiance = document.querySelector('#orbital-incident-irradiance');
const transferDeltaV = document.querySelector('#orbital-transfer-delta-v');
const transferEnergy = document.querySelector('#orbital-transfer-energy');
const orbitalRadiationBeta = document.querySelector('#orbital-radiation-beta');
const orbitalReleaseStatus = document.querySelector('#orbital-release-status');
document.querySelector('#radiation-pressure-source').href = radiationPressureSource;
const releaseMessages = {
  bound: 'Bound in this release model',
  marginal: 'Marginal escape at the blow-out threshold',
  unbound: 'Blow-out warning. Release is unbound in this model.'
};
document.querySelector('#hohmann-equation-source').href = hohmannEquationSource;
document.querySelector('#solar-luminosity-source').href = solarLuminositySource;
const secondarySettings = { ...scenarioDefaults };
const compareControls = document.querySelector('#compare-controls');
const pair = document.querySelector('#scenario-pair');
let reference;
const targetPercent = new Intl.NumberFormat('en-US', { style: 'percent', maximumSignificantDigits: 4 });
const fromDisk = location.protocol === 'file:';
const query = new URLSearchParams(fromDisk ? location.hash.slice(1) : location.search);
const pvSlider = document.querySelector('#pv-temperature-coefficient');
const pvCoefficientDisplay = document.querySelector('#pv-temperature-coefficient-value');
const pvTemperature = document.querySelector('#orbital-pv-temperature');
const pvMultiplier = document.querySelector('#orbital-pv-multiplier');
const pvCoefficientDefault = photovoltaicThermalDefaults.coefficientPercentPerK;
const rawPvCoefficient = query.get('pv-coefficient');
let pvCoefficient = rawPvCoefficient?.trim() && validPvTemperatureCoefficient(Number(rawPvCoefficient))
  ? Number(rawPvCoefficient)
  : pvCoefficientDefault;
pvSlider.value = pvCoefficient;
pvSlider.addEventListener('input', () => {
  pvCoefficient = pvSlider.valueAsNumber;
  renderPvThermal();
  processFlows.render();
  syncAddress();
});
document.querySelector('#pv-thermal-nasa').href = nasaThermalBalanceSource;
document.querySelector('#pv-thermal-pvwatts').href = pvwattsTemperatureSource;
document.querySelector('#pv-thermal-codata').href = stefanBoltzmannSource;
const planeSlider = document.querySelector('#plane-change-angle');
const planeAngleDisplay = document.querySelector('#plane-change-angle-value');
const planeDeltaV = document.querySelector('#orbital-plane-delta-v');
const { min: minPlaneAngle, max: maxPlaneAngle, value: defaultPlaneAngle } = planeChangeAngleRange;
const savedPlaneAngle = Number(query.get('plane-angle'));
let planeAngle = Number.isInteger(savedPlaneAngle) && savedPlaneAngle >= minPlaneAngle && savedPlaneAngle <= maxPlaneAngle
  ? savedPlaneAngle
  : defaultPlaneAngle;
Object.assign(planeSlider, { min: minPlaneAngle, max: maxPlaneAngle, value: planeAngle });
planeSlider.addEventListener('input', () => {
  planeAngle = planeSlider.valueAsNumber;
  renderPlaneChange();
  renderOrbitalPropellant();
  processFlows.render();
  syncAddress();
});
document.querySelector('#plane-change-source').href = planeChangeSource;
const ispSlider = document.querySelector('#specific-impulse');
const ispDisplay = document.querySelector('#specific-impulse-value');
const propellantDeltaV = document.querySelector('#orbital-propellant-delta-v');
const wetDryRatio = document.querySelector('#orbital-wet-dry-ratio');
const propellantPerKg = document.querySelector('#orbital-propellant-per-kg');
const { min: minIsp, max: maxIsp, value: defaultIsp } = specificImpulseRange;
const savedIsp = Number(query.get('isp'));
let specificImpulse = Number.isInteger(savedIsp) && savedIsp >= minIsp && savedIsp <= maxIsp
  ? savedIsp
  : defaultIsp;
Object.assign(ispSlider, { min: minIsp, max: maxIsp, value: specificImpulse });
ispSlider.addEventListener('input', () => {
  specificImpulse = ispSlider.valueAsNumber;
  renderOrbitalPropellant();
  processFlows.render();
  collectorReplacement.render();
  syncAddress();
});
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
  const parameters = {
    ...settings, ...monteCarlo.shareParameters(), ...parameterGrid.shareParameters(), ...processFlows.shareParameters(),
    ...collectorReplacement?.shareParameters(),
    'pv-coefficient': pvCoefficient,
    'plane-angle': planeAngle,
    isp: specificImpulse,
    year: inspectedYear, scale: scaleChoice.value, 'annual-open': annualResults.open ? 1 : undefined,
    'sensitivity-open': sensitivity.open ? 1 : undefined
  };
  const omitted = { ...scenarioDefaults, 'pv-coefficient': pvCoefficientDefault, 'plane-angle': defaultPlaneAngle, isp: defaultIsp,
    year: 0, scale: 'log', compare: 0, mc: 0,
    'mc-spread': monteCarloDefaults.uncertaintyPercent, 'mc-seed': monteCarloDefaults.seed };
  parameters.compare = Number(comparing);
  for (const [name, value] of Object.entries(secondarySettings)) {
    parameters['b-' + name] = value;
    omitted['b-' + name] = scenarioDefaults[name];
  }
  for (const [name, value] of Object.entries(parameters)) {
    if (value === omitted[name]) params.delete(name);
    else params.set(name, value);
  }
  if (fromDisk) url.hash = params.toString();
  if (url.href !== location.href) history.replaceState(history.state, '', url);
}
const annualColumns = ['year', 'harvested_kg', 'launched_kg', 'collector_area_m2'];
const coreColumns = ['doubling_years', 'delivery_percent', 'thickness_um'];
const comparisonDownload = document.querySelector('#download-comparison');

function downloadFile(filename, type, content) {
  const file = new Blob([content], { type });
  const url = URL.createObjectURL(file);
  const link = document.createElement('a');
  link.href = url;
  link.download = filename;
  link.click();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
function downloadCsv(filename, columns, rows) {
  const lines = [columns, ...rows].map(row => row.join(','));
  downloadFile(filename, 'text/csv;charset=utf-8', lines.join('\r\n') + '\r\n');
}
document.querySelector('#download-series').addEventListener('click', () => {
  const rows = current.years.map(({ year, harvested, launched, area }) =>
    [year, harvested, launched, area, settings.doubling, settings.efficiency, settings.thickness]);
  downloadCsv('mercury-swarm.csv', [...annualColumns, ...coreColumns], rows);
});
comparisonDownload.addEventListener('click', () => {
  const columns = ['scenario', ...annualColumns, ...coreColumns, 'initial_harvest_million_kg_per_year',
    'usable_mercury_percent', 'density_kg_per_m3', 'orbital_radius_thousand_km'];
  const rows = [['A', current, settings], ['B', reference, secondarySettings]].flatMap(([id, series, values]) =>
    series.years.map(({ year, harvested, launched, area }) => [
      id, year, harvested, launched, area, values.doubling, values.efficiency, values.thickness,
      values.seedRate, values.usableMass, values.density, values.radius
    ]));
  downloadCsv('mercury-swarm-comparison.csv', columns, rows);
});

function rowValues(row) {
  return [row.harvested, row.launched, row.area / 1e6].map(value => value.toExponential(4));
}
function inspectionText(series) {
  const row = series.years[Math.min(inspectedYear, series.years.length - 1)];
  const [harvested, launched, area] = rowValues(row);
  const depletion = row.year < inspectedYear ? 'At depletion (year ' + row.year + ') · ' : '';
  return depletion + harvested + ' kg harvested · ' + launched + ' kg launched · ' + area + ' km² of collectors';
}
function updateInspection() {
  syncAddress();
  const primaryReadout = inspectionText(current);
  document.querySelector('#year-values').textContent = primaryReadout;
  if (comparing) {
    document.querySelector('#scenario-a-year').textContent = primaryReadout;
    document.querySelector('#scenario-b-year').textContent = inspectionText(reference);
  }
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
    inspectedYear = Math.min(Number(inspector.max), Math.max(0, Math.round(requested)));
  }
  inspector.value = inspectedYear;
  updateInspection();
  chart();
});
const mercurySource = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html';
const presets = {
  baseline: {
    title: 'Baseline',
    settings: scenarioDefaults,
    description: 'The baseline uses illustrative engineering settings.',
    source: 'NASA Mercury Fact Sheet',
    href: mercurySource
  },
  slow: {
    title: 'Slower build',
    settings: { ...scenarioDefaults, doubling: 20, efficiency: 30, thickness: 200 },
    description: 'Illustrative slower growth, lower delivery, and thicker film.',
    source: 'NASA Mercury Fact Sheet',
    href: mercurySource
  },
  budget: {
    title: 'Published mass-budget check',
    settings: { ...scenarioDefaults, efficiency: 50, thickness: 1452 },
    description: 'Adapts the published mass budget to aluminium. The growth rate and schedule are illustrative.',
    source: 'Armstrong and Sandberg, section 4.1',
    href: 'https://doi.org/10.1016/j.actaastro.2013.04.002'
  }
};
const physicalControls = document.querySelector('#physical-controls');
const advanced = [
  ['seedRate', 'Initial harvest rate', 'million kg/year', 'Illustrative starting rate.'],
  ['usableMass', 'Usable Mercury mass', '%', 'NASA Mercury mass', mercurySource],
  ['density', 'Collector density', 'kg/m³', 'Royal Society of Chemistry aluminium density', 'https://periodic-table.rsc.org/element/13/Aluminium'],
  ['radius', 'Collector orbital radius', 'thousand km', 'NASA Mercury semimajor axis', mercurySource]
];
const controlFields = [
  ['doubling', 'Factory doubling time', 'years'],
  ['efficiency', 'Launch efficiency', '%'],
  ['thickness', 'Collector thickness', 'μm'],
  ...advanced
];
function addControls(values, coreContainer, physicalContainer, presetContainer, prefix = '') {
  const label = document.createElement('label');
  label.textContent = prefix ? 'Scenario B preset' : 'Scenario A preset';
  const select = document.createElement('select');
  select.append(new Option('Custom settings', '', false, false));
  select.options[0].disabled = true;
  for (const [id, preset] of Object.entries(presets)) select.append(new Option(preset.title, id));
  label.append(select);
  const note = document.createElement('p');
  note.className = 'preset-source';
  presetContainer.append(label, note);

  function syncPreset() {
    const choice = Object.keys(presets).find(id =>
      Object.entries(presets[id].settings).every(([key, value]) => values[key] === value));
    select.value = choice ?? '';
    note.replaceChildren();
    if (choice) {
      const preset = presets[choice];
      const source = document.createElement('a');
      source.textContent = preset.source;
      source.href = preset.href;
      note.append(preset.description + ' ', source);
    }
    note.hidden = !choice;
  }
  const refresh = controlFields.map(([key, title, unit, note, href]) => {
    const { min, max } = scenarioRanges[key];
    return addControl({ values, coreContainer, physicalContainer, prefix, key, title, min, max, unit, note, href, syncPreset });
  });
  select.addEventListener('change', () => {
    Object.assign(values, presets[select.value].settings);
    if (prefix) comparing = true;
    refresh.forEach(control => control.refresh());
    syncPreset();
    render();
  });
  syncPreset();
  return (key, value) => refresh[controlFields.findIndex(([field]) => field === key)].update(value);
}
function addControl({ values, coreContainer, physicalContainer, prefix, key, title, min, max, unit, note, href, syncPreset }) {
  const id = prefix + key;
  const accessibleName = prefix ? 'Scenario B ' + title.toLowerCase() : title;
  const group = document.createElement('div');
  group.className = 'scenario-control';
  group.innerHTML = '<label></label><div class="quantity"><input type="number" required step="1"><span></span></div><input type="range">';
  const label = group.querySelector('label');
  label.textContent = title;
  label.htmlFor = id;
  const exact = group.querySelector('input[type=number]');
  exact.setAttribute('aria-label', accessibleName + ' in ' + unit);
  const unitLabel = group.querySelector('span');
  unitLabel.id = id + '-unit';
  unitLabel.textContent = unit;
  const input = group.querySelector('input[type=range]');
  input.id = id;
  input.setAttribute('aria-label', accessibleName);
  input.setAttribute('aria-describedby', unitLabel.id);
  const raw = query.get(id);
  const requested = Number(raw);
  if (raw !== null && /^\d+$/.test(raw) && Number.isSafeInteger(requested) && requested >= min && requested <= max) {
    values[key] = requested;
  }
  Object.assign(input, { min, max, value: values[key] });
  Object.assign(exact, { min, max, value: values[key] });
  function update(value) {
    values[key] = value;
    if (prefix) comparing = true;
    input.value = value;
    if (exact.valueAsNumber !== value) exact.value = value;
    syncPreset();
    render();
  }
  input.oninput = () => update(input.valueAsNumber);
  exact.oninput = () => {
    if (exact.validity.valid) update(exact.valueAsNumber);
  };
  exact.onblur = () => { exact.value = values[key]; };
  if (note) {
    const source = document.createElement(href ? 'a' : 'small');
    source.textContent = note;
    if (href) source.href = href;
    group.append(source);
    physicalContainer.append(group);
  } else {
    coreContainer.append(group);
  }
  return {
    update,
    refresh() {
      input.value = values[key];
      exact.value = values[key];
    }
  };
}

const applyScenarioA = addControls(settings, controls, physicalControls, document.querySelector('#preset-controls'));
addControls(secondarySettings, document.querySelector('#secondary-controls'),
  document.querySelector('#secondary-physical-controls'), document.querySelector('#secondary-preset-controls'), 'b-');
let comparing = query.get('compare') === '1' ||
  Object.keys(secondarySettings).some(name => secondarySettings[name] !== scenarioDefaults[name]);
compareControls.open = comparing;
compareControls.addEventListener('toggle', () => {
  if (compareControls.open && !comparing) {
    comparing = true;
    render();
  }
});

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
  const peak = Math.max(100, 100 * last.area / current.areaTarget, 100 * referenceEnd.area / reference.areaTarget);
  const linear = scaleChoice.value === 'linear';
  const magnitude = 10 ** Math.floor(Math.log10(peak));
  const maxPercent = linear ? Math.ceil(peak / magnitude) * magnitude : 10 ** Math.ceil(Math.log10(peak));
  const ticks = linear ? [0, 1, 2, 3, 4].map(i => i * maxPercent / 4) :
    [0, ...Array.from({ length: Math.round(Math.log10(maxPercent)) + 1 }, (_, i) => 10 ** i)];
  const y = p => {
    const fraction = linear ? p / maxPercent : Math.log1p(p) / Math.log1p(maxPercent);
    return height - 28 - fraction * (height - 42);
  };
  ctx.font = '12px sans-serif';
  const tickLabels = ticks.map(p => p >= 1e6 ? p.toExponential() + '%' : p + '%');
  const left = Math.ceil(Math.max(...tickLabels.map(label => ctx.measureText(label).width))) + 8;
  const right = width - Math.ceil(ctx.measureText(String(horizon)).width / 2) - 4;
  const x = t => left + t / horizon * (right - left);
  function gridLine(percent, color) {
    ctx.strokeStyle = color;
    ctx.beginPath(); ctx.moveTo(x(0), y(percent)); ctx.lineTo(x(horizon), y(percent)); ctx.stroke();
  }
  for (const [i, p] of ticks.entries()) {
    ctx.fillStyle = '#dce3df'; ctx.textAlign = 'right'; ctx.fillText(tickLabels[i], left - 4, y(p) + 4);
    gridLine(p, '#43515a');
  }
  gridLine(100, '#c19b65');
  ctx.textAlign = 'center';
  for (const t of [0, horizon / 2, horizon]) ctx.fillText(t, x(t), height - 6);
  function drawSeries(series, color, dash, lineWidth) {
    ctx.beginPath();
    for (const row of series.years) ctx.lineTo(x(row.year), y(100 * row.area / series.areaTarget));
    ctx.lineTo(x(horizon), y(100 * series.years.at(-1).area / series.areaTarget));
    ctx.strokeStyle = color;
    ctx.setLineDash(dash);
    ctx.lineWidth = lineWidth;
    ctx.stroke();
  }
  drawSeries(current, '#98e4d0', [], 3);
  drawSeries(reference, '#fbcd8d', [7, 5], 1.5);
  function drawMarker(series, color, radius) {
    const row = series.years[Math.min(inspectedYear, series.years.length - 1)];
    ctx.setLineDash([]);
    ctx.beginPath();
    ctx.arc(x(inspectedYear), y(100 * row.area / series.areaTarget), radius, 0, 2 * Math.PI);
    ctx.strokeStyle = color;
    ctx.stroke();
  }
  if (comparing) drawMarker(reference, '#fbcd8d', 6);
  drawMarker(current, '#ffffff', 4);
}
const sensitivity = document.querySelector('#sensitivity');
const sensitivityRows = document.querySelector('#sensitivity-rows');
document.querySelector('#sensitivity-method').textContent =
  'Scenario A · Each input changes by ±' + sensitivityPercent +
  '%, rounded to at least one whole step and clipped to the slider limits.';

function signedYears(years) {
  if (years === 0) return '0';
  return (years < 0 ? '−' : '+') + Math.abs(years);
}

function renderSensitivity() {
  const { baselineYear, rows } = sweepCompletion(settings);
  const relative = baselineYear !== null;
  const yearValue = point => relative ? point.delta : point.completionYear;
  const limit = Math.max(0, ...rows.flatMap(({ low, high }) =>
    [low, high].map(point => Math.abs(yearValue(point) ?? 0))));
  const axis = document.querySelector('#sensitivity-axis');
  if (relative) {
    axis.textContent = 'Change from year ' + baselineYear + ' · −' + limit + ' to +' + limit + ' years';
  } else {
    axis.textContent = limit ? 'Current scenario unreachable · Completion years 0 to ' + limit :
      'Current scenario and all tested endpoints are unreachable.';
  }
  sensitivityRows.classList.toggle('relative-years', relative);

  const entries = rows.map(({ key, low, high }) => {
    const [, title, unit] = controlFields.find(([field]) => field === key);
    const item = document.createElement('li');
    item.dataset.setting = key;
    const heading = document.createElement('h3');
    heading.textContent = title;
    item.append(heading);
    for (const [name, point] of [['Low', low], ['High', high]]) {
      const endpoint = document.createElement('div');
      endpoint.className = 'sensitivity-endpoint';
      const label = document.createElement('span');
      label.textContent = name + ' ' + point.value.toLocaleString('en-US') + ' ' + unit;
      const result = document.createElement('span');
      const year = yearValue(point);
      result.textContent = year === null ? 'Unreachable' :
        relative ? signedYears(year) + (Math.abs(year) === 1 ? ' year' : ' years') : 'Year ' + year;
      const track = document.createElement('span');
      track.className = 'sensitivity-track';
      track.setAttribute('aria-hidden', 'true');
      if (year !== null) {
        const bar = document.createElement('span');
        bar.className = 'sensitivity-bar';
        const width = Math.abs(year) / (limit || 1) * (relative ? 50 : 100);
        bar.style.width = width + '%';
        bar.style.left = (relative ? 50 - (year < 0 ? width : 0) : 0) + '%';
        track.append(bar);
      }
      endpoint.append(label, track, result);
      item.append(endpoint);
    }
    return item;
  });
  sensitivityRows.replaceChildren(...entries);
}
sensitivity.open = query.get('sensitivity-open') === '1';
sensitivity.addEventListener('toggle', () => {
  syncAddress();
  if (sensitivity.open) renderSensitivity();
});

const annualResults = document.querySelector('#annual-results');
const tableBody = annualResults.querySelector('tbody');
function renderAnnualTable() {
  tableBody.innerHTML = current.years.map(r =>
    '<tr><td>' + [r.year, ...rowValues(r)].join('</td><td>') + '</td></tr>').join('');
}
annualResults.open = query.get('annual-open') === '1';
annualResults.addEventListener('toggle', () => {
  syncAddress();
  if (annualResults.open) renderAnnualTable();
  else tableBody.replaceChildren();
});

function renderPvThermal() {
  const thermal = photovoltaicThermal(settings.radius, pvCoefficient);
  const coefficientText = pvCoefficient.toFixed(2) + '%/K';
  pvCoefficientDisplay.textContent = coefficientText;
  pvSlider.setAttribute('aria-valuetext', coefficientText);
  pvTemperature.textContent = thermal.equilibriumTemperatureK.toFixed(1) + ' K';
  pvMultiplier.textContent = (thermal.powerMultiplier * 100).toFixed(2) + '%';
}

function renderPlaneChange() {
  const { deltaV } = planeChange(settings.radius, planeAngle);
  planeAngleDisplay.textContent = planeAngle + '°';
  planeSlider.setAttribute('aria-valuetext', planeAngle + ' degrees');
  planeDeltaV.textContent = deltaV.toFixed(2) + ' m/s';
}

function renderOrbitalPropellant() {
  const propellant = heliocentricPropellant(settings.radius, planeAngle, specificImpulse);
  ispDisplay.textContent = specificImpulse + ' s';
  ispSlider.setAttribute('aria-valuetext', specificImpulse + ' seconds');
  propellantDeltaV.textContent = propellant.totalDeltaV.toFixed(2) + ' m/s';
  wetDryRatio.textContent = String(Number(propellant.wetDryRatio.toPrecision(6)));
  propellantPerKg.textContent = Number(propellant.propellantDryRatio.toPrecision(6)) + ' kg/kg';
}

function render() {
  current = simulate(settings);
  renderOrbitalPropellant();
  renderPvThermal();
  renderPlaneChange();
  const { areaTarget: shellArea, incidentIrradiance } = orbitalEnvironment(settings.radius);
  orbitalArea.textContent = shellArea + ' m²';
  orbitalIrradiance.textContent = incidentIrradiance + ' W/m²';
  const transfer = hohmannTransfer(settings.radius);
  transferDeltaV.textContent = transfer.totalDeltaV + ' m/s';
  transferEnergy.textContent = transfer.specificEnergyChange + ' J/kg';
  const arealMass = collectorFilmMassPerArea(settings.density, settings.thickness);
  const pressure = radiationPressure(settings.radius, arealMass);
  orbitalRadiationBeta.textContent = pressure.beta.toPrecision(5);
  const relation = pressure.releaseStatus === 'bound' ? '<' : pressure.releaseStatus === 'marginal' ? '=' : '>';
  orbitalReleaseStatus.textContent = 'β ' + relation + ' ' + circularReleaseBeta + '. ' +
    releaseMessages[pressure.releaseStatus];
  reference = simulate(secondarySettings);
  const last = current.years.at(-1);
  document.querySelector('#result').textContent = current.completionYear === null ? 'Unreachable' : current.completionYear + ' years';
  let comparison = 'Default reaches the target in ' + reference.completionYear + ' years.';
  if (current.completionYear !== null) {
    const delta = current.completionYear - reference.completionYear;
    comparison = delta === 0 ? 'Same completion year as the default.' :
      Math.abs(delta) + ' years ' + (delta < 0 ? 'earlier' : 'later') + ' than the default (' + reference.completionYear + ' years).';
  }
  pair.hidden = !comparing;
  comparisonDownload.hidden = !comparing;
  document.querySelector('#primary-heading').textContent = comparing ? 'Scenario A assumptions' : 'Build assumptions';
  document.querySelector('#year-values').hidden = comparing;
  document.querySelector('#comparison').hidden = comparing;
  document.querySelector('#current-legend').textContent = comparing ? 'Scenario A' : 'Current scenario';
  document.querySelector('#reference-legend').textContent = comparing ? 'Scenario B' : 'Default scenario';
  if (comparing) {
    for (const [id, series] of [['scenario-a-result', current], ['scenario-b-result', reference]]) {
      const completion = series.completionYear === null ? 'Target unreachable' : 'Target reached in year ' + series.completionYear;
      document.querySelector('#' + id).textContent = completion + ' · Depleted in year ' + series.years.at(-1).year;
    }
  }
  document.querySelector('#comparison').textContent = comparison;
  let coverage = targetPercent.format(last.area / current.areaTarget);
  if (coverage === '100%' && last.area !== current.areaTarget) {
    coverage = last.area < current.areaTarget ? 'just under 100%' : 'just over 100%';
  }
  const material = settings.usableMass === 100 ? 'Mercury' : 'Available Mercury material';
  document.querySelector('#summary').textContent = material + ' is exhausted in year ' + last.year + ', yielding ' + coverage + ' of the target.';
  if (current.completionYear === null) {
    const explanation = settings.efficiency === 0
      ? 'At 0% launch efficiency, no collector material reaches orbit.'
      : current.maxThicknessMicrons < 1
        ? 'The available mass cannot supply even the minimum 1 μm film.'
        : 'At this launch efficiency, the available mass can cover the target with film up to ' +
          current.maxThicknessMicrons + ' μm thick.';
    document.querySelector('#summary').textContent += ' ' + explanation;
  }
  inspectOutcome.textContent = current.completionYear === null ? 'Inspect depletion year' : 'Inspect first year at target';
  const inspectionEnd = comparing ? Math.max(last.year, reference.years.at(-1).year) : last.year;
  inspector.max = inspectionEnd;
  inspectedYear = Math.min(inspectedYear, inspectionEnd);
  inspector.value = inspectedYear;
  updateInspection();
  if (annualResults.open) renderAnnualTable();
  if (sensitivity.open) renderSensitivity();
  monteCarlo.render();
  parameterGrid.render();
  bottlenecks.render();
  processFlows.render();
  goalSeek.render();
  collectorReplacement.render();
  chart();
}
const monteCarlo = monteCarloPanel(document.querySelector('#monte-carlo'), query, () => settings, syncAddress, controlFields, downloadCsv);
const parameterGrid = parameterGridPanel(document.querySelector('#parameter-grid'), query, () => settings, syncAddress, controlFields, downloadCsv);
const bottlenecks = bottleneckPanel(document.querySelector('#bottlenecks'), () => settings, downloadCsv);
let collectorReplacement;
function syncProcessFlows() {
  syncAddress();
  collectorReplacement?.render();
}
const processFlows = processFlowPanel(document.querySelector('#process-flows'), query, () => settings, () => current,
  downloadFile, syncProcessFlows, downloadCsv, () => ({ pvCoefficient, planeAngle, specificImpulse }));
collectorReplacement = collectorReplacementPanel(document.querySelector('#collector-replacement'), () => settings, downloadFile,
  processFlows.swarmAllocation, query, syncAddress, () => specificImpulse);
const goalSeek = goalSeekPanel(document.querySelector('#goal-seek'), controlFields, () => settings, applyScenarioA);
snapshotTools(document.querySelector('#snapshot-tools'), () => ({
  scenarioA: settings,
  ...(pvCoefficient === pvCoefficientDefault ? {} : { pvCoefficient }),
  ...(planeAngle === defaultPlaneAngle ? {} : { planeAngle }),
  ...(specificImpulse === defaultIsp ? {} : { specificImpulse }),
  scenarioB: secondarySettings,
  comparing,
  year: inspectedYear,
  scale: scaleChoice.value,
  annualOpen: annualResults.open,
  sensitivityOpen: sensitivity.open,
  monteCarlo: monteCarlo.snapshot(),
  grid: parameterGrid.snapshot(),
  flow: processFlows.snapshot()
}), downloadFile);
new ResizeObserver(chart).observe(canvas);
render();
