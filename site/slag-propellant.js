import { heliocentricPropellant } from './ideal-propellant.js';
import { assumptionDefaults, auditAtYear, defaults } from './model.js';
import { oreRefiningTimeline } from './ore-refining.js';

export const defaultSlagRecoveryPercent = 0;

export function allocateSlagPropellant({ harvested, refined, slag, delivered: plannedDelivery },
  recoverableFraction, propellantDryRatio) {
  const availablePropellant = slag * recoverableFraction;
  const delivered = propellantDryRatio === 0
    ? plannedDelivery
    : Math.min(plannedDelivery, availablePropellant / propellantDryRatio);
  const propellant = Math.min(availablePropellant, delivered * propellantDryRatio);
  return {
    harvested, refined, slag, plannedDelivery, availablePropellant, delivered, propellant,
    undelivered: refined - delivered,
    residualSlag: slag - propellant
  };
}

export function slagPropellantTimeline(settings = {}, {
  usableOrePercent, recoveryPercent = defaultSlagRecoveryPercent, planeAngle, specificImpulse
} = {}) {
  if (!Number.isFinite(recoveryPercent) || recoveryPercent < 0 || recoveryPercent > 100) {
    throw new RangeError('Recoverable slag must be between 0% and 100% by mass.');
  }
  const scenario = { ...defaults, ...assumptionDefaults, ...settings };
  const refining = oreRefiningTimeline(scenario, usableOrePercent);
  const { model: { filmMassPerArea } } = auditAtYear(scenario, 0);
  const maneuver = heliocentricPropellant(scenario.radius, planeAngle, specificImpulse);
  const recoveryFraction = recoveryPercent / 100;
  let completionYear = null;
  const years = refining.years.map(row => {
    const annual = allocateSlagPropellant(row.annual, recoveryFraction, maneuver.propellantDryRatio);
    const cumulative = allocateSlagPropellant(row.cumulative, recoveryFraction, maneuver.propellantDryRatio);
    const area = cumulative.delivered / filmMassPerArea;
    if (completionYear === null && area >= refining.areaTarget) completionYear = row.year;
    return { year: row.year, annual, cumulative, area, plannedArea: row.area };
  });
  return { ...refining, years, completionYear, plannedCompletionYear: refining.completionYear, recoveryPercent, maneuver };
}
