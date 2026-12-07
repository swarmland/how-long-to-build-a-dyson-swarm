import { readFile } from 'node:fs/promises';
import assert from 'node:assert/strict';
import { auditAtYear, defaults } from '../site/model.js';

export async function checkEquationAudit(page, address) {
  await page.goto(address);
  await page.reload();
  const flows = page.locator('#process-flows');
  await flows.getByText('Yearly mass and energy flows', { exact: true }).click();
  const audit = flows.locator('#equation-audit');
  await audit.getByText('Model equation audit', { exact: true }).click();
  const reportYear = audit.locator('#equation-year');
  const scrubber = flows.getByRole('slider', { name: 'Flow year' });
  const exact = flows.getByRole('spinbutton', { name: 'Exact flow year' });
  const cap = audit.locator('#equation-cap');
  const result = key => audit.locator('[data-equation-result="' + key + '"]');
  const numeric = async key => parseFloat(await result(key).textContent());
  const close = (actual, expected) => assert.ok(Math.abs(actual - expected) <= Math.abs(expected) * 1e-12);
  const checkYear = async (settings, year) => {
    const { model, sample, potential, coverageFraction } = auditAtYear({ ...defaults, ...settings }, year);
    assert.equal(await reportYear.textContent(), String(year));
    for (const [key, expected] of Object.entries({
      growth: model.growth, potential, limit: model.massLimit, harvested: sample.harvested,
      delivered: sample.launched, film: model.filmMassPerArea, area: sample.area,
      target: model.areaTarget, irradiance: model.incidentIrradiance, coverage: coverageFraction * 100
    })) close(await numeric(key), expected);
    assert.match(await result('area').textContent(), / m²$/);
    assert.match(await result('film').textContent(), / kg\/m²$/);
  };

  const checkReport = async (year, inputs) => {
    const event = page.waitForEvent('download');
    await audit.getByRole('button', { name: 'Download Markdown audit report' }).click();
    const download = await event;
    assert.equal(download.suggestedFilename(), 'mercury-swarm-audit-year-' + year + '.md');
    const report = await readFile(await download.path(), 'utf8');
    assert.ok(report.includes('Scenario A, elapsed year ' + year + '.'));
    for (const value of await audit.locator('dl dd').allTextContents()) assert.ok(report.includes(value));
    for (const input of inputs) assert.ok(report.includes(input));
    assert.ok(report.includes(await cap.textContent()));
    assert.match(report, /NASA Mercury Fact Sheet/);
    assert.match(report, /IAU 2015 Resolution B3/);
    assert.match(report, /JPL Hohmann transfer equations/);
    assert.match(report, /NASA spacecraft thermal balance/);
    assert.match(report, /PVWatts temperature correction/);
    assert.match(report, /CODATA Stefan–Boltzmann constant/);
    assert.match(report, /Burns, Lamy and Soter on radiative forces/);
    assert.match(report, /NASA solar-sail momentum model/);
    assert.match(report, /Royal Society of Chemistry aluminium reference/);
  };

  await audit.getByText('444', { exact: true }).waitFor({ state: 'visible' });
  await checkYear({}, 444);
  assert.match(await cap.textContent(), /at the usable Mercury limit/);
  assert.match(await result('potential').locator('..').textContent(), /expm1\(.*444 yr/);
  assert.match(await result('harvested').locator('..').textContent(), /min\(/);
  await checkReport(444, ['| Factory doubling time | 10 | years |', '| Launch efficiency | 60 | % |',
    '| Collector thickness | 100 | μm |', '| Initial harvest rate | 1000 | million kg/year |',
    '| Usable Mercury | 100 | % |', '| Collector density | 2700 | kg/m³ |',
    '| Collector orbital radius | 57909 | thousand km |']);

  await page.getByText('Physical assumptions', { exact: true }).click();
  const area = page.locator('#orbital-shell-area');
  const flux = page.locator('#orbital-incident-irradiance');
  const area0 = Number((await area.textContent()).split(' ')[0]);
  const flux0 = Number((await flux.textContent()).split(' ')[0]);
  close(area0, 4.214072420061414e22);
  close(flux0, 9083.849584018806);
  assert.match(await area.textContent(), / m²$/);
  assert.match(await flux.textContent(), / W\/m²$/);
  assert.match(await page.getByRole('link', { name: 'NASA Mercury semimajor axis' }).getAttribute('href'), /mercuryfact/);
  assert.match(await page.getByRole('link', { name: 'IAU nominal solar constants' }).getAttribute('href'), /iau\.org/);
  const deltaV = page.locator('#orbital-transfer-delta-v');
  const transferEnergy = page.locator('#orbital-transfer-energy');
  assert.equal(await deltaV.textContent(), '0 m/s');
  assert.equal(await transferEnergy.textContent(), '0 J/kg');
  assert.equal(await numeric('deliveredTransferEnergy'), 0);
  assert.match(await page.getByRole('link', { name: 'JPL Hohmann transfer equations' }).getAttribute('href'), /jpl\.nasa\.gov/);
  const beta = page.locator('#orbital-radiation-beta');
  const release = page.locator('#orbital-release-status');
  assert.equal(await page.locator('#result').textContent(), '403 years');
  assert.equal(await beta.textContent(), '0.0028357');
  assert.match(await release.textContent(), /Bound in this release model/);
  assert.equal(await result('releaseStatus').textContent(), 'bound');
  close(await numeric('radiationBeta'), 0.002835737092554717);
  close(await numeric('releaseEnergy'), -1139371814.592698);
  assert.match(await result('radiationPressure').textContent(), / N\/m²$/);
  assert.match(await result('solarGravity').textContent(), / m\/s²$/);
  assert.match(await audit.getByRole('link', { name: 'Burns, Lamy and Soter on radiative forces' }).getAttribute('href'), /nasa\.gov/);
  const temperature = page.locator('#orbital-pv-temperature');
  const multiplier = page.locator('#orbital-pv-multiplier');
  const coefficient = page.getByRole('slider', { name: 'PV temperature coefficient' });
  assert.equal(await coefficient.getAttribute('aria-valuetext'), '-0.40%/K');
  assert.equal(await temperature.textContent(), '506.8 K');
  assert.equal(await multiplier.textContent(), '16.54%');
  close(await numeric('photovoltaicTemperature'), 506.7885906988044);
  close(await numeric('photovoltaicPower'), 16.544563720478234);
  assert.match(await audit.getByRole('link', { name: 'NASA spacecraft thermal balance' }).getAttribute('href'), /nasa\.gov/);
  assert.match(await audit.getByRole('link', { name: 'PVWatts temperature correction' }).getAttribute('href'), /nrel\.gov/);
  await page.locator('#radius').fill('115818');
  close(Number((await area.textContent()).split(' ')[0]), area0 * 4);
  close(Number((await flux.textContent()).split(' ')[0]), flux0 / 4);
  await checkYear({ radius: 115818 }, 444);
  assert.match(await result('irradiance').locator('..').textContent(), /3\.828e\+26 W ÷ .* m²/);
  close(parseFloat(await deltaV.textContent()), 13617.565933067093);
  close(parseFloat(await transferEnergy.textContent()), 572935295.0318604);
  close(await numeric('specificTransferEnergy'), 572935295.0318604);
  const { sample: payload } = auditAtYear({ ...defaults, radius: 115818 }, 444);
  close(await numeric('deliveredTransferEnergy'), payload.launched * 572935295.0318604);
  assert.equal(await temperature.textContent(), '358.4 K');
  assert.equal(await multiplier.textContent(), '75.92%');
  close(await numeric('photovoltaicTemperature'), 358.35364911109826);
  close(await numeric('photovoltaicPower'), 75.91854035556068);
  const completion = await page.locator('#result').textContent();
  await coefficient.press('End');
  assert.equal(await coefficient.getAttribute('aria-valuetext'), '0.00%/K');
  assert.equal(await multiplier.textContent(), '100.00%');
  assert.equal(await result('photovoltaicPower').textContent(), '100%');
  assert.equal(await page.locator('#result').textContent(), completion);
  await checkReport(444, ['| Collector orbital radius | 115818 | thousand km |',
    '| PV power temperature coefficient | 0 | %/K |']);
  const url = new URL(page.url());
  const parameters = url.protocol === 'file:' ? new URLSearchParams(url.hash.slice(1)) : url.searchParams;
  assert.equal(parameters.get('pv-coefficient'), '0');
  await coefficient.fill('-0.4');
  await page.locator('#radius').fill('30000');
  close(parseFloat(await deltaV.textContent()), 18153.83417739105);
  close(parseFloat(await transferEnergy.textContent()), -1066003409.9362794);
  close(await numeric('specificTransferEnergy'), -1066003409.9362794);
  assert.equal(await multiplier.textContent(), '0.00%');
  await page.locator('#radius').fill('57909');
  await page.locator('#density').fill('500');
  await page.locator('#thickness').fill('4');
  close(await numeric('radiationBeta'), 0.3828245074948867);
  assert.equal(await result('releaseStatus').textContent(), 'bound');
  await page.locator('#thickness').fill('3');
  close(await numeric('radiationBeta'), 0.510432676659849);
  assert.equal(await result('releaseStatus').textContent(), 'unbound');
  assert.match(await release.textContent(), /Blow-out warning/);
  close(await numeric('releaseEnergy'), 23908994.72033045);
  const pressure = await numeric('radiationPressure');
  const gravity = await numeric('solarGravity');
  await page.locator('#radius').fill('115818');
  close(await numeric('radiationBeta'), 0.510432676659849);
  close(await numeric('radiationPressure'), pressure / 4);
  close(await numeric('solarGravity'), gravity / 4);
  assert.match(await release.textContent(), /Blow-out warning/);
  await checkReport(444, ['| Collector density | 500 | kg/m³ |', '| Collector thickness | 3 | μm |']);
  await page.locator('#radius').fill('57909');
  await page.locator('#density').fill('2700');
  await page.locator('#thickness').fill('100');

  await scrubber.press('Home');
  await checkYear({}, 0);
  assert.match(await cap.textContent(), /below the usable Mercury limit/);
  await exact.fill('350');
  await page.locator('#usableMass').fill('50');
  await page.locator('#radius').fill('50000');
  await page.locator('#thickness').fill('200');
  await checkYear({ usableMass: 50, radius: 50000, thickness: 200 }, 350);
  assert.match(await result('limit').locator('..').textContent(), /× 50%/);
  assert.match(await result('target').locator('..').textContent(), /50000000000 m/);
  assert.match(await result('film').locator('..').textContent(), /200 μm/);
  await checkReport(350, ['| Collector thickness | 200 | μm |', '| Usable Mercury | 50 | % |',
    '| Collector orbital radius | 50000 | thousand km |']);
  await page.locator('#efficiency').fill('0');
  const zeroDelivery = { usableMass: 50, radius: 50000, thickness: 200, efficiency: 0 };
  await checkYear(zeroDelivery, 350);
  assert.equal(await result('coverage').textContent(), '0%');
  await scrubber.press('End');
  const { model } = auditAtYear({ ...defaults, ...zeroDelivery }, 0);
  await checkYear(zeroDelivery, model.depletionYear);
  assert.match(await cap.textContent(), /at the usable Mercury limit/);
}
