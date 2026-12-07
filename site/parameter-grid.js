import { assumptionDefaults, defaults, scenarioRanges, simulate } from './model.js';

export const gridDefaults = { horizontal: 'doubling', vertical: 'efficiency', points: 9 };
export const gridPointRange = { min: 2, max: 21 };

function buildAxis(axis, points) {
  const { key } = axis;
  if (!Object.hasOwn(scenarioRanges, key)) throw new RangeError('Unknown grid input');
  const range = scenarioRanges[key];
  const { min = range.min, max = range.max } = axis;
  if (!Number.isSafeInteger(min) || !Number.isSafeInteger(max) || min < range.min || min > max || max > range.max) {
    throw new RangeError(`Invalid grid interval for ${key}`);
  }

  const count = Math.min(points, max - min + 1);
  const values = count === 1 ? [min] :
    Array.from({ length: count }, (_, index) => min + Math.round(index * (max - min) / (count - 1)));
  return { key, values };
}

export function completionGrid(settings = {}, {
  horizontal = { key: gridDefaults.horizontal },
  vertical = { key: gridDefaults.vertical },
  points = gridDefaults.points
} = {}) {
  if (!Number.isSafeInteger(points) || points < gridPointRange.min || points > gridPointRange.max) {
    throw new RangeError('Grid size is outside the supported bounds');
  }
  const x = buildAxis(horizontal, points);
  const y = buildAxis(vertical, points);
  if (x.key === y.key) throw new RangeError('Grid axes must use different inputs');

  const initial = { ...defaults, ...assumptionDefaults, ...settings };
  const scenario = Object.fromEntries(Object.entries(scenarioRanges).map(([key, { min, max }]) => {
    const value = initial[key];
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new RangeError(`Invalid grid center for ${key}`);
    }
    return [key, value];
  }));
  const rows = y.values.map(yValue => x.values.map(xValue => {
    const sample = { ...scenario, [x.key]: xValue, [y.key]: yValue };
    return simulate(sample).completionYear;
  }));
  return { x, y, scenario, rows };
}
