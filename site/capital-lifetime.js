export const capitalLifetimeSource = 'https://www.nasa.gov/news-release/nasa-announces-artemis-concept-awards-for-nuclear-power-on-moon/';
export const capitalLifetimeRange = Object.freeze({ min: 0, max: 100, value: 10 });
export const capitalRecoverySource = 'https://publications.jrc.ec.europa.eu/repository/bitstream/JRC58527/jrc58527.pdf#page=29';
export const capitalRecoveryRange = Object.freeze({ min: 0, max: 100, value: 90 });

function availableForReplacement({ refined, capital, plant, launcher }) {
  return Math.max(0, refined - capital - plant - launcher);
}

function afterReplacement(mass, replacement, deliveryFraction) {
  const remaining = Math.max(0, availableForReplacement(mass) - replacement);
  const delivered = remaining * deliveryFraction;
  return { ...mass, replacement, delivered, undelivered: remaining - delivered };
}

export function capitalLifetimeTimeline(launcherBudget, seedMass, lifetime = capitalLifetimeRange.value, recoveryPercent = 0) {
  if (!Number.isInteger(lifetime) || lifetime < capitalLifetimeRange.min || lifetime > capitalLifetimeRange.max) {
    throw new RangeError('Unsupported equipment lifetime.');
  }
  if (!Number.isFinite(seedMass) || seedMass < 0) {
    throw new RangeError('Use a finite, nonnegative equipment seed mass.');
  }

  if (!Number.isInteger(recoveryPercent) || recoveryPercent < capitalRecoveryRange.min || recoveryPercent > capitalRecoveryRange.max) {
    throw new RangeError('Unsupported capital recycling percentage.');
  }

  const recoveryFraction = recoveryPercent / 100;
  const { areaTarget, depletionYear, deliveryFraction, filmMassPerArea } = launcherBudget;
  const cohorts = [];
  let backlog = 0;
  let virginTotal = 0;
  let retiredTotal = 0;
  let recoveredTotal = 0;
  let completionYear = null;
  const years = launcherBudget.years.map(({ year, annual, cumulative }) => {
    const retired = lifetime > 0 && year >= lifetime ? cohorts[year - lifetime] : 0;
    const openingBacklog = backlog;
    const replacementNeed = openingBacklog + retired;
    const recovered = retired * recoveryFraction;
    const virginNeed = replacementNeed - recovered;
    const virginReplacement = Math.min(availableForReplacement(annual), virginNeed);
    const installedReplacement = recovered + virginReplacement;
    backlog = virginNeed - virginReplacement;
    retiredTotal += retired;
    recoveredTotal += recovered;
    virginTotal += virginReplacement;
    const commissioned = (year === 0 ? seedMass : 0) + annual.capital + annual.plant + annual.launcher + installedReplacement;
    cohorts.push(commissioned);
    const nominalMass = seedMass + cumulative.capital + cumulative.plant + cumulative.launcher;
    const activeMass = Math.max(0, nominalMass - backlog);
    const recovery = { retired, recovered, residue: retired - recovered };
    const cumulativeRecovery = { retired: retiredTotal, recovered: recoveredTotal, residue: retiredTotal - recoveredTotal };
    const annualMass = afterReplacement(annual, virginReplacement, deliveryFraction);
    const cumulativeMass = afterReplacement(cumulative, virginTotal, deliveryFraction);
    const area = cumulativeMass.delivered / filmMassPerArea;
    if (completionYear === null && area >= areaTarget) completionYear = year;
    return {
      year, retired, openingBacklog, replacementNeed, backlog, commissioned, nominalMass, activeMass,
      installedReplacement, recovery, cumulativeRecovery, annual: annualMass, cumulative: cumulativeMass, area
    };
  });
  return { years, lifetime, seedMass, recoveryPercent, areaTarget, depletionYear, completionYear, deliveryFraction, filmMassPerArea };
}
