import { modeledYearSeconds } from './energy-return.js';
import { heliocentricPropellant, idealPropellant, specificImpulseRange } from './ideal-propellant.js';
import { mercurySurfaceEscape } from './mercury-escape.js';

export const launchWorkSource = 'https://openstax.org/books/university-physics-volume-1/pages/7-2-kinetic-energy';
export const defaultAssistedLaunchPercent = 0;

export function mercuryLaunchAssistance(years, year, {
  annualFilmMass, radius, planeAngle, specificImpulse = specificImpulseRange.value,
  assistedPercent = defaultAssistedLaunchPercent
}) {
  if (!Number.isInteger(year) || year < 0 || year >= years.length) {
    throw new RangeError('Select a modeled year between zero and depletion.');
  }
  if (!Number.isFinite(assistedPercent) || assistedPercent < 0 || assistedPercent > 100) {
    throw new RangeError('Expected an assisted launch share between 0 and 100 percent.');
  }
  if (!Number.isFinite(annualFilmMass) || annualFilmMass < 0) {
    throw new RangeError('Expected nonnegative finite planned film mass.');
  }

  const dryMass = year === 0 ? 0 : annualFilmMass;
  const downstream = heliocentricPropellant(radius, planeAngle, specificImpulse, dryMass);
  const wetStackMass = dryMass + downstream.propellantMass;
  const { speed: escapeSpeed, specificEnergy } = mercurySurfaceEscape(years[Math.max(0, year - 1)].harvested);
  const allRocket = idealPropellant(escapeSpeed, specificImpulse, wetStackMass).propellantMass;
  const fraction = assistedPercent / 100;
  const propellantSaved = allRocket * fraction;
  const localRocketPropellant = allRocket - propellantSaved;
  const assistedMass = wetStackMass * fraction;
  const idealWorkJ = assistedMass * specificEnergy;
  const seconds = year === 0 ? 0 : modeledYearSeconds;
  const averagePowerW = seconds ? idealWorkJ / seconds : 0;
  if (!Number.isFinite(idealWorkJ)) throw new RangeError('Launch work exceeds numerical range.');

  return {
    dryMass, wetStackMass, escapeSpeed, specificEnergy, assistedMass,
    localRocketPropellant, propellantSaved, downstreamPropellant: downstream.propellantMass,
    idealWorkJ, averagePowerW, seconds
  };
}
