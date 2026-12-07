import { assumptionDefaults, defaults, scenarioRanges, simulate } from './model.js';

export const sensitivityPercent = 20;

export function sweepCompletion(settings = {}) {
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { completionYear: baselineYear } = simulate(scenario);

  function evaluate(key, value) {
    const { completionYear } = simulate({ ...scenario, [key]: value });
    return {
      value,
      completionYear,
      delta: baselineYear === null || completionYear === null ? null : completionYear - baselineYear
    };
  }

  const rows = Object.entries(scenarioRanges).map(([key, { min, max }]) => {
    const value = scenario[key];
    if (!Number.isSafeInteger(value)) throw new RangeError('Sensitivity requires whole slider values');
    const step = Math.max(1, Math.round(value * sensitivityPercent / 100));
    return { key, value, low: evaluate(key, Math.max(min, value - step)), high: evaluate(key, Math.min(max, value + step)) };
  });

  function rank({ low, high }) {
    const endpoints = [low, high];
    const reachable = endpoints.filter(point => point.completionYear !== null);
    if (baselineYear === null) {
      return reachable.length ? [0, Math.min(...reachable.map(point => point.completionYear))] : [1, 0];
    }
    const impact = Math.max(0, ...reachable.map(point => Math.abs(point.delta)));
    return [reachable.length < endpoints.length ? 0 : 1, -impact];
  }
  rows.sort((a, b) => {
    const [aGroup, aOrder] = rank(a);
    const [bGroup, bOrder] = rank(b);
    return aGroup - bGroup || aOrder - bOrder;
  });
  return { baselineYear, rows };
}
