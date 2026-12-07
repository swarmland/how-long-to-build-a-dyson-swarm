import { checkOreRefining } from './ore-refining-check.js';
import { checkCollectorReplacement } from './collector-replacement-check.js';
import { checkEnergyReturn } from './energy-return-check.js';
import { checkGoalSeek } from './goal-seek-check.js';
import { checkSnapshots } from './snapshot-check.js';
import { checkEquationAudit } from './equation-audit-check.js';
import { checkShellGeometry } from './shell-geometry-check.js';
import { checkProcessFlows } from './process-flow-check.js';
import { checkBottlenecks } from './bottleneck-check.js';
import { checkHeatmap } from './heatmap-check.js';
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createServer } from 'node:http';
import { readFile } from 'node:fs/promises';
import { simulate, defaults } from '../site/model.js';
import { chromium } from 'playwright';

test('built chart responds to each input', async () => {
  const assets = {'/':'index.html','/app.js':'app.js','/model.js':'model.js','/sensitivity.js':'sensitivity.js','/monte-carlo.js':'monte-carlo.js','/completion-diagnostics.js':'completion-diagnostics.js','/monte-carlo-view.js':'monte-carlo-view.js','/parameter-grid.js':'parameter-grid.js','/parameter-grid-view.js':'parameter-grid-view.js','/material-bottlenecks.js':'material-bottlenecks.js','/bottleneck-view.js':'bottleneck-view.js','/process-flows.js':'process-flows.js','/process-flow-view.js':'process-flow-view.js','/shell-geometry.js':'shell-geometry.js','/shell-geometry-view.js':'shell-geometry-view.js','/equation-audit-view.js':'equation-audit-view.js','/equation-audit.js':'equation-audit.js','/simulator-snapshot.js':'simulator-snapshot.js','/snapshot-view.js':'snapshot-view.js','/goal-seek.js':'goal-seek.js','/goal-seek-view.js':'goal-seek-view.js','/energy-return.js':'energy-return.js','/energy-return-view.js':'energy-return-view.js','/collector-replacement.js':'collector-replacement.js','/collector-recycling-energy.js':'collector-recycling-energy.js','/stationkeeping-energy.js':'stationkeeping-energy.js','/collector-replacement-view.js':'collector-replacement-view.js','/ore-refining.js':'ore-refining.js','/ore-refining-view.js':'ore-refining-view.js','/sankey.js':'sankey.js','/hohmann-transfer.js':'hohmann-transfer.js','/photovoltaic-thermal.js':'photovoltaic-thermal.js','/radiation-pressure.js':'radiation-pressure.js','/shell-shading.js':'shell-shading.js','/mercury-escape.js':'mercury-escape.js','/plane-change.js':'plane-change.js','/ideal-propellant.js':'ideal-propellant.js','/slag-propellant.js':'slag-propellant.js','/mercury-power.js':'mercury-power.js','/swarm-power-transfer.js':'swarm-power-transfer.js','/mercury-launch-assistance.js':'mercury-launch-assistance.js','/refining-energy.js':'refining-energy.js','/propellant-production.js':'propellant-production.js','/factory-capital.js':'factory-capital.js','/surface-power-plant.js':'surface-power-plant.js','/surface-power-plant-view.js':'surface-power-plant-view.js','/launcher-capital.js':'launcher-capital.js','/capital-lifetime.js':'capital-lifetime.js','/rectenna-capital.js':'rectenna-capital.js','/rectenna-capital-view.js':'rectenna-capital-view.js','/radiator-capital.js':'radiator-capital.js','/radiator-capital-view.js':'radiator-capital-view.js','/capital-recycling-energy.js':'capital-recycling-energy.js','/capital-recycling-energy-view.js':'capital-recycling-energy-view.js','/style.css':'style.css'};
  const types = { html:'text/html', js:'text/javascript', css:'text/css' };
  const server = createServer(async (req, res) => {
    const file = assets[new URL(req.url, 'http://localhost').pathname];
    if (!file) { res.writeHead(404).end(); return; }
    try {
      const bytes = await readFile(new URL('../dist/' + file, import.meta.url));
      res.writeHead(200, {'Content-Type':types[file.split('.').at(-1)]}).end(bytes);
    } catch { res.writeHead(500).end(); }
  });
  await new Promise((resolve,reject) => server.once('error',reject).listen(0,'127.0.0.1',resolve));
  let browser;
  try {
    browser = await chromium.launch({channel:process.env.CHROME_CHANNEL || undefined, executablePath:process.env.CHROME_BIN || undefined});
    const recording = process.env.RECORD_DEMO === '1';
    const size = { width: 1200, height: 960 };
    const context = await browser.newContext({
      viewport: size,
      recordVideo: recording ? { dir: 'test-results', size } : undefined
    });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('console', msg => { if (msg.type() === 'error') errors.push(msg.text()); });
    const root = 'http://127.0.0.1:' + server.address().port;
    await page.goto(root + '/?doubling=20&efficiency=30&thickness=200');
    const session = await context.newCDPSession(page);
    const { root: documentNode } = await session.send('DOM.getDocument');
    for (const [id, unit, restored] of [['doubling', 'years', 20], ['efficiency', '%', 30], ['thickness', 'μm', 200]]) {
      const { nodeId } = await session.send('DOM.querySelector', { nodeId: documentNode.nodeId, selector: '#' + id });
      for (const expected of [restored, restored + 1]) {
        if (expected !== restored) await page.locator('#' + id).press('ArrowRight');
        const { nodes } = await session.send('Accessibility.getPartialAXTree', { nodeId, fetchRelatives: false });
        assert.equal(nodes[0].role.value, 'slider');
        assert.equal(nodes[0].description.value, unit);
        assert.equal(Number(nodes[0].value.value), expected);
      }
    }
    await session.detach();
    await page.goto(root);
    for (const [query, label, year] of [
      ['', 'Inspect first year at target', 403],
      ['?doubling=20&efficiency=30&thickness=200', 'Inspect first year at target', 826],
      ['?efficiency=0', 'Inspect depletion year', 444]
    ]) {
      await page.goto(root + '/' + query);
      await page.getByRole('button', { name: label }).press('Enter');
      assert.equal(await page.getByLabel('Inspect year', { exact: true }).inputValue(), String(year));
      assert.equal(new URL(page.url()).searchParams.get('year'), String(year));
      const settings = { ...defaults };
      for (const [key, value] of new URLSearchParams(query)) settings[key] = Number(value);
      const sample = simulate(settings).years[year];
      assert.equal(await page.locator('#year-values').textContent(),
        sample.harvested.toExponential(4) + ' kg harvested · ' +
        sample.launched.toExponential(4) + ' kg launched · ' +
        (sample.area / 1e6).toExponential(4) + ' km² of collectors');
    }
    for (const [id,value,expected] of [['doubling',20,'786 years'],['efficiency',30,'413 years'],['thickness',200,'413 years'],['thickness',1,'337 years'],['efficiency',0,'Unreachable']]) {
      await page.goto(root);
      await page.waitForFunction(() => document.querySelector('#result').textContent === '403 years');
      const chart = page.locator('#swarm-chart');
      if (recording) await page.waitForTimeout(900);
      const before = await chart.evaluate(c => c.toDataURL());
      await page.locator('#'+id).fill(String(value));
      assert.equal(await page.locator('#result').textContent(), expected);
      const editedYear = simulate({ ...defaults, [id]: value }).completionYear;
      const defaultYear = simulate().completionYear;
      const diff = editedYear - defaultYear;
      const comparison = editedYear === null ? 'Default reaches the target in ' + defaultYear + ' years.' :
        Math.abs(diff) + ' years ' + (diff < 0 ? 'earlier' : 'later') + ' than the default (' + defaultYear + ' years).';
      assert.equal(await page.locator('#comparison').textContent(), comparison);
      assert.notEqual(await chart.evaluate(c => c.toDataURL()), before);
      if (recording) await page.waitForTimeout(1600);
      console.log(id, value, '403 years ->', expected);
    }
    await page.goto(root);
    const inspector = page.getByLabel('Inspect year');
    async function checkYear(year, settings = defaults) {
      assert.equal(await inspector.inputValue(), String(year));
      const row = simulate(settings).years[year];
      const fields = [row.harvested, row.launched, row.area / 1e6].map(value => value.toExponential(4));
      const table = await page.locator('tbody tr').nth(year).locator('td').allTextContents();
      assert.deepEqual(table, [String(year), ...fields]);
      assert.equal(await page.locator('#year-values').textContent(), fields[0] + ' kg harvested · ' +
        fields[1] + ' kg launched · ' + fields[2] + ' km² of collectors');
    }
    const disclosure = page.getByText('Year-by-year results', {exact:true});
    await disclosure.click();
    await page.locator('tbody tr').first().waitFor({state:'visible'});
    await checkYear(0);
    const getChart = () => page.locator('#swarm-chart').evaluate(c => c.toDataURL());
    const initialChart = await getChart();
    await inspector.fill('399');
    await inspector.press('ArrowUp');
    await checkYear(400);
    assert.notEqual(await getChart(), initialChart);
    await page.locator('#efficiency').fill('30');
    await checkYear(400, { ...defaults, efficiency: 30 });
    await page.locator('#doubling').fill('1');
    await checkYear(48, { ...defaults, efficiency: 30, doubling: 1 });
    await page.goto(root + '/?campaign=review#chart');
    const historySize = await page.evaluate(() => history.length);
    for (const [id, value] of Object.entries({doubling:20, efficiency:30, thickness:200})) {
      await page.locator('#' + id).fill(String(value));
    }
    assert.equal(await page.evaluate(() => history.length), historySize);
    const scenarioUrl = new URL(page.url());
    assert.equal(scenarioUrl.searchParams.get('campaign'), 'review');
    assert.equal(scenarioUrl.hash, '#chart');
    const editedChart = await getChart();
    const fresh = await browser.newPage({viewport:size});
    try {
      await fresh.goto(scenarioUrl.href);
      for (const [id, value] of Object.entries({doubling:20, efficiency:30, thickness:200})) {
        assert.equal(await fresh.locator('#' + id).inputValue(), String(value));
      }
      assert.equal(await fresh.locator('#result').textContent(), '826 years');
      assert.equal(await fresh.locator('#swarm-chart').evaluate(c => c.toDataURL()), editedChart);
      await fresh.goto(root + '/?doubling=&efficiency=0&thickness=5001');
      assert.equal(await fresh.locator('#result').textContent(), 'Unreachable');
      assert.equal(await fresh.locator('#doubling').inputValue(), '10');
      assert.equal(await fresh.locator('#efficiency').inputValue(), '0');
      assert.equal(await fresh.locator('#thickness').inputValue(), '100');
    } finally { await fresh.close(); }
    await page.goto(root);
    await page.getByText('Year-by-year results', {exact:true}).click();
    for (const settings of [defaults, {doubling: 20, efficiency: 0, thickness: 200}]) {
      for (const [key, value] of Object.entries(settings)) await page.locator('#' + key).fill(String(value));
      const downloadEvent = page.waitForEvent('download');
      await page.getByRole('button', {name:'Download annual data (CSV)'}).click();
      const download = await downloadEvent;
      assert.equal(download.suggestedFilename(), 'mercury-swarm.csv');
      const csv = await readFile(await download.path(), 'utf8');
      const [header, ...lines] = csv.trimEnd().split(/\r?\n/);
      assert.equal(header, 'year,harvested_kg,launched_kg,collector_area_m2,doubling_years,delivery_percent,thickness_um');
      // Test exact CSV round-tripping against the engine in the exporting runtime.
      const years = await page.evaluate(async values => {
        const { simulate } = await import('./model.js');
        return simulate(values).years;
      }, settings);
      assert.equal(lines.length, years.length);
      years.forEach((row, index) => assert.deepEqual(lines[index].split(',').map(Number),
        [row.year, row.harvested, row.launched, row.area, settings.doubling, settings.efficiency, settings.thickness]));
    }
    await page.goto(root);
    await inspector.fill('400');
    const output = await page.locator('#year-values').textContent();
    const beforeScale = await getChart();
    const scaleChoice = page.getByLabel('Vertical scale');
    await scaleChoice.focus();
    await scaleChoice.press('End');
    assert.equal(await scaleChoice.inputValue(), 'linear');
    assert.notEqual(await getChart(), beforeScale);
    assert.equal(await inspector.inputValue(), '400');
    assert.equal(await page.locator('#year-values').textContent(), output);
    assert.equal(await page.locator('#result').textContent(), '403 years');
    await page.locator('#efficiency').fill('0');
    await page.reload();
    assert.equal(await scaleChoice.inputValue(), 'linear');
    assert.equal(await page.locator('#result').textContent(), 'Unreachable');
    await page.goto(root);
    const exact = page.getByRole('spinbutton', {name:'Collector thickness in μm'});
    for (const [value, result] of [['1740', '444 years'], ['1741', 'Unreachable']]) {
      await exact.fill(value);
      assert.equal(await page.locator('#thickness').inputValue(), value);
      assert.equal(new URL(page.url()).searchParams.get('thickness'), value);
      assert.equal(await page.locator('#result').textContent(), result);
    }
    for (const invalid of ['', '5001', '1.5']) {
      await exact.fill(invalid);
      await exact.press('Tab');
      assert.equal(await exact.inputValue(), '1741');
      assert.equal(await page.locator('#result').textContent(), 'Unreachable');
    }
    await page.locator('#thickness').fill('100');
    assert.equal(await exact.inputValue(), '100');
    await page.getByRole('spinbutton', {name:'Launch efficiency in %'}).fill('0');
    assert.equal(await page.locator('#efficiency').inputValue(), '0');
    await page.getByRole('spinbutton', {name:'Factory doubling time in years'}).fill('20');
    assert.equal(await page.locator('#doubling').inputValue(), '20');
    await page.goto(root);
    const summary = page.locator('#summary');
    await page.locator('#thickness').fill('1741');
    assert.match(await summary.textContent(), /up to 1740 μm/);
    await page.locator('#thickness').fill('1740');
    assert.equal(await page.locator('#result').textContent(), '444 years');
    assert.doesNotMatch(await summary.textContent(), /up to/);
    await page.locator('#thickness').fill('1741');
    await page.locator('#doubling').fill('20');
    assert.match(await summary.textContent(), /up to 1740 μm/);
    await page.locator('#efficiency').fill('30');
    assert.match(await summary.textContent(), /up to 870 μm/);
    await page.locator('#thickness').fill('870');
    assert.doesNotMatch(await summary.textContent(), /up to/);
    assert.notEqual(await page.locator('#result').textContent(), 'Unreachable');
    await page.locator('#efficiency').fill('0');
    assert.match(await summary.textContent(), /no collector material reaches orbit/);
    assert.doesNotMatch(await summary.textContent(), /up to/);
    for (const [efficiency, thickness, coverage, result] of [
      [74, 2147, 'just under 100%', 'Unreachable'],
      [1, 29, 'just over 100%', '444 years']
    ]) {
      await page.goto(root + '/?efficiency=' + efficiency + '&thickness=' + thickness);
      assert.equal(await page.locator('#result').textContent(), result);
      assert.ok((await summary.textContent()).includes(coverage));
    }
    await page.goto(root);
    const rows = page.locator('tbody tr');
    await inspector.fill('10');
    const edits = { ...defaults };
    for (const [key, value] of Object.entries({ efficiency: 30, thickness: 200, doubling: 50 })) {
      const before = await getChart();
      await page.locator('#' + key).fill(String(value));
      assert.equal(await rows.count(), 0);
      assert.notEqual(await getChart(), before);
      assert.equal(await inspector.inputValue(), '10');
      edits[key] = value;
      const sample = simulate(edits).years[10];
      assert.equal(await page.locator('#year-values').textContent(),
        sample.harvested.toExponential(4) + ' kg harvested · ' +
        sample.launched.toExponential(4) + ' kg launched · ' +
        (sample.area / 1e6).toExponential(4) + ' km² of collectors');
    }
    await disclosure.click();
    await rows.first().waitFor({state:'visible'});
    assert.equal(await rows.count(), 2104);
    await page.locator('#doubling').fill('1');
    assert.equal(await rows.count(), 49);
    await disclosure.click();
    await rows.first().waitFor({state:'detached'});
    await page.locator('#doubling').fill('10');
    assert.equal(await rows.count(), 0);
    await disclosure.click();
    await rows.first().waitFor({state:'visible'});
    assert.equal(await rows.count(), 445);
    assert.equal(await rows.last().locator('td').first().textContent(), '444');
    await page.goto(root);
    await page.getByText('Physical assumptions', { exact: true }).click();
    const settings = { ...defaults };
    for (const [id, value] of Object.entries({ seedRate: 2000, usableMass: 20, density: 5400, radius: 100000 })) {
      const before = await getChart();
      await page.locator('#' + id).fill(String(value));
      settings[id] = value;
      const result = simulate(settings);
      assert.equal(await page.locator('#result').textContent(),
        result.completionYear === null ? 'Unreachable' : result.completionYear + ' years');
      assert.notEqual(await getChart(), before);
      assert.equal(new URL(page.url()).searchParams.get(id), String(value));
    }
    const updated = await getChart();
    await page.reload();
    assert.equal(await getChart(), updated);
    await page.getByText('Physical assumptions', { exact: true }).click();
    assert.equal(await page.locator('#usableMass').inputValue(), '20');
    assert.equal(await page.locator('#radius').inputValue(), '100000');
    assert.match(await page.locator('#summary').textContent(), /Available Mercury material/);
    const physical = page.locator('#physical-controls');
    assert.equal(await physical.getByRole('link', { name: 'NASA Mercury mass' }).getAttribute('href'),
      'https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html');
    assert.equal(await physical.getByRole('link', { name: 'NASA Mercury semimajor axis' }).getAttribute('href'),
      'https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html');
    assert.equal(await physical.getByRole('link', { name: 'Royal Society of Chemistry aluminium density' }).getAttribute('href'),
      'https://periodic-table.rsc.org/element/13/Aluminium');
    assert.equal(await physical.getByText('Illustrative starting rate.').count(), 1);
    await page.goto(root + '/?usableMass=101&density=0&radius=1.5&seedRate=malformed');
    assert.equal(await page.locator('#result').textContent(), '403 years');
    await page.goto(root + '/?doubling=20&efficiency=30&thickness=200');
    await page.getByText('Edit Scenario B', { exact: true }).click();
    const beforeComparison = await getChart();
    await page.locator('#b-doubling').fill('1');
    await page.locator('#b-efficiency').fill('0');
    await page.getByText('Scenario B physical assumptions', { exact: true }).click();
    await page.locator('#b-radius').fill('100000');
    assert.notEqual(await getChart(), beforeComparison);
    assert.equal(await page.locator('#doubling').inputValue(), '20');
    assert.equal(await page.locator('#efficiency').inputValue(), '30');
    assert.equal(await page.locator('#scenario-a-result').textContent(), 'Target reached in year 826 · Depleted in year 868');
    assert.equal(await page.locator('#scenario-b-result').textContent(), 'Target unreachable · Depleted in year 48');
    await inspector.fill('500');
    const aRow = simulate({ doubling: 20, efficiency: 30, thickness: 200 }).years[500];
    const aText = aRow.harvested.toExponential(4) + ' kg harvested · ' +
      aRow.launched.toExponential(4) + ' kg launched · ' +
      (aRow.area / 1e6).toExponential(4) + ' km² of collectors';
    const bText = 'At depletion (year 48) · 3.3010e+23 kg harvested · 0.0000e+0 kg launched · 0.0000e+0 km² of collectors';
    assert.equal(await page.locator('#scenario-a-year').textContent(), aText);
    assert.equal(await page.locator('#scenario-b-year').textContent(), bText);
    const comparisonAddress = new URL(page.url());
    const restoredComparison = await browser.newPage({ viewport: size });
    try {
      await restoredComparison.goto(comparisonAddress.href);
      assert.equal(await restoredComparison.locator('#doubling').inputValue(), '20');
      assert.equal(await restoredComparison.locator('#b-doubling').inputValue(), '1');
      assert.equal(await restoredComparison.locator('#b-radius').inputValue(), '100000');
      assert.equal(await restoredComparison.getByLabel('Inspect year').inputValue(), '500');
      assert.equal(await restoredComparison.locator('#scenario-a-year').textContent(), aText);
      assert.equal(await restoredComparison.locator('#scenario-b-year').textContent(), bText);
    } finally {
      await restoredComparison.close();
    }
    await page.goto(root + '/?doubling=1&b-doubling=20&b-radius=100000&year=500');
    assert.equal(await inspector.inputValue(), '500');
    assert.match(await page.locator('#scenario-a-year').textContent(), /At depletion \(year 48\)/);
    assert.equal(await page.locator('#scenario-b-result').textContent(), 'Target reached in year 817 · Depleted in year 868');
    const exportedSettings = [
      { doubling: 20, efficiency: 30, thickness: 200, seedRate: 1800, usableMass: 80, density: 2750, radius: 58000 },
      { doubling: 1, efficiency: 0, thickness: 300, seedRate: 2500, usableMass: 25, density: 3100, radius: 100000 }
    ];
    const pairedParams = new URLSearchParams();
    for (const [index, settings] of exportedSettings.entries()) {
      for (const [key, value] of Object.entries(settings)) pairedParams.set((index ? 'b-' : '') + key, value);
    }
    const exportPage = await browser.newPage({ viewport: size });
    try {
      await exportPage.goto(root + '/?' + pairedParams);
      await exportPage.getByText('Year-by-year results', { exact: true }).click();
      const exportEvent = exportPage.waitForEvent('download');
      await exportPage.getByRole('button', { name: 'Download comparison (CSV)' }).click();
      const file = await exportEvent;
      assert.equal(file.suggestedFilename(), 'mercury-swarm-comparison.csv');
      const [header, ...rows] = (await readFile(await file.path(), 'utf8')).trimEnd().split(/\r?\n/);
      assert.equal(header, 'scenario,year,harvested_kg,launched_kg,collector_area_m2,doubling_years,delivery_percent,thickness_um,initial_harvest_million_kg_per_year,usable_mercury_percent,density_kg_per_m3,orbital_radius_thousand_km');
      const sequences = await exportPage.evaluate(async settings => {
        const { simulate } = await import('./model.js');
        return settings.map(scenario => simulate(scenario).years);
      }, exportedSettings);
      assert.notEqual(sequences[0].length, sequences[1].length);
      const expected = sequences.flatMap((series, index) => series.map(({year, harvested, launched, area}) =>
        [index ? 'B' : 'A', year, harvested, launched, area, ...Object.values(exportedSettings[index])]));
      assert.equal(rows.length, expected.length);
      rows.forEach((row, i) => {
        const [scenario, ...numbers] = row.split(',');
        assert.deepEqual([scenario, ...numbers.map(Number)], expected[i]);
      });
    } finally {
      await exportPage.close();
    }
    await page.goto(root + '/?seedRate=3500&usableMass=45&density=9999&radius=150000&b-doubling=3&b-efficiency=0');
    const fields = ['doubling', 'efficiency', 'thickness', 'seedRate', 'usableMass', 'density', 'radius'];
    const presetCases = [
      ['baseline', [10, 60, 100, 1000, 100, 2700, 57909], '403 years'],
      ['slow', [20, 30, 200, 1000, 100, 2700, 57909], '826 years'],
      ['budget', [10, 50, 1452, 1000, 100, 2700, 57909], 'Unreachable']
    ];
    const presetA = page.getByLabel('Scenario A preset');
    const presetB = page.getByLabel('Scenario B preset');
    assert.equal(await presetA.inputValue(), '');
    for (const [name, values, outcome] of presetCases) {
      await presetA.selectOption(name);
      assert.deepEqual(await Promise.all(fields.map(id => page.locator('#' + id).inputValue())), values.map(String));
      assert.equal(await page.locator('#result').textContent(), outcome);
      assert.equal(await page.locator('#b-doubling').inputValue(), '3');
      assert.equal(await page.locator('#b-efficiency').inputValue(), '0');
      const note = page.locator('#preset-controls .preset-source');
      assert.match(await note.textContent(), /illustrative/i);
      const link = await note.getByRole('link').getAttribute('href');
      assert.equal(link, name === 'budget' ? 'https://doi.org/10.1016/j.actaastro.2013.04.002' :
        'https://nssdc.gsfc.nasa.gov/planetary/factsheet/mercuryfact.html');
    }
    assert.match(await page.locator('#summary').textContent(), /yielding 99\.9%/);
    const budget = simulate({ ...defaults, efficiency: 50, thickness: 1452 });
    assert.ok(Math.abs(budget.years.at(-1).area / budget.areaTarget - 0.99904) < 0.000001);
    for (const [name, values] of presetCases) {
      await presetB.selectOption(name);
      assert.deepEqual(await Promise.all(fields.map(id => page.locator('#b-' + id).inputValue())), values.map(String));
      assert.equal(await presetA.inputValue(), 'budget');
    }
    await presetB.selectOption('slow');
    await page.reload();
    assert.equal(await presetA.inputValue(), 'budget');
    assert.equal(await presetB.inputValue(), 'slow');
    await page.locator('#b-doubling').fill('19');
    assert.equal(await presetB.inputValue(), '');
    await page.goto(root);
    const sensitivity = page.locator('#sensitivity');
    assert.equal(await sensitivity.locator('li').count(), 0);
    await sensitivity.getByText('Completion-year sensitivity', { exact: true }).click();
    const orderedSettings = () => sensitivity.locator('li').evaluateAll(items => items.map(item => item.dataset.setting));
    await sensitivity.locator('li').first().waitFor({ state: 'visible' });
    assert.deepEqual(await orderedSettings(), ['doubling', 'radius', 'efficiency', 'thickness', 'seedRate', 'density', 'usableMass']);
    const doublingRow = sensitivity.locator('[data-setting="doubling"]');
    const endpoints = doublingRow.locator('.sensitivity-endpoint');
    assert.match(await endpoints.first().textContent(), /Low 8 years−78 years/);
    assert.match(await endpoints.last().textContent(), /High 12 years\+77 years/);
    assert.equal(await endpoints.first().locator('.sensitivity-bar').evaluate(bar => bar.style.left), '0%');
    assert.equal(await endpoints.last().locator('.sensitivity-bar').evaluate(bar => bar.style.left), '50%');
    await page.locator('#thickness').fill('1741');
    assert.deepEqual((await orderedSettings()).slice(0, 4), ['radius', 'thickness', 'density', 'efficiency']);
    const radiusRow = sensitivity.locator('[data-setting="radius"]');
    assert.match(await radiusRow.locator('.sensitivity-endpoint').first().textContent(), /Year 438/);
    assert.match(await radiusRow.locator('.sensitivity-endpoint').last().textContent(), /Unreachable/);
    assert.equal(await radiusRow.locator('.sensitivity-bar').count(), 1);
    await page.locator('#efficiency').fill('0');
    assert.match(await page.locator('#sensitivity-axis').textContent(), /all tested endpoints are unreachable/);
    assert.equal(await sensitivity.locator('.sensitivity-bar').count(), 0);
    await page.goto(root);
    const panel = page.locator('#monte-carlo');
    await panel.getByText('Monte Carlo uncertainty', { exact: true }).click();
    const spread = panel.getByLabel('Uncertainty spread (%)');
    const seed = panel.getByLabel('Random seed');
    async function editNumber(control, value) {
      await control.fill(String(value));
      await control.press('Tab');
    }
    await editNumber(spread, 0);
    assert.match(await panel.locator('#mc-completion').textContent(), /256 of 256.*P10 403 · P50 403 · P90 403/);
    assert.match(await panel.locator('#mc-readout').textContent(), /P10 1,741% · P50 1,741% · P90 1,741%/);
    await editNumber(spread, 20);
    const monteCanvas = panel.locator('#mc-chart');
    const beforeSeed = await monteCanvas.evaluate(canvas => canvas.toDataURL());
    await editNumber(seed, 42);
    assert.match(await panel.locator('#mc-completion').textContent(), /P10 328 · P50 405 · P90 481/);
    assert.notEqual(await monteCanvas.evaluate(canvas => canvas.toDataURL()), beforeSeed);
    await page.locator('#thickness').fill('1740');
    assert.match(await panel.locator('#mc-completion').textContent(), /95 of 256.*P10 396 · P50 unreachable · P90 unreachable/);
    await panel.getByLabel('Inspect coverage year').fill('533');
    assert.match(await panel.locator('#mc-readout').textContent(), /Year 533 coverage · P10 59.27% · P50 89.55% · P90 138%/);
    const share = new URL(page.url());
    assert.equal(share.searchParams.get('mc'), '1');
    assert.equal(share.searchParams.get('mc-seed'), '42');
    await page.reload();
    assert.equal(await seed.inputValue(), '42');
    assert.match(await panel.locator('#mc-completion').textContent(), /95 of 256.*P10 396 · P50 unreachable · P90 unreachable/);
    await page.goto(root + '/?mc=1&mc-spread=0&mc-seed=42');
    await panel.getByText('Customize sampling bounds', { exact: true }).click();
    const bounds = panel.locator('#mc-bounds-form');
    const apply = bounds.getByRole('button', { name: 'Apply bounds' });
    for (const [key, values] of Object.entries({ doubling: [10, 10], efficiency: [60, 60], thickness: [1740, 1741] })) {
      await bounds.locator('#mc-' + key + '-low').fill(String(values[0]));
      await bounds.locator('#mc-' + key + '-high').fill(String(values[1]));
    }
    await apply.click();
    assert.match(await panel.locator('#mc-completion').textContent(), /120 of 256.*P10 444 · P50 unreachable/);
    const validAddress = page.url();
    await bounds.locator('#mc-thickness-low').fill('1742');
    await apply.click();
    assert.match(await bounds.getByRole('alert').textContent(), /minimum at or below maximum/);
    assert.equal(page.url(), validAddress);
    assert.match(await panel.locator('#mc-completion').textContent(), /120 of 256/);

    const restoredBounds = await browser.newPage({ viewport: size });
    try {
      await restoredBounds.goto(validAddress + '&mc-radius-low=9999&mc-radius-high=10000');
      assert.match(await restoredBounds.locator('#mc-completion').textContent(), /120 of 256/);
      assert.equal(new URL(restoredBounds.url()).searchParams.has('mc-radius-low'), false);
      await restoredBounds.getByText('Customize sampling bounds', { exact: true }).click();
      assert.equal(await restoredBounds.locator('#mc-thickness-low').inputValue(), '1740');
      assert.equal(await restoredBounds.locator('#mc-thickness-high').inputValue(), '1741');
      const downloadEvent = restoredBounds.waitForEvent('download');
      await restoredBounds.getByRole('button', { name: 'Download Monte Carlo data (CSV)' }).click();
      const download = await downloadEvent;
      assert.equal(download.suggestedFilename(), 'mercury-swarm-monte-carlo.csv');
      const [headers, ...csvRows] = (await readFile(await download.path(), 'utf8')).trimEnd().split(/\r?\n/);
      const columns = headers.split(',');
      assert.deepEqual(columns, [
        'year', 'coverage_p10_percent', 'coverage_p50_percent', 'coverage_p90_percent',
        'completion_p10_year', 'completion_p50_year', 'completion_p90_year', 'seed',
        'uncertainty_spread_percent', 'sample_count', 'reachable_count',
        'doubling_years_min', 'doubling_years_max', 'delivery_percent_min', 'delivery_percent_max',
        'thickness_um_min', 'thickness_um_max', 'initial_harvest_million_kg_per_year_min',
        'initial_harvest_million_kg_per_year_max', 'usable_mercury_percent_min', 'usable_mercury_percent_max',
        'density_kg_per_m3_min', 'density_kg_per_m3_max', 'orbital_radius_thousand_km_min',
        'orbital_radius_thousand_km_max'
      ]);
      const expected = await restoredBounds.evaluate(async () => {
        const { runMonteCarlo } = await import('./monte-carlo.js');
        return runMonteCarlo({}, { seed: 42, uncertaintyPercent: 0,
          bounds: { doubling: [10, 10], efficiency: [60, 60], thickness: [1740, 1741] } });
      });
      assert.equal(csvRows.length, expected.years.length);
      const diagnostics = restoredBounds.locator('#mc-diagnostics');
      await diagnostics.getByText('Completion histogram and driver ranking', { exact: true }).click();
      const bins = diagnostics.locator('#mc-histogram li');
      assert.equal(await bins.count(), 2);
      assert.equal(await bins.first().locator('.mc-diagnostic-value').textContent(), '120');
      assert.equal(await bins.last().locator('.mc-diagnostic-value').textContent(), '136');
      const drivers = diagnostics.locator('#mc-drivers li');
      assert.equal(await drivers.count(), 7);
      assert.match(await drivers.first().textContent(), /Collector thickness.*\+1.000/);
      assert.equal(await drivers.filter({ hasText: 'Unavailable' }).count(), 6);

      for (const [button, filename, expectedRows] of [
        ['Download completion histogram (CSV)', 'mercury-swarm-completion-histogram.csv', [
          ...expected.histogram.bins.map(bin => ['reached', bin.startYear, bin.endYear, bin.count]),
          ['unreachable', '', '', expected.histogram.unreachableCount]
        ]],
        ['Download driver ranking (CSV)', 'mercury-swarm-completion-drivers.csv',
          expected.drivers.map((driver, index) => [driver.key, index + 1, driver.rho ?? 'unavailable'])]
      ]) {
        const event = restoredBounds.waitForEvent('download');
        await diagnostics.getByRole('button', { name: button }).click();
        const file = await event;
        assert.equal(file.suggestedFilename(), filename);
        const [, ...rows] = (await readFile(await file.path(), 'utf8')).trimEnd().split(/\r?\n/);
        const provenance = [42, 0, 256, 120, ...Object.values(expected.bounds).flat()];
        assert.deepEqual(rows, expectedRows.map(row => [...row, ...provenance].join(',')));
      }
      for (const [index, row] of expected.years.entries()) {
        const cells = csvRows[index].split(',');
        assert.deepEqual(cells.slice(0, 4).map(Number), [row.year, row.p10, row.p50, row.p90]);
        assert.deepEqual(cells.slice(4, 11), ['444', 'unreachable', 'unreachable', '42', '0', '256', '120']);
        assert.deepEqual(cells.slice(11).map(Number), Object.values(expected.bounds).flat());
      }
      await restoredBounds.locator('#mc-thickness-low').fill('');
      await restoredBounds.locator('#mc-thickness-high').fill('');
      await restoredBounds.getByRole('button', { name: 'Apply bounds' }).click();
      assert.equal(new URL(restoredBounds.url()).searchParams.has('mc-thickness-low'), false);
      assert.match(await restoredBounds.locator('#mc-completion').textContent(), /256 of 256.*P10 403/);
    } finally {
      await restoredBounds.close();
    }
    const heatmap = await context.newPage();
    heatmap.on('pageerror', error => errors.push(error.message));
    await checkHeatmap(heatmap, root);
    await checkBottlenecks(heatmap, root);
    await checkProcessFlows(heatmap, root);
    await checkShellGeometry(heatmap, root);
    await checkEquationAudit(heatmap, root);
    await checkSnapshots(heatmap, root);
    await checkGoalSeek(heatmap, root);
    await checkEnergyReturn(heatmap, root);
    await checkCollectorReplacement(heatmap, root);
    await checkOreRefining(heatmap, root);
    assert.deepEqual(errors, []);
    await context.close();
  } finally { await browser?.close(); await new Promise(resolve => server.close(resolve)); }
});
