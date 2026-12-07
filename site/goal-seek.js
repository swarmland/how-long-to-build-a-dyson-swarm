import { assumptionDefaults, auditAtYear, defaults, scenarioRanges, simulate } from './model.js';

const fasterWithIncrease = new Set(['efficiency', 'seedRate', 'usableMass']);

export function seekCompletion(settings, key, targetYear) {
  if (typeof key !== 'string' || !Object.hasOwn(scenarioRanges, key)) {
    throw new RangeError('Choose a supported scenario input.');
  }
  if (!Number.isSafeInteger(targetYear) || targetYear < 0) {
    throw new RangeError('Enter a nonnegative whole completion year.');
  }

  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  auditAtYear(scenario, 0);
  const { min, max } = scenarioRanges[key];
  const size = max - min + 1;
  const valueAt = fasterWithIncrease.has(key) ? index => max - index : index => min + index;
  const years = new Map();
  function yearAt(index) {
    if (!years.has(index)) {
      const { completionYear } = simulate({ ...scenario, [key]: valueAt(index) });
      years.set(index, completionYear ?? Infinity);
    }
    return years.get(index);
  }
  function boundary(predicate) {
    let lower = 0;
    let upper = size;
    while (lower < upper) {
      const middle = lower + Math.floor((upper - lower) / 2);
      if (predicate(yearAt(middle))) upper = middle;
      else lower = middle + 1;
    }
    return lower;
  }

  const firstAtOrAfter = boundary(year => year >= targetYear);
  // Completion years are ordered from earliest to latest, followed by the unreachable tail.
  const adjacentYears = new Set([firstAtOrAfter - 1, firstAtOrAfter]
    .filter(index => index >= 0 && index < size)
    .map(yearAt)
    .filter(Number.isFinite));
  const current = scenario[key];
  const candidates = [...adjacentYears].map(year => {
    const first = valueAt(boundary(value => value >= year));
    const last = valueAt(boundary(value => value > year) - 1);
    // A programmatic caller may supply a fractional current setting on an integer control.
    const nearest = Math.ceil(current - 0.5);
    const value = Math.max(Math.min(first, last), Math.min(nearest, Math.max(first, last)));
    return { value, completionYear: year };
  });
  candidates.sort((a, b) => Math.abs(a.completionYear - targetYear) - Math.abs(b.completionYear - targetYear) ||
    Math.abs(a.value - current) - Math.abs(b.value - current) || a.value - b.value);
  const result = candidates[0];
  if (!result) return { status: 'unreachable', value: null, completionYear: null };
  return { status: result.completionYear === targetYear ? 'exact' : 'closest', ...result };
}
