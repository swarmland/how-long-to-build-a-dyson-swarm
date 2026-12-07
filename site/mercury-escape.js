import { mercuryRemnant } from './shell-geometry.js';

export const mercuryRadiusSource = 'https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html';
export const gravitationalConstantSource = 'https://physics.nist.gov/cuu/pdf/wall_2022.pdf#page=1';
export const escapeEquationSource = 'https://openstax.org/books/university-physics-volume-1/pages/13-key-equations';
export const mercuryRadiusMeters = 2_439_700;
export const gravitationalConstant = 6.67430e-11;

export function mercurySurfaceEscape(harvested) {
  if (!Number.isFinite(harvested) || harvested < 0) {
    throw new RangeError('Expected finite nonnegative harvested mass');
  }
  const { remainingMercury, radiusFraction } = mercuryRemnant(harvested);
  const radius = mercuryRadiusMeters * radiusFraction;
  // The uniform-density limit is zero when no surface remains.
  const specificEnergy = radius === 0 ? 0 : gravitationalConstant * remainingMercury / radius;
  const speed = Math.sqrt(2 * specificEnergy);
  return { remainingMercury, radius, specificEnergy, speed };
}
