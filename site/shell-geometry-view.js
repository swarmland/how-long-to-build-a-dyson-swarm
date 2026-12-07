import { shellGeometry } from './shell-geometry.js';

const orbitNumber = new Intl.NumberFormat('en-US');
const originalRadius = 50;

export function shellGeometryPanel(panel) {
  const remnant = panel.querySelector('#mercury-remnant');
  const arc = panel.querySelector('#swarm-shell-coverage');
  const remainingMercury = panel.querySelector('#remaining-mercury');
  const remainingUsable = panel.querySelector('#remaining-usable');
  const coverage = panel.querySelector('#shell-coverage-value');
  const orbitalRadius = panel.querySelector('#shell-orbital-radius');

  function render({ years, areaTarget }, year, { radius, usableMass }) {
    const geometry = shellGeometry(years[year], areaTarget, usableMass);
    remnant.setAttribute('r', originalRadius * geometry.radiusFraction);
    arc.setAttribute('stroke-dasharray', geometry.arcFraction + ' 1');
    remainingMercury.textContent = geometry.remainingMercury.toExponential() + ' kg';
    remainingUsable.textContent = geometry.remainingUsable.toExponential() + ' kg';
    coverage.textContent = geometry.coverageFraction * 100 + '%';
    orbitalRadius.textContent = orbitNumber.format(radius * 1000) + ' km';
  }

  return { render };
}
