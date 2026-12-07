import { radiatorCapitalSource } from './radiator-capital.js';
import { rectennaCapitalSource } from './rectenna-capital.js';
import { capitalRecyclingEnergySource } from './capital-recycling-energy.js';
import { capitalLifetimeSource, capitalRecoverySource } from './capital-lifetime.js';
import { launcherCapitalSource } from './launcher-capital.js';
import { surfacePlantSource } from './surface-power-plant.js';
import { factoryCapitalSource } from './factory-capital.js';
import { propellantProductionSource } from './propellant-production.js';
import { refiningEnergySource } from './refining-energy.js';
import { launchWorkSource } from './mercury-launch-assistance.js';
import { projectedSolarAreaSource } from './mercury-power.js';
import { usableOreSource } from './ore-refining.js';
import { rocketEquationSource, standardGravitySource } from './ideal-propellant.js';
import { planeChangeSource } from './plane-change.js';
import { escapeEquationSource, gravitationalConstantSource, mercuryRadiusSource } from './mercury-escape.js';
import { auditMarkdown, equationAudit, equationLabels } from './equation-audit.js';

export function equationAuditPanel(panel, downloadFile) {
  panel.querySelector('#escape-radius-source').href = mercuryRadiusSource;
  panel.querySelector('#escape-gravity-source').href = gravitationalConstantSource;
  panel.querySelector('#escape-equation-source').href = escapeEquationSource;
  panel.querySelector('#plane-change-audit-source').href = planeChangeSource;
  panel.querySelector('#rocket-equation-source').href = rocketEquationSource;
  panel.querySelector('#standard-gravity-source').href = standardGravitySource;
  panel.querySelector('#slag-ore-source').href = usableOreSource;
  panel.querySelector('#mercury-solar-area-source').href = projectedSolarAreaSource;
  panel.querySelector('#launch-work-source').href = launchWorkSource;
  panel.querySelector('#refining-audit-source').href = refiningEnergySource;
  panel.querySelector('#propellant-production-audit-source').href = propellantProductionSource;
  panel.querySelector('#radiator-audit-source').href = radiatorCapitalSource;
  panel.querySelector('#rectenna-audit-source').href = rectennaCapitalSource;
  panel.querySelector('#capital-recycling-energy-audit-source').href = capitalRecyclingEnergySource;
  panel.querySelector('#capital-recovery-audit-source').href = capitalRecoverySource;
  panel.querySelector('#capital-lifetime-audit-source').href = capitalLifetimeSource;
  panel.querySelector('#launcher-capital-audit-source').href = launcherCapitalSource;
  panel.querySelector('#surface-plant-audit-source').href = surfacePlantSource;
  panel.querySelector('#factory-capital-audit-source').href = factoryCapitalSource;
  const list = panel.querySelector('dl');
  const chosenYear = panel.querySelector('#equation-year');
  const cap = panel.querySelector('#equation-cap');
  let current;
  let audit;
  const rows = Object.fromEntries(Object.entries(equationLabels).map(([key, label]) => {
    const group = document.createElement('div');
    const heading = document.createElement('dt');
    heading.textContent = label;
    const content = document.createElement('dd');
    const expression = document.createElement('span');
    const result = document.createElement('strong');
    result.dataset.equationResult = key;
    content.append(expression, result);
    group.append(heading, content);
    list.append(group);
    return [key, { expression, result }];
  }));

  function draw() {
    if (!panel.open || !current) return;
    const { settings, year, extra } = current;
    audit = equationAudit(settings, year, extra.pvCoefficient, extra.shellCount, extra.planeAngle, extra.specificImpulse,
      extra.slagBudget(), extra.powerBudget, extra.launchAssistance, extra.capitalBudget(), extra.plantBudget);
    for (const [key, [expression, result]] of Object.entries(audit.equations)) {
      rows[key].expression.textContent = expression + ' = ';
      rows[key].result.textContent = result;
    }
    chosenYear.textContent = audit.year;
    cap.textContent = audit.cap;
  }

  panel.addEventListener('toggle', draw);
  panel.querySelector('#download-equation-audit').addEventListener('click', () => {
    if (!audit) return;
    downloadFile(`mercury-swarm-audit-year-${audit.year}.md`, 'text/markdown;charset=utf-8', auditMarkdown(audit));
  });
  return {
    render(year, settings, extra) {
      current = { year, settings, extra };
      draw();
    }
  };
}
