import { hohmannTransfer } from './hohmann-transfer.js';
import { planeChange } from './plane-change.js';

export const rocketEquationSource = 'https://www1.grc.nasa.gov/beginners-guide-to-aeronautics/ideal-rocket-equation/';
export const standardGravitySource = 'https://physics.nist.gov/cgi-bin/cuu/Value?gn=';
export const standardGravity = 9.80665;
export const specificImpulseRange = Object.freeze({ min: 100, max: 10000, value: 350 });

export function idealPropellant(deltaV, specificImpulse, dryMass) {
  if (!Number.isFinite(deltaV) || deltaV < 0) throw new RangeError('Expected nonnegative finite delta-v');
  if (!Number.isFinite(specificImpulse) ||
      specificImpulse < specificImpulseRange.min || specificImpulse > specificImpulseRange.max) {
    throw new RangeError('Unsupported specific impulse');
  }
  if (!Number.isFinite(dryMass) || dryMass < 0) throw new RangeError('Expected nonnegative finite dry mass');

  const exhaustSpeed = standardGravity * specificImpulse;
  const exponent = deltaV / exhaustSpeed;
  const wetDryRatio = Math.exp(exponent);
  const propellantDryRatio = Math.expm1(exponent);
  const propellantMass = dryMass * propellantDryRatio;
  if (!Number.isFinite(wetDryRatio) || !Number.isFinite(propellantMass)) {
    throw new RangeError('Ideal propellant result exceeds numerical range');
  }
  return { exhaustSpeed, wetDryRatio, propellantDryRatio, propellantMass };
}

export function heliocentricPropellant(radius, angle, specificImpulse = specificImpulseRange.value, dryMass = 1) {
  const transferDeltaV = hohmannTransfer(radius).totalDeltaV;
  const planeDeltaV = planeChange(radius, angle).deltaV;
  const totalDeltaV = transferDeltaV + planeDeltaV;
  return { transferDeltaV, planeDeltaV, totalDeltaV, ...idealPropellant(totalDeltaV, specificImpulse, dryMass) };
}
