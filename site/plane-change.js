import { nominalSolarMassParameter } from './hohmann-transfer.js';
import { orbitalEnvironment } from './model.js';

export const planeChangeSource = 'https://spsweb.fltops.jpl.nasa.gov/portaldataops/mpg/MPG_Docs/MPG%20Book/Release/Chapter7-OrbitalMechanics.pdf#page=41';
export const planeChangeAngleRange = Object.freeze({ min: 0, max: 180, value: 0 });

export function planeChange(radius, angleDegrees = planeChangeAngleRange.value) {
  if (!Number.isFinite(angleDegrees) ||
      angleDegrees < planeChangeAngleRange.min || angleDegrees > planeChangeAngleRange.max) {
    throw new RangeError('Unsupported plane-change angle');
  }
  const { orbitalRadiusMeters } = orbitalEnvironment(radius);
  const angleRadians = angleDegrees * (Math.PI / 180);
  const circularSpeed = Math.sqrt(nominalSolarMassParameter / orbitalRadiusMeters);
  const deltaV = 2 * circularSpeed * Math.sin(angleRadians / 2);
  return { orbitalRadiusMeters, angleRadians, circularSpeed, deltaV };
}
