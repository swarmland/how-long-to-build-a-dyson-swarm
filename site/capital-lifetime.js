export const capitalLifetimeSource = 'https://www.nasa.gov/news-release/nasa-announces-artemis-concept-awards-for-nuclear-power-on-moon/';
export const capitalLifetimeRange = Object.freeze({ min: 0, max: 100, value: 10 });

function availableForReplacement({ refined, capital, plant, launcher }) {
  return Math.max(0, refined - capital - plant - launcher);
}

function afterReplacement(mass, replacement, deliveryFraction) {
  const remaining = Math.max(0, availableForReplacement(mass) - replacement);
  const delivered = remaining * deliveryFraction;
  return { ...mass, replacement, delivered, undelivered: remaining - delivered };
}

export function capitalLifetimeTimeline(launcherBudget, seedMass, lifetime = capitalLifetimeRange.value) {
  if (!Number.isInteger(lifetime) || lifetime < capitalLifetimeRange.min || lifetime > capitalLifetimeRange.max) {
    throw new RangeError('Unsupported equipment lifetime.');
  }
  if (!Number.isFinite(seedMass) || seedMass < 0) {
    throw new RangeError('Use a finite, nonnegative equipment seed mass.');
  }

  const { areaTarget, depletionYear, deliveryFraction, filmMassPerArea } = launcherBudget;
  const cohorts = [];
  let backlog = 0;
  let replaced = 0;
  let completionYear = null;
  const years = launcherBudget.years.map(({ year, annual, cumulative }) => {
    const retired = lifetime > 0 && year >= lifetime ? cohorts[year - lifetime] : 0;
    const openingBacklog = backlog;
    const replacementNeed = openingBacklog + retired;
    const replacement = Math.min(availableForReplacement(annual), replacementNeed);
    replaced += replacement;
    backlog = replacementNeed - replacement;
    const commissioned = (year === 0 ? seedMass : 0) + annual.capital + annual.plant + annual.launcher + replacement;
    cohorts.push(commissioned);
    const nominalMass = seedMass + cumulative.capital + cumulative.plant + cumulative.launcher;
    const activeMass = Math.max(0, nominalMass - backlog);
    const annualMass = afterReplacement(annual, replacement, deliveryFraction);
    const cumulativeMass = afterReplacement(cumulative, replaced, deliveryFraction);
    const area = cumulativeMass.delivered / filmMassPerArea;
    if (completionYear === null && area >= areaTarget) completionYear = year;
    return {
      year, retired, openingBacklog, replacementNeed, backlog, commissioned, nominalMass, activeMass,
      annual: annualMass, cumulative: cumulativeMass, area
    };
  });
  return { years, lifetime, seedMass, areaTarget, depletionYear, completionYear };
}
