import assert from 'node:assert/strict';
import { chromium, firefox } from 'playwright';

const address = process.argv[2];
function watchErrors(page, errors) {
  page.on('pageerror', error => errors.push(error.message));
  page.on('console', message => {
    if (message.type() === 'error') errors.push(message.text());
  });
}

async function checkDesktop(browser, errors) {
  const page = await browser.newPage();
  watchErrors(page, errors);
  for (const [query, expected] of [['', '403 years'], ['?doubling=20&efficiency=30&thickness=200', '826 years']]) {
    await page.goto(address + query);
    await page.waitForFunction(value => document.querySelector('#result')?.textContent === value, expected);
    await page.getByText('Year-by-year results', {exact:true}).click();
    await page.locator('tbody tr').first().waitFor({state:'visible'});
    assert.ok(await page.locator('tbody tr').count() > 1);
  }
  await page.locator('#efficiency').focus();
  await page.locator('#efficiency').press('Home');
  assert.equal(await page.locator('#result').textContent(), 'Unreachable');
  await page.reload();
  assert.equal(await page.locator('#efficiency').inputValue(), '0');
  assert.equal(await page.locator('#result').textContent(), 'Unreachable');
}

async function checkPhone(browser, errors) {
  const phone = await browser.newPage({
    viewport: { width: 320, height: 640 }, deviceScaleFactor: 2, isMobile: true, hasTouch: true
  });
  watchErrors(phone, errors);
  await phone.goto(address);
  async function fitsViewport(width) {
    const actual = await phone.evaluate(() => ({
      layout: document.documentElement.clientWidth, content: document.documentElement.scrollWidth
    }));
    assert.equal(actual.layout, width);
    assert.ok(actual.content <= width, 'Document overflow: ' + JSON.stringify(actual));
  }
  await fitsViewport(320);
  for (const [key, value] of [['doubling', '20'], ['efficiency', '30'], ['thickness', '200']]) {
    const slider = phone.locator('#' + key);
    await slider.tap();
    assert.ok(Number(await slider.inputValue()) > 0);
    const entry = slider.locator('..').locator('input[type=number]');
    await entry.fill(value);
    assert.equal(await slider.inputValue(), value);
  }
  assert.equal(await phone.locator('#result').textContent(), '826 years');
  await phone.getByLabel('Inspect year').fill('400');
  const readout = await phone.locator('#year-values').textContent();
  await phone.getByText('Year-by-year results', {exact:true}).tap();
  await phone.locator('tbody tr').first().waitFor({state:'visible'});
  await fitsViewport(320);
  const portraitWidth = await phone.locator('canvas').evaluate(c => c.width);
  await phone.setViewportSize({ width: 640, height: 320 });
  await phone.waitForFunction(oldWidth => {
    const canvas = document.querySelector('canvas');
    const rect = canvas.getBoundingClientRect();
    return canvas.width !== oldWidth && canvas.width === Math.round(rect.width * devicePixelRatio) &&
      canvas.height === Math.round(rect.height * devicePixelRatio);
  }, portraitWidth);
  await fitsViewport(640);
  assert.equal(await phone.locator('#result').textContent(), '826 years');
  assert.equal(await phone.getByLabel('Inspect year').inputValue(), '400');
  assert.equal(await phone.locator('#year-values').textContent(), readout);
}

for (const engine of [chromium, firefox]) {
  const browser = await engine.launch();
  try {
    const errors = [];
    await checkDesktop(browser, errors);
    if (engine === chromium) await checkPhone(browser, errors);
    assert.deepEqual(errors, []);
    console.log(engine.name(), 'release checks passed');
  } finally {
    await browser.close();
  }
}
