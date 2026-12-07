import { mercuryMass } from './model.js';

export function mercuryRemnant(harvested) {
  const remainingMercury = Math.max(0, mercuryMass - harvested);
  const radiusFraction = Math.cbrt(remainingMercury / mercuryMass);
  return { remainingMercury, radiusFraction };
}

export function shellGeometry({ harvested, area }, areaTarget, usableMercuryPercent) {
  const reserve = mercuryMass * (usableMercuryPercent / 100);
  const remainingUsable = Math.max(0, reserve - harvested);
  const { remainingMercury, radiusFraction } = mercuryRemnant(harvested);
  const coverageFraction = area / areaTarget;
  return {
    remainingUsable,
    remainingMercury,
    radiusFraction,
    coverageFraction,
    arcFraction: Math.min(1, coverageFraction)
  };
}
