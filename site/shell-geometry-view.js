import { mercurySurfaceEscape } from './mercury-escape.js';
import { shellGeometry } from './shell-geometry.js';

const orbitNumber = new Intl.NumberFormat('en-US');
const originalRadius = 50;

export function shellGeometryPanel(panel) {
  const remnant = panel.querySelector('#mercury-remnant');
  const arc = panel.querySelector('#swarm-shell-coverage');
  const remainingMercury = panel.querySelector('#remaining-mercury');
  const remainingUsable = panel.querySelector('#remaining-usable');
  const remnantRadius = panel.querySelector('#mercury-remnant-radius');
  const escapeSpeed = panel.querySelector('#mercury-escape-speed');
  const escapeEnergy = panel.querySelector('#mercury-escape-energy');
  const coverage = panel.querySelector('#shell-coverage-value');
  const orbitalRadius = panel.querySelector('#shell-orbital-radius');

  function render({ years, areaTarget }, year, { radius, usableMass }) {
    const sample = years[year];
    const geometry = shellGeometry(sample, areaTarget, usableMass);
    const surface = mercurySurfaceEscape(sample.harvested);
    remnant.setAttribute('r', originalRadius * geometry.radiusFraction);
    arc.setAttribute('stroke-dasharray', geometry.arcFraction + ' 1');
    remainingMercury.textContent = geometry.remainingMercury.toExponential() + ' kg';
    remainingUsable.textContent = geometry.remainingUsable.toExponential() + ' kg';
    remnantRadius.textContent = (surface.radius / 1000).toFixed(2) + ' km';
    escapeSpeed.textContent = (surface.speed / 1000).toFixed(3) + ' km/s';
    escapeEnergy.textContent = (surface.specificEnergy / 1e6).toFixed(3) + ' MJ/kg';
    coverage.textContent = geometry.coverageFraction * 100 + '%';
    orbitalRadius.textContent = orbitNumber.format(radius * 1000) + ' km';
  }

  return { render };
}
