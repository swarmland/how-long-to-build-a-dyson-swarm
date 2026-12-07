import {
  collectorLossSource, collectorRecoveryRange, collectorRecoverySource, defaultCollectorLossPercent, replacementTimeline
} from './collector-replacement.js';
import { maxOperatingYears } from './energy-return.js';
import { renderSankey, showQuantities } from './sankey.js';

function drawFilm(group, quantities, root, first, second) {
  renderSankey(group.querySelector('svg'), quantities, [[root], [first, second]], [[root, first], [root, second]]);
  showQuantities(group, quantities, 'kg');
}

export function collectorReplacementPanel(panel, getSettings, downloadFile) {
  const rate = panel.querySelector('#collector-loss');
  const rateValue = panel.querySelector('#collector-loss-value');
  const recovery = panel.querySelector('#collector-film-recovery');
  const recoveryValue = panel.querySelector('#collector-film-recovery-value');
  const horizon = panel.querySelector('#replacement-operating-years');
  const inspect = panel.querySelector('#replacement-inspect-year');
  const status = panel.querySelector('#replacement-status');
  const results = panel.querySelector('#replacement-results');
  const retiredFilm = panel.querySelector('#collector-retired-film');
  const virginFilm = panel.querySelector('#collector-virgin-film');
  const auditRows = [...panel.querySelectorAll('.replacement-audit dd')];
  const values = Object.fromEntries([...panel.querySelectorAll('[data-replacement-value]')]
    .map(output => [output.dataset.replacementValue, output]));
  panel.querySelector('#collector-loss-source').href = collectorLossSource;
  panel.querySelector('#collector-film-recovery-source').href = collectorRecoverySource;
  rate.value = defaultCollectorLossPercent;
  Object.assign(recovery, collectorRecoveryRange);
  horizon.max = maxOperatingYears;

  let timeline;
  let fingerprint;
  let selectedYear;

  function showYear() {
    const { filmMassPerArea, areaTarget, recoveryPercent } = timeline;
    const row = timeline.years[selectedYear];
    const coverage = row.activeArea / areaTarget * 100;
    const grossCoverage = row.grossArea / areaTarget * 100;
    values.coverage.textContent = coverage + '% effective coverage · ' + grossCoverage + '% gross coverage';
    values.film.textContent = filmMassPerArea + ' kg/m²';
    values.loss.textContent = row.previousArea + ' m² × ' + rate.value + '% = ' + row.lostArea + ' m²';
    values.need.textContent = row.lostArea + ' m² × ' + filmMassPerArea + ' kg/m² = ' + row.replacementNeedKg + ' kg';
    values.recovered.textContent = row.replacementNeedKg + ' kg × ' + recoveryPercent + '% = ' + row.recoveredKg + ' kg';
    values.residue.textContent = row.replacementNeedKg + ' kg − ' + row.recoveredKg + ' kg = ' + row.unrecoveredKg + ' kg';
    values.replacement.textContent = 'min(' + row.unrecoveredKg + ' kg, ' + row.deliveredKg + ' kg) = ' + row.replacementKg + ' kg';
    values.unfunded.textContent = row.unrecoveredKg + ' kg − ' + row.replacementKg + ' kg = ' + row.unfundedKg + ' kg';
    values.expansion.textContent = row.deliveredKg + ' kg − ' + row.replacementKg + ' kg = ' + row.expansionKg + ' kg';
    values.active.textContent = row.previousArea + ' m² − ' + row.lostArea + ' m² + ((' + row.deliveredKg +
      ' kg + ' + row.recoveredKg + ' kg) ÷ ' + filmMassPerArea + ' kg/m²) = ' + row.activeArea + ' m²';
    drawFilm(retiredFilm, { retired: row.replacementNeedKg, recovered: row.recoveredKg, residue: row.unrecoveredKg },
      'retired', 'recovered', 'residue');
    drawFilm(virginFilm, { delivered: row.deliveredKg, replacement: row.replacementKg, expansion: row.expansionKg },
      'delivered', 'replacement', 'expansion');
  }

  function render() {
    if (!panel.open) return;
    rateValue.textContent = rate.value + '% per year';
    recoveryValue.textContent = recovery.value + '%';
    recovery.setAttribute('aria-valuetext', recovery.value + ' percent');
    const options = {
      lossPercent: rate.valueAsNumber, operatingYears: horizon.valueAsNumber, recoveryPercent: recovery.valueAsNumber
    };
    const settings = getSettings();
    const next = JSON.stringify([settings, options]);
    if (next === fingerprint) return;
    fingerprint = next;
    try {
      timeline = replacementTimeline(settings, options);
      const end = timeline.years.at(-1).year;
      selectedYear = Math.min(selectedYear ?? timeline.depletionYear, end);
      inspect.value = selectedYear;
      inspect.max = end;
      status.textContent = 'Mercury depletion in year ' + timeline.depletionYear + '. ' +
        (timeline.completionYear === null ? 'Effective coverage stays below the target in this run.' :
          'Effective coverage first reaches the target in year ' + timeline.completionYear + '.');
      results.hidden = false;
      showYear();
    } catch (error) {
      timeline = undefined;
      results.hidden = true;
      status.textContent = error.message;
    }
  }

  panel.querySelector('#download-collector-replacement').addEventListener('click', () => {
    if (!timeline) return;
    const report = [
      '# In-orbit collector replacement audit',
      '',
      'Scenario A, elapsed year ' + selectedYear + '.',
      '',
      'Annual collector loss ' + rate.value + '%',
      'In-orbit collector film recovery ' + timeline.recoveryPercent + '%',
      '',
      values.coverage.textContent,
      '',
      ...auditRows.map(field => '- **' + field.previousElementSibling.textContent + '** — ' + field.textContent),
      '',
      '- [NASA P6 degradation measurements](' + collectorLossSource + ')',
      '- [JRC photovoltaic recycling study](' + collectorRecoverySource + ')',
      ''
    ];
    downloadFile('collector-replacement-year-' + selectedYear + '.md', 'text/markdown;charset=utf-8', report.join('\n'));
  });

  for (const control of [horizon, rate, recovery]) control.addEventListener('input', render);
  inspect.addEventListener('input', () => {
    if (!timeline || !inspect.validity.valid) return;
    selectedYear = inspect.valueAsNumber;
    showYear();
  });
  panel.addEventListener('toggle', render);
  rateValue.textContent = rate.value + '% per year';
  recoveryValue.textContent = recovery.value + '%';
  return { render };
}
