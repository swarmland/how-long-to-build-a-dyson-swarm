import { assumptionDefaults, defaults, simulate } from './model.js';

const thresholds = [1, 10, 50, 100];

export function materialBottlenecks(settings = {}) {
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { years, areaTarget } = simulate(scenario);
  const growth = Math.LN2 / scenario.doubling;
  const initialRate = scenario.seedRate * 1e6;
  const deliveryFraction = scenario.efficiency / 100;
  const depletionYear = years.at(-1).year;

  const annual = years.map(({ year, harvested: cumulativeHarvest }, index) => {
    const harvested = cumulativeHarvest - (years[index - 1]?.harvested ?? 0);
    // Only the final sampling interval can be cut short by depletion.
    const potential = year === depletionYear
      ? initialRate * Math.exp(growth * (year - 1)) * Math.expm1(growth) / growth
      : harvested;
    const curtailed = Math.max(0, potential - harvested);
    const delivered = harvested * deliveryFraction;
    return { year, potential: harvested + curtailed, harvested, curtailed, undelivered: harvested - delivered, delivered };
  });
  const coverage = thresholds.map(percent => ({
    percent,
    year: years.find(({ area }) => area >= areaTarget * (percent / 100))?.year ?? null
  }));
  return { annual, coverage, depletionYear };
}
