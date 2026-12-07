import { assumptionDefaults, defaults, simulate } from './model.js';
import { materialBottlenecks } from './material-bottlenecks.js';
import { flowAtYear } from './process-flows.js';

export const modeledYearSeconds = 365 * 24 * 60 * 60;
export const maxOperatingYears = 1000;

export function energyReturn(settings, {
  miningJoulesPerKg, deliveryJoulesPerKg, usefulWattsPerSquareMeter, operatingYears = 0
} = {}) {
  if ([miningJoulesPerKg, deliveryJoulesPerKg, usefulWattsPerSquareMeter]
      .some(value => !Number.isFinite(value) || value < 0)) {
    throw new RangeError('Enter nonnegative mining and delivery energy intensities and useful output.');
  }
  if (!Number.isInteger(operatingYears) || operatingYears < 0 || operatingYears > maxOperatingYears) {
    throw new RangeError('Enter a whole number of operating years within the supported range.');
  }

  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const { years: timeline } = simulate(scenario);
  const { annual, depletionYear } = materialBottlenecks(scenario);
  const intensities = { miningJoulesPerKg, deliveryJoulesPerKg };
  const years = [];
  let cumulativeInvestmentJ = 0;
  let cumulativeOutputJ = 0;
  let paybackYear = null;
  for (let year = 0; year <= depletionYear + operatingYears; year++) {
    const areaAtStart = year === 0 ? 0 : timeline[Math.min(year - 1, depletionYear)].area;
    const investedJ = year <= depletionYear ? flowAtYear(annual, year, intensities).energy.total : 0;
    const producedJ = areaAtStart * usefulWattsPerSquareMeter * modeledYearSeconds;
    cumulativeInvestmentJ += investedJ;
    cumulativeOutputJ += producedJ;
    const netJ = cumulativeOutputJ - cumulativeInvestmentJ;
    const eroi = cumulativeInvestmentJ > 0 ? cumulativeOutputJ / cumulativeInvestmentJ : null;
    if (!Number.isFinite(cumulativeInvestmentJ) || !Number.isFinite(cumulativeOutputJ) ||
        (eroi !== null && !Number.isFinite(eroi))) {
      throw new RangeError('The estimated energy return exceeds the supported numerical range.');
    }
    if (paybackYear === null && cumulativeInvestmentJ > 0 && netJ >= 0) paybackYear = year;
    years.push({ year, areaAtStart, investedJ, producedJ, cumulativeInvestmentJ, cumulativeOutputJ, netJ, eroi });
  }
  return { years, depletionYear, paybackYear };
}
