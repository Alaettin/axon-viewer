import { expect, test, type Page } from '@playwright/test';
import { mockRc } from './rcMock';

const BASE_URL = 'https://rc.test.dti.neoception.dev/';
const ITEM = 'VNDP77EV202504291';

test.describe.configure({ mode: 'serial' });

// E2E_MOCK=1: rc aus dem Fixture statt der echten Instanz (siehe rcMock.ts)
if (process.env.E2E_MOCK === '1') test.beforeEach(({ context }) => mockRc(context));

/** Speichert das Backoffice (400 ms verzögert), wartet auf die PUT-Antwort mit diesem Inhalt. */
const savedWith = (page: Page, text: string) =>
  page.waitForResponse((r) => r.url().endsWith('/api/admin/config') && r.request().method() === 'PUT' && r.ok() && r.request().postData()!.includes(text));

async function login(page: Page) {
  await page.goto('/backoffice/login');
  await page.fill('#login-user', 'admin');
  await page.fill('#login-password', 'password');
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/backoffice\/aas-server/);
}

async function publish(page: Page) {
  await expect(page.getByText('Entwurf', { exact: true })).toBeVisible();
  await page.getByRole('button', { name: 'Veröffentlichen' }).click();
  await expect(page.getByText('Veröffentlicht', { exact: true })).toBeVisible();
}

test('ohne Konfiguration zeigt der Viewer einen Hinweis statt eines Fehlers', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.getByText('Noch kein AAS-Server eingerichtet')).toBeVisible();
});

test('Backoffice verlangt eine Anmeldung und weist ein falsches Passwort ab', async ({ page }) => {
  await page.goto('/backoffice/branding');
  await expect(page).toHaveURL(/backoffice\/login/);
  await page.fill('#login-user', 'admin');
  await page.fill('#login-password', 'falsch');
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.getByText('Benutzername oder Passwort falsch.')).toBeVisible();
});

test('AAS-Server einrichten, Verbindung prüfen, veröffentlichen', async ({ page }) => {
  await login(page);
  await page.fill('#srv-base', BASE_URL);
  await page.fill('#srv-domain', 'https://viewer-rc.test.dti.neoception.dev/at');
  await page.fill('#srv-item', ITEM);
  await expect(page.locator('[data-test=id-rules]')).toContainText(`https://viewer-rc.test.dti.neoception.dev/at/aas?itemId=${ITEM}`);
  await page.getByRole('button', { name: 'Verbindung prüfen' }).click();
  await expect(page.locator('.step').nth(1)).toContainText('200', { timeout: 120_000 });
  await publish(page);
});

test('Business-Ansicht zeigt Hersteller, Seriennummer und Dokumente', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  await expect(page.locator('.hero__line')).toContainText('VoltaNova GmbH');
  await expect(page.locator('#dokumente .docs__card')).toHaveCount(2);
  // Kacheln untereinander, nicht nebeneinander
  const boxes = await page.locator('.stack > .tile').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().left));
  expect(new Set(boxes.map(Math.round)).size).toBe(1);
  // genau eine Kachel je Spezialvorlage: Typenschild und Dokumentation vorne
  await expect(page.locator('.stack > .tile').nth(0)).toHaveClass(/\bnp\b/);
  await expect(page.locator('.stack > .tile').nth(1)).toHaveClass(/\bdocs\b/);
  await expect(page.locator('.np')).toHaveCount(1);
  await expect(page.locator('.docs')).toHaveCount(1);
  await expect(page.locator('.kpi')).toContainText(['Dokumente']);
});

test('Adressen des alten Viewers (/at/ und /aas?itemId=) führen auf das Produkt', async ({ page }) => {
  for (const path of [`/at/${ITEM}`, `/at/aas?itemId=${ITEM}`, `/aas?itemId=${ITEM}`]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/${ITEM}$`));
    await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  }
});

test('QR-Code allein unten links im Produktbild, Klick kopiert die Asset-ID', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`/${ITEM}`);
  const qr = page.locator('.hero__picture .hero__qr');
  await expect(qr).toBeVisible();
  await expect(qr).toHaveAttribute('aria-label', 'Asset-ID kopieren');
  await expect(qr).toHaveAttribute('data-corner', 'filled');
  // kein Text neben dem QR-Code, kein Teilen
  await expect(page.getByText('Produkt-Link')).toHaveCount(0);
  await expect(page.getByRole('button', { name: 'Teilen' })).toHaveCount(0);
  const p = (await page.locator('.hero__picture').boundingBox())!;
  const q = (await qr.boundingBox())!;
  expect(q.x).toBeLessThan(p.x + p.width / 2);
  expect(q.y + q.height).toBeLessThanOrEqual(p.y + p.height + 0.5);
  expect(q.y).toBeGreaterThan(p.y + p.height / 2);
  await qr.click();
  await expect(page.getByText('Link kopiert')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291');
  // rc liefert für dieses Asset 204 auf den Thumbnail-Aufruf, also Platzhalter
  await expect(page.locator('.hero__picture [data-test="product-placeholder"]')).toHaveAttribute('aria-label', 'Kein Produktbild verfügbar', { timeout: 60_000 });
  // Download nur als Symbol
  const dl = page.locator('[data-test=download]');
  await expect(dl).toHaveAttribute('aria-label', 'Unterlagen herunterladen');
  await expect(dl).toHaveText('');
});

test('mobil: QR im Bild, Banner darunter, Download neben der Seriennummer, keine Fußleiste', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/${ITEM}`);
  const picture = page.locator('.hero__picture');
  const qr = picture.locator('.hero__qr');
  await expect(qr).toBeVisible();
  const p = (await picture.boundingBox())!;
  const q = (await qr.boundingBox())!;
  const kv = (await page.locator('[data-test=banner]').boundingBox())!;
  expect(p.height).toBeCloseTo(p.width, 0);
  expect(q.y + q.height).toBeLessThanOrEqual(p.y + p.height + 0.5);
  expect(kv.y).toBeGreaterThanOrEqual(p.y + p.height);
  const serial = (await page.locator('.hero__serial').boundingBox())!;
  const dl = (await page.locator('[data-test=download]').boundingBox())!;
  expect(Math.abs(dl.y + dl.height - (serial.y + serial.height))).toBeLessThan(12);
  await expect(page.locator('.mbar')).toHaveCount(0);
});

test('Sprache: Umschalter auf EN wechselt die Oberfläche und bleibt nach dem Neuladen', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.main__title')).toHaveText('Alles Wichtige zu Ihrem Produkt');
  await expect(page.getByText('Weitere folgt')).toHaveCount(0);
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();
  await expect(page.locator('.main__title')).toHaveText('Everything important about your product');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload();
  await expect(page.locator('.main__title')).toHaveText('Everything important about your product');
  await page.getByRole('button', { name: 'DE', exact: true }).first().click();
});

test('ohne Spezialkachel erscheinen alle Daten, kein Sprung in die Experten-Ansicht', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  const units = page.locator('[data-test=submodel-tile]', { hasText: 'US11381 Units' });
  await expect(units.locator('.tree__row')).toHaveCount(5);
  await expect(units).toContainText('Spannung');
  await expect(page.locator('main a[href*="/experte"]')).toHaveCount(0);
  const np = page.locator('.np');
  await np.locator('[data-test=all-data]').click();
  await expect(np.locator('[data-test=submodel-tree]').first()).toContainText(ITEM);
});

test('Experten-Ansicht zeigt Baum, Details und die echte Antwort der Instanz', async ({ page }) => {
  await page.goto(`/${ITEM}/experte`);
  await expect(page.locator('.tree .row').first()).toBeVisible();
  await page.locator('.tree .row', { hasText: 'Nameplate' }).click();
  await page.locator('.tree .row', { hasText: 'SerialNumber' }).click();
  await expect(page.locator('.ed__title')).toHaveText('SerialNumber');
  await expect(page.locator('.raw__meta')).toContainText('200 OK', { timeout: 120_000 });
  await page.getByRole('tab', { name: '$value' }).click();
  await expect(page.locator('.raw__meta')).toContainText('lokal abgeleitet');
});

test('Experten-Ansicht abschalten entfernt Umschalter und Route', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  await page.getByRole('switch', { name: /AAS-Experten-Ansicht/ }).click();
  await expect(page.getByRole('switch', { name: /Business-Ansicht/ })).toBeDisabled();
  // Standardansicht kann keine abgeschaltete Ansicht sein
  await expect(page.locator('[data-test=default-view]').getByRole('radio', { name: 'AAS-Experte' })).toBeDisabled();
  await publish(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  await expect(page.getByRole('link', { name: 'AAS-Experte' })).toHaveCount(0);
  await page.goto(`/${ITEM}/experte`);
  await expect(page).toHaveURL(new RegExp(`/${ITEM}$`));
});

test('Branding-Farbe ändern und veröffentlichen wirkt im Viewer', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/branding');
  await page.locator('#c-primary').evaluate((el: HTMLInputElement) => {
    el.value = '#8a2be2';
    el.dispatchEvent(new Event('input', { bubbles: true }));
  });
  await expect(page.locator('.chip.is-on')).toContainText('Eigene Gestaltung');
  await publish(page);
  await page.goto(`/${ITEM}`);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--av-primary'))).toBe('#8A2BE2');
});

test('unbekannte Item-ID ergibt eine verständliche Meldung', async ({ page }) => {
  await page.goto('/GIBTESNICHT123');
  await expect(page.getByText('Zu dieser Kennung gibt es kein Produkt')).toBeVisible();
});

test('Kopfwerte und Kennzahl im Backoffice setzen: Entwurfsvorschau, dann veröffentlicht', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/inhalte');
  const title = page.locator('[data-test=slot-title]');
  await title.getByRole('button', { name: 'Fester Text' }).click();
  await page.fill('#slot-title-en', 'Demo pump');
  await page.fill('#slot-title-de', 'Demopumpe');
  await page.locator('#kpi-src-0').selectOption('aas');
  await page.fill('#kpi-0-prop', 'SerialNumber');
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/admin/config') && r.request().method() === 'PUT' && r.ok() && r.request().postData()!.includes('Serie'));
  await page.fill('#kpi-label-0-de', 'Serie');
  await saved;
  // Entwurfsvorschau zeigt den Entwurf, ohne Vorschau gilt die veröffentlichte Fassung
  await page.goto(`/${ITEM}?entwurf=1`);
  await expect(page.locator('.hero__title')).toHaveText('Demopumpe');
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toHaveText('Base');
  await page.goto('/backoffice/inhalte');
  await publish(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toHaveText('Demopumpe');
  await expect(page.locator('.kpi').first()).toContainText(ITEM);
  await expect(page.locator('.kpi').first()).toContainText('Serie');
});

test('Fußzeile einschalten und Banner ausschalten wirkt im Viewer', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/fusszeile');
  await page.getByRole('switch', { name: /Fußzeile anzeigen/ }).click();
  const saved = page.waitForResponse((r) => r.url().endsWith('/api/admin/config') && r.request().method() === 'PUT' && r.ok() && r.request().postData()!.includes('Muster Antriebe GmbH'));
  await page.locator('[data-test=footer-company]').fill('Muster Antriebe GmbH');
  await saved;
  await page.goto('/backoffice/branding');
  await page.getByRole('switch', { name: /Banner unter dem Kopfbereich/ }).click();
  await publish(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('[data-test=footer]')).toContainText('Muster Antriebe GmbH');
  await expect(page.locator('[data-test=footer]')).toContainText('Powered by AXON');
  await expect(page.locator('.hero__title')).toBeVisible();
  await expect(page.locator('[data-test=banner]')).toHaveCount(0);
});

test('eigene Vorlage speichern, anwenden und löschen; mitgelieferte sind gesperrt', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/branding');
  await expect(page.locator('[data-test=builtin-presets] .chip__lock').first()).toBeVisible();
  await expect(page.locator('[data-test=builtin-presets] .chip__del')).toHaveCount(0);
  await page.locator('[data-test=save-preset]').click();
  await page.fill('#preset-name', 'Testvorlage');
  await page.getByRole('button', { name: 'Speichern' }).click();
  const own = page.locator('[data-test=own-presets]');
  await expect(own.getByRole('button', { name: 'Testvorlage', exact: true })).toHaveAttribute('aria-pressed', 'true');
  // andere Vorlage anwenden, dann die eigene zurückholen
  await page.locator('[data-test=builtin-presets]').getByRole('button', { name: /AXON Standard/ }).click();
  await expect(own.getByRole('button', { name: 'Testvorlage', exact: true })).toHaveAttribute('aria-pressed', 'false');
  await own.getByRole('button', { name: 'Testvorlage', exact: true }).click();
  await expect(page.locator('#c-primary')).toHaveValue('#8a2be2');
  // kein Browserfenster: eigene Rückfrage in der App
  let nativeDialog = false;
  page.on('dialog', (d) => {
    nativeDialog = true;
    void d.dismiss();
  });
  await own.getByRole('button', { name: 'Vorlage „Testvorlage“ löschen' }).click();
  const confirm = page.locator('[data-test=confirm]');
  await expect(confirm).toContainText('Vorlage „Testvorlage“ löschen?');
  await confirm.getByRole('button', { name: 'Abbrechen' }).click();
  await expect(confirm).toHaveCount(0);
  await expect(own.getByRole('button', { name: 'Testvorlage', exact: true })).toHaveCount(1);
  await own.getByRole('button', { name: 'Vorlage „Testvorlage“ löschen' }).click();
  await confirm.getByRole('button', { name: 'Löschen' }).click();
  await expect(own.getByRole('button', { name: 'Testvorlage', exact: true })).toHaveCount(0);
  expect(nativeDialog).toBe(false);
  await page.reload();
  await expect(page.locator('[data-test=own-presets]').getByRole('button', { name: 'Testvorlage', exact: true })).toHaveCount(0);
});

test('Backoffice hat einen Sprachumschalter', async ({ page }) => {
  await login(page);
  const nav = page.locator('.bo__nav');
  await expect(nav).toContainText('Ansichten');
  await page.locator('.bo__header').getByRole('button', { name: 'EN', exact: true }).click();
  await expect(nav).toContainText('Views');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.locator('.bo__header').getByRole('button', { name: 'DE', exact: true }).click();
  await expect(nav).toContainText('Ansichten');
});

test('Standardansicht Experte: /<ItemID> zeigt die Experten-Ansicht, Business bleibt erreichbar', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  const expert = page.getByRole('switch', { name: /AAS-Experten-Ansicht/ });
  if ((await expert.getAttribute('aria-checked')) !== 'true') await expert.click();
  const saved = savedWith(page, '"default":"expert"');
  await page.locator('[data-test=default-view]').getByRole('radio', { name: 'AAS-Experte' }).click();
  await saved;
  await publish(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.tree .row').first()).toBeVisible();
  // Pfad bleibt /<ItemID> (die Experten-Ansicht ergänzt nur ?sm=)
  expect(new URL(page.url()).pathname).toBe(`/${ITEM}`);
  await page.getByRole('link', { name: 'Business' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/${ITEM}/business$`));
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  // zurück auf Business als Standard
  await page.goto('/backoffice/ansichten');
  const back = savedWith(page, '"default":"business"');
  await page.locator('[data-test=default-view]').getByRole('radio', { name: 'Business' }).click();
  await back;
  await publish(page);
});

test('Laden beim Aufklappen: erst nur Kopfquellen, der Rest beim Öffnen der Kachel', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  const saved = savedWith(page, '"loading":"onDemand"');
  await page.locator('[data-test=loading-mode]').getByText('Beim Aufklappen', { exact: true }).click();
  await saved;
  await publish(page);
  await page.goto(`/${ITEM}?aufrufe=1`);
  const log = page.locator('[data-test=call-log]');
  await expect(log).toBeVisible();
  await expect(page.locator('.np .np__grid')).toBeVisible();
  const head = log.locator('[data-test=call-log-row]', { hasText: 'Kopfquelle' });
  await expect(head).toHaveCount(2);
  await expect(head.first()).toContainText('/submodels/{https://viewer-rc.test.dti.neoception.dev/at/sm/');
  await expect(log.locator('[data-test=call-log-row]', { hasText: 'Kachel aufgeklappt' })).toHaveCount(0);
  const units = page.locator('[data-test=submodel-tile][data-submodel=US11381_Units]');
  const toggle = units.locator('[data-test=tile-toggle]');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  await expect(units).toContainText('Zum Laden aufklappen');
  await toggle.click();
  await expect(units.locator('.tree__row')).toHaveCount(5);
  await expect(log.locator('[data-test=call-log-row]', { hasText: 'Kachel aufgeklappt' })).toHaveCount(1);
  // zurück auf sofort laden
  await page.goto('/backoffice/ansichten');
  const back = savedWith(page, '"loading":"eager"');
  await page.locator('[data-test=loading-mode]').getByText('Sofort', { exact: true }).click();
  await back;
  await publish(page);
});

test('Inhalte: Vorschau des Kopfbereichs folgt dem Entwurf', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/inhalte');
  const preview = page.locator('[data-testid=header-preview]');
  await page.locator('[data-test=load-test-asset]').click();
  await expect(page.locator('[data-test=header-preview-card]')).toContainText(`Test-Asset ${ITEM}`);
  await expect(preview.locator('.hero__serial-value')).toHaveText(ITEM);
  await expect(preview.locator('.hero__line')).toContainText('VoltaNova GmbH');
  await page.fill('#slot-title-de', 'Vorschaupumpe');
  await expect(preview.locator('.hero__title')).toHaveText('Vorschaupumpe');
  await page.getByRole('button', { name: 'Mobil' }).first().click();
  await expect(preview.locator('.mkpi').first()).toBeVisible();
});
