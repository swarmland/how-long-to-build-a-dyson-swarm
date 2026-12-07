import { nominalSolarLuminosity, orbitalEnvironment } from './model.js';

export const opaqueShellSource = 'https://iopscience.iop.org/article/10.3847/1538-4357/ac3421/pdf#page=9';
export const shellCountRange = Object.freeze({ min: 1, max: 64, value: 1 });

export function shellShading(radius, collectorArea, shellCount = shellCountRange.value) {
  if (!Number.isInteger(shellCount) || shellCount < shellCountRange.min || shellCount > shellCountRange.max) {
    throw new RangeError('Unsupported shell count');
  }
  if (!Number.isFinite(collectorArea) || collectorArea < 0) {
    throw new RangeError('Expected finite nonnegative collector area');
  }

  const { areaTarget, incidentIrradiance } = orbitalEnvironment(radius);
  const geometricCoverage = collectorArea / areaTarget;
  const coverPerShell = Math.min(1, geometricCoverage / shellCount);
  // Compute the intercepted complement directly so tiny cover fractions survive.
  const logTransmission = shellCount * Math.log1p(-coverPerShell);
  const interceptedFraction = -Math.expm1(logTransmission);
  const interceptedWatts = nominalSolarLuminosity * interceptedFraction;
  const transmittedWatts = nominalSolarLuminosity * Math.exp(logTransmission);
  const unshadedWatts = collectorArea * incidentIrradiance;
  const shadingMultiplier = geometricCoverage === 0 ? 1 : Math.min(1, interceptedFraction / geometricCoverage);
  return { coverPerShell, interceptedFraction, interceptedWatts, transmittedWatts, unshadedWatts, shadingMultiplier };
}
