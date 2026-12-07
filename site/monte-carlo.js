import { assumptionDefaults, defaults, scenarioRanges, simulate } from './model.js';

export const monteCarloDefaults = { uncertaintyPercent: 20, seed: 1, sampleCount: 256 };
export const monteCarloLimits = { maxUncertaintyPercent: 100, maxSeed: 0xffffffff, maxSamples: 512 };
const randomRange = monteCarloLimits.maxSeed + 1;
const percentileLevels = [10, 50, 90];

export function sampleScenarios(settings = {}, options = {}) {
  const { uncertaintyPercent, seed, sampleCount } = { ...monteCarloDefaults, ...options };
  if (!Number.isInteger(uncertaintyPercent) || uncertaintyPercent < 0 ||
      uncertaintyPercent > monteCarloLimits.maxUncertaintyPercent ||
      !Number.isInteger(seed) || seed < 0 || seed > monteCarloLimits.maxSeed ||
      !Number.isInteger(sampleCount) || sampleCount < 1 || sampleCount > monteCarloLimits.maxSamples) {
    throw new RangeError('Monte Carlo settings exceed supported bounds');
  }
  const center = { ...defaults, ...assumptionDefaults, ...settings };
  const intervals = Object.entries(scenarioRanges).map(([key, { min, max }]) => {
    const value = center[key];
    if (!Number.isSafeInteger(value) || value < min || value > max) {
      throw new RangeError(`Invalid Monte Carlo center for ${key}`);
    }
    const step = uncertaintyPercent === 0 ? 0 : Math.max(1, Math.round(value * uncertaintyPercent / 100));
    return [key, Math.max(min, value - step), Math.min(max, value + step)];
  });

  let state = seed;
  function drawInteger(low, high) {
    const count = high - low + 1;
    // Discard the partial interval so each integer is equally represented.
    const limit = randomRange - randomRange % count;
    do {
      state = (Math.imul(1664525, state) + 1013904223) >>> 0;
    } while (state >= limit);
    return low + Math.floor(state / (limit / count));
  }

  return Array.from({ length: sampleCount }, () =>
    Object.fromEntries(intervals.map(([key, low, high]) => [key, drawInteger(low, high)])));
}

function nearestRanks(count) {
  return percentileLevels.map(percent => Math.ceil(percent * count / 100) - 1);
}

function atRanks(ordered, ranks) {
  const [p10, p50, p90] = ranks.map(rank => ordered[rank] ?? null);
  return { p10, p50, p90 };
}

export function runMonteCarlo(settings, options) {
  const inputs = sampleScenarios(settings, options);
  const completionYears = [];
  const samples = inputs.map(scenario => {
    const { years, completionYear, areaTarget } = simulate(scenario);
    if (completionYear !== null) completionYears.push(completionYear);
    return Float64Array.from(years, row => 100 * row.area / areaTarget);
  });
  completionYears.sort((a, b) => a - b);

  const sampleCount = samples.length;
  const ranks = nearestRanks(sampleCount);
  const end = Math.max(...samples.map(sample => sample.length));
  const coverage = new Float64Array(sampleCount);
  const years = Array.from({ length: end }, (_, year) => {
    for (const [index, sample] of samples.entries()) {
      coverage[index] = sample[Math.min(year, sample.length - 1)];
    }
    coverage.sort();
    return { year, ...atRanks(coverage, ranks) };
  });
  return {
    years,
    completion: atRanks(completionYears, ranks),
    completedCount: completionYears.length,
    sampleCount
  };
}
