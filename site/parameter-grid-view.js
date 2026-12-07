import { scenarioRanges } from './model.js';
import { completionGrid, gridDefaults, gridPointRange } from './parameter-grid.js';

const csvFields = {
  doubling: 'doubling_years',
  efficiency: 'delivery_percent',
  thickness: 'thickness_um',
  seedRate: 'initial_harvest_million_kg_per_year',
  usableMass: 'usable_mercury_percent',
  density: 'density_kg_per_m3',
  radius: 'orbital_radius_thousand_km'
};

function boundedInteger(value, { min, max }) {
  const number = Number(value);
  return /^\d+$/.test(value ?? '') && number >= min && number <= max ? number : undefined;
}

function restoreAxis(query, prefix, fallback, exclude) {
  const requested = query.get('grid-' + prefix);
  const key = Object.hasOwn(scenarioRanges, requested) && requested !== exclude ? requested : fallback;
  const range = scenarioRanges[key];
  if (requested !== null && requested !== key) return { key, ...range };
  const min = boundedInteger(query.get('grid-' + prefix + '-min'), range) ?? range.min;
  const max = boundedInteger(query.get('grid-' + prefix + '-max'), range) ?? range.max;
  return min <= max ? { key, min, max } : { key, ...range };
}

export function parameterGridPanel(panel, query, scenario, syncAddress, controlFields, downloadCsv) {
  const labels = new Map(controlFields.map(([key, name, unit]) => [key, name + ' (' + unit + ')']));
  const horizontal = restoreAxis(query, 'x', gridDefaults.horizontal);
  const verticalFallback = horizontal.key === gridDefaults.vertical ? gridDefaults.horizontal : gridDefaults.vertical;
  let config = {
    horizontal,
    vertical: restoreAxis(query, 'y', verticalFallback, horizontal.key),
    points: boundedInteger(query.get('grid-points'), gridPointRange) ?? gridDefaults.points
  };
  const points = panel.querySelector('#grid-points');
  const table = panel.querySelector('#grid-table');
  const status = panel.querySelector('#grid-status');
  const error = panel.querySelector('#grid-error');
  let result;
  let fingerprint;

  function axisInputs(prefix, initial) {
    const select = panel.querySelector('#grid-' + prefix);
    const minimum = panel.querySelector('#grid-' + prefix + '-min');
    const maximum = panel.querySelector('#grid-' + prefix + '-max');
    for (const [key, label] of labels) select.add(new Option(label, key));
    select.value = initial.key;

    function showBounds({ min, max }) {
      const bounds = scenarioRanges[select.value];
      for (const input of [minimum, maximum]) {
        input.min = bounds.min;
        input.max = bounds.max;
      }
      minimum.value = min;
      maximum.value = max;
    }
    showBounds(initial);
    select.addEventListener('change', () => showBounds(scenarioRanges[select.value]));

    return () => {
      const min = minimum.valueAsNumber;
      const max = maximum.valueAsNumber;
      if (!minimum.validity.valid || !maximum.validity.valid || min > max) {
        throw new RangeError('Enter an ordered range within the limits for ' + labels.get(select.value) + '.');
      }
      return { key: select.value, min, max };
    };
  }

  const readHorizontal = axisInputs('x', config.horizontal);
  const readVertical = axisInputs('y', config.vertical);
  points.min = gridPointRange.min;
  points.max = gridPointRange.max;
  points.value = config.points;

  function render() {
    if (!panel.open) return;
    const settings = scenario();
    const nextFingerprint = JSON.stringify([settings, config]);
    if (nextFingerprint === fingerprint) return;
    result = completionGrid(settings, config);
    fingerprint = nextFingerprint;
    const { x, y, rows } = result;
    const years = rows.flat().filter(year => year !== null);
    const earliest = Math.min(...years);
    const latest = Math.max(...years);
    const total = x.values.length * y.values.length;
    status.textContent = years.length + ' of ' + total + ' cells reach the target.' +
      (years.length && earliest !== latest ? ' Lighter cells reach it earlier.' : '');

    const heading = document.createElement('tr');
    function cell(row, type, text, scope) {
      const element = document.createElement(type);
      element.textContent = text;
      if (scope) element.scope = scope;
      row.append(element);
      return element;
    }
    cell(heading, 'th', labels.get(y.key) + ' ↓ / ' + labels.get(x.key) + ' →', 'col');
    for (const value of x.values) cell(heading, 'th', value, 'col');
    table.tHead.replaceChildren(heading);
    table.tBodies[0].replaceChildren(...rows.map((yearsByColumn, yIndex) => {
      const row = document.createElement('tr');
      cell(row, 'th', y.values[yIndex], 'row');
      for (const year of yearsByColumn) {
        const data = cell(row, 'td', year ?? 'Unreachable');
        if (year === null) data.className = 'grid-unreachable';
        else {
          const fraction = (year - earliest) / (latest - earliest || 1);
          data.style.setProperty('--grid-lightness', (85 - 27 * fraction) + '%');
        }
      }
      return row;
    }));
  }

  panel.querySelector('form').addEventListener('submit', event => {
    event.preventDefault();
    try {
      const horizontal = readHorizontal();
      const vertical = readVertical();
      if (horizontal.key === vertical.key) throw new RangeError('Choose two different inputs.');
      if (!points.validity.valid) throw new RangeError('Enter a whole number of points from 2 to 21.');
      config = { horizontal, vertical, points: points.valueAsNumber };
    } catch (issue) {
      error.textContent = issue.message;
      return;
    }
    error.textContent = '';
    syncAddress();
    render();
  });

  panel.querySelector('#grid-download').addEventListener('click', () => {
    const { x, y, rows, scenario: baseline } = result;
    const keys = Object.keys(csvFields);
    const columns = ['horizontal_input', 'vertical_input', ...Object.values(csvFields), 'completion_year'];
    const records = rows.flatMap((row, yIndex) => row.map((year, xIndex) => {
      const settings = { ...baseline, [x.key]: x.values[xIndex], [y.key]: y.values[yIndex] };
      return [x.key, y.key, ...keys.map(key => settings[key]), year ?? 'unreachable'];
    }));
    downloadCsv('mercury-swarm-parameter-grid.csv', columns, records);
  });

  function shareParameters() {
    const parameters = { grid: panel.open ? 1 : undefined,
      'grid-points': config.points === gridDefaults.points ? undefined : config.points };
    for (const [prefix, axis, defaultKey] of [
      ['x', config.horizontal, gridDefaults.horizontal], ['y', config.vertical, gridDefaults.vertical]
    ]) {
      const range = scenarioRanges[axis.key];
      parameters['grid-' + prefix] = axis.key === defaultKey ? undefined : axis.key;
      parameters['grid-' + prefix + '-min'] = axis.min === range.min ? undefined : axis.min;
      parameters['grid-' + prefix + '-max'] = axis.max === range.max ? undefined : axis.max;
    }
    return parameters;
  }

  panel.open = query.get('grid') === '1';
  panel.addEventListener('toggle', () => {
    syncAddress();
    render();
  });
  return { render, shareParameters, snapshot: () => ({ open: panel.open, ...config }) };
}
