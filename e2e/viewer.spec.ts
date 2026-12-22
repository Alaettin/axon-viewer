import AxeBuilder from '@axe-core/playwright';
import { expect, test, type Page } from '@playwright/test';
import { mockDppSubmodel, mockFullNameplate, mockRc, NAMEPLATE_DESIGNATION } from './rcMock';

const BASE_URL = 'https://rc.test.dti.neoception.dev/';
const ITEM = 'VNDP77EV202504291';

test.describe.configure({ mode: 'serial' });

// E2E_MOCK=1: rc aus dem Fixture statt der echten Instanz (siehe rcMock.ts)
if (process.env.E2E_MOCK === '1') test.beforeEach(({ context }) => mockRc(context));

async function login(page: Page) {
  await page.goto('/backoffice/login');
  await page.fill('#login-user', 'admin');
  await page.fill('#login-password', 'password');
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page).toHaveURL(/backoffice\/verbindung/);
}

/** Speicherleiste: „Speichern“ macht alle offenen Änderungen live, danach verschwindet die Leiste. */
async function save(page: Page) {
  const bar = page.locator('[data-test=save-bar]');
  await expect(bar).toBeVisible();
  const put = page.waitForResponse((r) => r.url().endsWith('/api/admin/config') && r.request().method() === 'PUT');
  await bar.locator('[data-test=save-now]').click();
  expect((await put).ok()).toBe(true);
  await expect(bar).toHaveCount(0);
}

/** Wechsel zwischen Backoffice-Seiten über das Menü (ohne Neuladen, offene Änderungen bleiben) */
const go = (page: Page, label: string) =>
  page.locator('.bo__nav .nav').filter({ has: page.locator('.nav__label').getByText(label, { exact: true }) }).click();

/** Veröffentlichte Konfiguration, wie der Viewer sie lädt */
const liveConfig = async (page: Page) => (await page.request.get('/api/config')).text();

/**
 * Verstöße gegen WCAG 2.1 A und AA (EN 301 549 für den Viewer, verlangt von EN 18216) als „Regel: Stelle“.
 * known: Regeln, die bewusst offen sind; jede steht mit Begründung am Aufruf.
 */
async function a11y(page: Page, known: string[] = []): Promise<string[]> {
  // Endzustand messen, nicht die Mitte einer Ein- oder Ausblendung
  await page.addStyleTag({ content: '*, *::before, *::after { transition: none !important; animation: none !important; }' });
  await page.waitForTimeout(300);
  const { violations } = await new AxeBuilder({ page }).withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa']).analyze();
  return violations.filter((v) => !known.includes(v.id)).flatMap((v) =>
    v.nodes.map((n) => {
      const d = n.any[0]?.data as { fgColor?: string; bgColor?: string; contrastRatio?: number } | undefined;
      return `${v.id}: ${n.target.join(' ')}${d?.contrastRatio ? ` (${d.fgColor} auf ${d.bgColor}, ${d.contrastRatio}:1)` : ''}`;
    }),
  );
}

test('ohne Konfiguration zeigt der Viewer einen Hinweis statt eines Fehlers', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.getByText('Der Viewer ist noch nicht eingerichtet')).toBeVisible();
  // dieselbe Adresse mit Accept JSON: die DPP-API antwortet, hier mit ihrer Fehlermeldung statt der Seite
  const json = await page.request.get(`/${ITEM}`, { headers: { accept: 'application/json' } });
  expect(json.status()).toBe(500);
  expect(json.headers()['content-type']).toContain('application/json');
  expect((await json.json()).messages[0].code).toBe('ServerInternalError');
  const html = await page.request.get(`/${ITEM}`, { headers: { accept: 'text/html,*/*;q=0.8' } });
  expect(html.headers()['content-type']).toContain('text/html');
  expect(html.headers().vary).toBe('Accept');
});

test('Backoffice verlangt eine Anmeldung und weist ein falsches Passwort ab', async ({ page }) => {
  await page.goto('/backoffice/branding');
  await expect(page).toHaveURL(/backoffice\/login/);
  await page.fill('#login-user', 'admin');
  await page.fill('#login-password', 'falsch');
  await page.getByRole('button', { name: 'Anmelden' }).click();
  await expect(page.getByText('Benutzername oder Passwort falsch.')).toBeVisible();
});

test('Verbindung einrichten, prüfen, speichern', async ({ page }) => {
  await login(page);
  await page.fill('#srv-base', BASE_URL);
  await page.fill('#srv-domain', 'https://viewer-rc.test.dti.neoception.dev/at');
  await page.fill('#srv-item', ITEM);
  await expect(page.locator('[data-test=id-rules]')).toContainText(`https://viewer-rc.test.dti.neoception.dev/at/aas?itemId=${ITEM}`);
  await page.getByRole('button', { name: 'Verbindung prüfen' }).click();
  await expect(page.locator('.step').nth(1)).toContainText('200', { timeout: 120_000 });
  await save(page);
});

test('Business-Ansicht zeigt Hersteller, Seriennummer und Dokumente', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  await expect(page.locator('[data-test=copy-asset]')).toHaveCount(0);
  await expect(page.locator('.hero__line')).toContainText('VoltaNova GmbH');
  await expect(page.locator('#dokumente [data-test=document]')).toHaveCount(2);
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

test('Kopf zeigt während des Ladens Platzhalter, nie den idShort der Schale', async ({ page }) => {
  // Typenschild zurückhalten, bis die Prüfung den Ladezustand gesehen hat
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('https://rc.test.dti.neoception.dev/submodels/**', async (route) => {
    if (Buffer.from(new URL(route.request().url()).pathname.split('/')[2]!, 'base64url').toString().includes('/sm/Nameplate')) await held;
    await route.fallback();
  });
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.ph.is-pending')).toBeVisible();
  await expect(page.locator('.hero__status')).toHaveText('Produktdaten werden geladen');
  await expect(page.locator('.hero .sk--title')).toBeVisible();
  await expect(page.locator('.hero__title')).toHaveCount(0);
  // Seriennummer ist die Item-ID und steht sofort
  await expect(page.locator('[data-test=hero-serial]')).toHaveText(ITEM);
  release();
  await expect(page.locator('.hero__title')).toHaveText('Base');
  await expect(page.locator('[data-test=hero-serial]')).toHaveText(ITEM);
  await expect(page.locator('.ph.is-pending')).toHaveCount(0);
});

test('Kopf: Titel aus einem anderen Teilmodell zeigt nie den Zwischenwert aus dem Typenschild, Beschriftung auf der Karte lesbar', async ({ page, context }) => {
  test.skip(process.env.E2E_MOCK !== '1', 'braucht ein Typenschild mit Produktbezeichnung aus dem Mock');
  await mockFullNameplate(context);
  // Kopf nur für diesen Test umstellen, ohne die Konfiguration des Servers zu ändern
  await page.route('**/api/config', async (route) => {
    const res = await route.fetch();
    const body = await res.json();
    body.config.header.variant = 'band';
    body.config.header.title = { mode: 'aas', submodel: 'US11381_Units', property: 'Spannung' };
    await route.fulfill({ response: res, json: body });
  });
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('https://rc.test.dti.neoception.dev/submodels/**', async (route) => {
    if (Buffer.from(new URL(route.request().url()).pathname.split('/')[2]!, 'base64url').toString().includes('US11381_Units')) await held;
    await route.fallback();
  });
  await page.goto(`/${ITEM}`);
  // das Typenschild ist da, der Titel wartet trotzdem auf seine Quelle
  await expect(page.locator('.hero__line')).toContainText('VoltaNova GmbH');
  await expect(page.locator('.hero .sk--title')).toBeVisible();
  await expect(page.locator('.hero__title')).toHaveCount(0);
  await expect(page.locator('.hero')).not.toContainText(NAMEPLATE_DESIGNATION);
  release();
  await expect(page.locator('.hero__title')).toContainText('230');
  await expect(page.locator('.hero .sk--title')).toHaveCount(0);
  // Bildkarte ist weiß: Beschriftung dunkel, nicht im hellen Ton der Farbfläche
  await expect(page.locator('.hero__caption .eyebrow')).toHaveCSS('color', 'rgb(94, 96, 108)');
});

test('Typenschild: Kennzeichnung zeigt ihren Namen, bis das Bild da ist', async ({ page, context }) => {
  test.skip(process.env.E2E_MOCK !== '1', 'die Kennzeichnungen auf rc haben keine Bilddatei');
  await mockFullNameplate(context);
  let release!: () => void;
  const held = new Promise<void>((r) => (release = r));
  await page.route('https://rc.test.dti.neoception.dev/**/attachment', async (route) => {
    await held;
    await route.fulfill({ status: 200, contentType: 'image/svg+xml', body: '<svg xmlns="http://www.w3.org/2000/svg" width="40" height="30"><rect width="40" height="30"/></svg>' });
  });
  await page.goto(`/${ITEM}`);
  const marks = page.locator('.nf__marks li');
  await expect(marks.filter({ has: page.locator('img') }).first()).toBeVisible();
  const withImage = marks.filter({ has: page.locator('img') }).first();
  await expect(withImage.locator('.nf__mark-name')).toBeVisible();
  await expect(withImage.locator('.nf__mark-name')).not.toBeEmpty();
  await expect(withImage.locator('img')).toBeHidden();
  release();
  await expect(withImage.locator('img')).toBeVisible();
  await expect(withImage.locator('.nf__mark-name')).toHaveCount(0);
});

test('kurze Seiten: Fußzeile oder Inhalt reicht bis unten; Zustandsseiten haben main', async ({ page }) => {
  await page.setViewportSize({ width: 1440, height: 1400 });
  for (const [path, ready] of [['/', '#start-q'], ['/GIBTESNICHT123', '[data-test=new-search]'], ['/GIBTESNICHT123/experte', '[data-test=new-search]'], [`/${ITEM}/experte`, '.ed']] as const) {
    await page.goto(path);
    await expect(page.locator(ready)).toBeVisible();
    await expect(page.locator('main')).toHaveCount(1);
    // unterhalb von main (und Schmuckgrafik, Fußzeile) bleibt kein leerer Streifen
    const gap = await page.locator('.page').evaluate((el) => innerHeight - el.lastElementChild!.getBoundingClientRect().bottom);
    expect(Math.round(gap), path).toBeLessThanOrEqual(0);
  }
});

test('Adressen des alten Viewers (/at/ und /aas?itemId=) führen auf das Produkt', async ({ page }) => {
  for (const path of [`/at/${ITEM}`, `/at/aas?itemId=${ITEM}`, `/aas?itemId=${ITEM}`]) {
    await page.goto(path);
    await expect(page).toHaveURL(new RegExp(`/${ITEM}$`));
    await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  }
});

test('Kopf Bühne: QR-Code mit ID-Link (Asset-ID) unter dem Bild, Klick kopiert ihn', async ({ page, context }) => {
  await context.grantPermissions(['clipboard-read', 'clipboard-write']);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.ph[data-variant=stage]')).toBeVisible();
  const qr = page.locator('.hero__caption .hero__qr');
  await expect(qr).toBeVisible();
  await expect(qr).toHaveAttribute('aria-label', 'Produktkennung kopieren');
  // QR nicht über dem Bild, sondern darunter
  const p = (await page.locator('.hero__picture').boundingBox())!;
  const q = (await qr.boundingBox())!;
  expect(q.y).toBeGreaterThanOrEqual(p.y + p.height - 0.5);
  await expect(page.locator('[data-test=id-link]')).toContainText('ID-Link nach IEC 61406');
  await expect(page.locator('[data-test=id-link]')).not.toContainText('Produkt-Link');
  await expect(page.locator('[data-test=id-link] a')).toHaveAttribute('href', 'https://viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291');
  await expect(page.locator('[data-test=id-link] a')).toHaveText('viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291');
  await qr.click();
  await expect(page.getByText('Link kopiert')).toBeVisible();
  expect(await page.evaluate(() => navigator.clipboard.readText())).toBe('https://viewer-rc.test.dti.neoception.dev/at/VNDP77EV202504291');
  // rc liefert für dieses Asset 204 auf den Thumbnail-Aufruf, also Platzhalter
  await expect(page.locator('.hero__picture [data-test="product-placeholder"]')).toHaveAttribute('aria-label', 'Kein Produktbild verfügbar', { timeout: 60_000 });
  await expect(page.locator('[data-test=download]')).toHaveText('Produkt herunterladen');
});

test('Kopfleiste ohne Suchfeld (Business und Experte), mobil ohne Scannen, Sprache rechts', async ({ page }) => {
  for (const path of [`/${ITEM}/business`, `/${ITEM}/experte`]) {
    await page.goto(path);
    await expect(page.locator('header .seg[aria-current=page]')).toHaveText(path.endsWith('experte') ? 'AAS' : 'Business');
    await expect(page.locator('header .lang')).toBeVisible();
    await expect(page.locator('header [role=search], header input')).toHaveCount(0);
    // Sprache steht am rechten Rand des Inhalts (1440 breit, 32 px Innenabstand)
    const lang = (await page.locator('header .lang').boundingBox())!;
    expect(lang.x + lang.width).toBeGreaterThan(1440 - 32 - 2);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/${ITEM}`);
  await expect(page.locator('header .lang')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Scannen' })).toHaveCount(0);
  await expect(page.locator('header input')).toHaveCount(0);
  // gesucht wird auf der Startseite
  await page.goto('/');
  await expect(page.locator('#start-q')).toBeVisible();
});

test('mobil: Ansichtswahl über den Knopf links vom Logo statt Tabs', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.seg')).toHaveCount(0);
  const btn = page.locator('[data-test=view-menu-btn]');
  const logo = (await page.locator('header img').first().boundingBox())!;
  expect((await btn.boundingBox())!.x).toBeLessThan(logo.x);
  await expect(btn).toHaveAttribute('aria-expanded', 'false');
  await btn.click();
  const menu = page.locator('[data-test=view-menu]');
  await expect(menu.getByRole('link')).toHaveText(['Business', 'AAS']);
  await expect(menu.locator('[aria-current=page]')).toHaveText('Business');
  await expect(menu.getByRole('link', { name: 'Business' })).toBeFocused();
  // Esc schließt und gibt den Fokus an den Knopf zurück
  await page.keyboard.press('Escape');
  await expect(menu).toHaveCount(0);
  await expect(btn).toBeFocused();
  // Klick daneben schließt
  await btn.click();
  await expect(menu).toBeVisible();
  await page.locator('.hero__title').click();
  await expect(menu).toHaveCount(0);
  // Wahl wechselt die Ansicht und schließt das Menü
  await btn.click();
  await menu.getByRole('link', { name: 'AAS', exact: true }).click();
  await expect(page).toHaveURL(new RegExp(`/${ITEM}/experte$`));
  await expect(menu).toHaveCount(0);
  await btn.click();
  await expect(menu.locator('[aria-current=page]')).toHaveText('AAS');
});

test('Kachelkopf zeigt nur Titel: kein Untertitel, keine Anzahl rechts', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  const ready = page.locator('[data-state=ready] [data-test=tile-toggle]');
  await expect(ready.first()).toBeVisible();
  const heads = await ready.evaluateAll((els) => els.map((e) => [e.textContent!.trim(), e.querySelector('.ts__title')!.textContent!.trim()]));
  expect(heads.length).toBeGreaterThan(1);
  for (const [text, title] of heads) expect(text).toBe(title);
});

test('Überschrift über den Teilmodellen im Backoffice unter Kacheln änderbar', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/kacheln');
  const card = page.locator('[data-test=section-head]');
  await expect(card.locator('#section-title-en')).toHaveAttribute('placeholder', 'Produktinformationen');
  await card.locator('#section-eyebrow-de').fill('Alles zum Gerät');
  await card.locator('#section-title-de').fill('Ihre Pumpe');
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.main__titles .eyebrow')).toHaveText('Alles zum Gerät');
  await expect(page.locator('.main__title')).toHaveText('Ihre Pumpe');
  // Englisch leer: eigener Text als Rückfall (Regel von textIn)
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();
  await expect(page.locator('.main__title')).toHaveText('Ihre Pumpe');
  await page.getByRole('button', { name: 'DE', exact: true }).first().click();
  // leer: wieder der Standardtext
  await page.goto('/backoffice/kacheln');
  await card.locator('#section-eyebrow-de').fill('');
  await card.locator('#section-title-de').fill('');
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.main__titles .eyebrow')).toHaveText('Ihr Produkt im Detail');
  await expect(page.locator('.main__title')).toHaveText('Produktinformationen');
});

test('Hinweisleiste „Proof of Concept“ ganz oben auf jeder Seite, im Backoffice schaltbar', async ({ page }) => {
  const banner = page.locator('[data-test=poc-banner]');
  const atTop = async () => {
    await expect(banner).toHaveText('Proof of Concept: nur für den internen Gebrauch');
    expect((await banner.boundingBox())!.y).toBe(0);
  };
  await page.goto('/');
  await atTop();
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toBeVisible();
  await atTop();
  await login(page);
  await page.goto('/backoffice/betrieb');
  await atTop();
  const card = page.locator('[data-test=poc-banner-settings]');
  await expect(card.locator('#poc-banner-text-de')).toHaveAttribute('placeholder', 'Proof of Concept: nur für den internen Gebrauch');
  // eigener Text
  await card.locator('#poc-banner-text-de').fill('Nur für die Messe');
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(banner).toHaveText('Nur für die Messe');
  // ausschalten
  await page.goto('/backoffice/betrieb');
  await card.getByRole('switch').click();
  await save(page);
  await expect(banner).toHaveCount(0);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toBeVisible();
  await expect(banner).toHaveCount(0);
  // zurück auf die Vorgabe
  await page.goto('/backoffice/betrieb');
  await card.getByRole('switch').click();
  await card.locator('#poc-banner-text-de').fill('');
  await save(page);
  await page.goto('/');
  await atTop();
});

test('Swagger-Seite: AXON-Logo und Rückweg zum Viewer statt Fastify, Hinweisleiste wie im Viewer', async ({ page }) => {
  const banner = page.locator('[data-test=poc-banner]');
  await page.goto('/swagger/');
  await expect(page.locator('.swagger-ui .info .title')).toContainText('Digital Product Passport API');
  await expect(banner).toHaveText('Proof of Concept: nur für den internen Gebrauch');
  expect((await banner.boundingBox())!.y).toBe(0);
  const logo = page.locator('.swagger-ui .topbar a.link');
  await expect(logo.locator('img')).toHaveAttribute('src', /^data:image\/svg\+xml/);
  // Logo ist kein Link; zurück nur über den Knopf
  await expect(page.locator('.swagger-ui .topbar a.av-back')).toHaveCount(1);
  expect(await logo.getAttribute('href')).toBeNull();
  await expect(page.getByText(/fastify/i)).toHaveCount(0);
  await expect(page.locator('.swagger-ui .topbar .dark-mode-toggle')).toBeHidden();
  // keine Beschreibung der API, Kennung als Klartext erklärt
  await expect(page.locator('.swagger-ui .info')).not.toContainText(/Read access|EN 1822\d|Representations/);
  await page.locator('.opblock-summary', { hasText: '/v1/dpps/{dppId}' }).click();
  await expect(page.locator('.parameters')).toContainText('https://viewer.example.org/dpp?itemId=4711');
  await expect(page.locator('.parameters')).not.toContainText('%3A');
  // Knopf gefüllt grün mit weißer Schrift, Kopfleiste weiß, auch im Dunkelmodus
  const back = page.getByRole('link', { name: 'Back to the viewer' });
  const topbar = page.locator('.swagger-ui .topbar');
  for (const colorScheme of ['light', 'dark'] as const) {
    await page.emulateMedia({ colorScheme });
    await page.reload();
    if (colorScheme === 'dark') await expect(page.locator('html')).toHaveClass(/dark-mode/);
    await expect(back).toHaveCSS('background-color', 'rgb(0, 165, 135)');
    await expect(back).toHaveCSS('color', 'rgb(255, 255, 255)');
    await expect(topbar).toHaveCSS('background-color', 'rgb(255, 255, 255)');
  }
  await page.emulateMedia({ colorScheme: 'light' });
  await back.click();
  await expect(page).toHaveURL(/:\d+\/$/);

  // ausgeschaltet: Swagger-Seite ohne Leiste
  await login(page);
  await page.goto('/backoffice/betrieb');
  const card = page.locator('[data-test=poc-banner-settings]');
  await card.getByRole('switch').click();
  await save(page);
  await page.goto('/swagger/');
  await expect(page.getByRole('link', { name: 'Back to the viewer' })).toBeVisible();
  await expect(page.locator('.swagger-ui .info .title')).toBeVisible();
  await expect(banner).toHaveCount(0);
  await page.goto('/backoffice/betrieb');
  await card.getByRole('switch').click();
  await save(page);
});

test('mobil immer Liste ohne Umschalter, auch bei Vorgabe Kacheln', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=layout-default-tiles]').click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.stack')).toHaveAttribute('data-layout', 'tiles');
  await expect(page.locator('[data-test=layout-list]')).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await expect(page.locator('.stack')).toHaveAttribute('data-layout', 'list');
  await expect(page.locator('[data-test^=layout-]')).toHaveCount(0);
  await page.setViewportSize({ width: 1440, height: 900 });
  await expect(page.locator('.stack')).toHaveAttribute('data-layout', 'tiles');
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=layout-default-list]').click();
  await save(page);
});

test('mobil: Bild oben, Banner unter dem Kopf, Kennzahlen darunter, kein seitlicher Überlauf', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/${ITEM}`);
  const picture = page.locator('.hero__picture');
  await expect(page.locator('.hero__title')).toHaveText('Base');
  const p = (await picture.boundingBox())!;
  const title = (await page.locator('.hero__title').boundingBox())!;
  const kv = (await page.locator('[data-test=banner]').boundingBox())!;
  const kpi = (await page.locator('.mkpi').first().boundingBox())!;
  expect(title.y).toBeGreaterThan(p.y + p.height);
  expect(kv.y).toBeGreaterThan(title.y);
  expect(kpi.y).toBeGreaterThanOrEqual(kv.y + kv.height);
  await page.evaluate(() => window.scrollTo(500, 0));
  expect(await page.evaluate(() => window.scrollX)).toBe(0);
  await expect(page.locator('.mbar')).toHaveCount(0);
});

test('Sprache: Umschalter auf EN wechselt die Oberfläche und bleibt nach dem Neuladen', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.main__title')).toHaveText('Produktinformationen');
  await expect(page.getByText('Weitere folgt')).toHaveCount(0);
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();
  await expect(page.locator('.main__title')).toHaveText('Product information');
  await expect(page.locator('html')).toHaveAttribute('lang', 'en');
  await page.reload();
  await expect(page.locator('.main__title')).toHaveText('Product information');
  await page.getByRole('button', { name: 'DE', exact: true }).first().click();
});

test('ohne Spezialkachel erscheinen alle Daten, kein Sprung in die Experten-Ansicht', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  const units = page.locator('[data-test=submodel-tile]', { hasText: 'US11381 Units' });
  await expect(units.locator('.tree__row')).toHaveCount(5);
  await expect(units).toContainText('Spannung');
  await expect(page.locator('main a[href*="/experte"]')).toHaveCount(0);
  // generische Kachel: kein Umschalter
  await expect(units.locator('[data-test=tile-view]')).toHaveCount(0);
  // Spezialkachel: Umschalter Übersicht / Alle Daten im Kopf, die Kachel bleibt dabei offen
  const np = page.locator('.np');
  const view = np.locator('[data-test=tile-view]');
  await expect(view.getByRole('button', { name: 'Übersicht' })).toHaveAttribute('aria-pressed', 'true');
  await view.getByRole('button', { name: 'Alle Daten' }).click();
  await expect(np.locator('[data-test=tile-toggle]')).toHaveAttribute('aria-expanded', 'true');
  await expect(np.locator('[data-test=tile-all-data] [data-test=submodel-tree]').first()).toContainText(ITEM);
  await expect(np.locator('.ts__overview')).toBeHidden();
  await view.getByRole('button', { name: 'Übersicht' }).click();
  await expect(np.locator('[data-test=tile-all-data]')).toHaveCount(0);
  await expect(np.locator('.ts__overview')).toBeVisible();
  await expect(np.locator('[data-test=tile-toggle]')).toHaveAttribute('aria-expanded', 'true');
  // zugeklappt: kein Umschalter
  await np.locator('[data-test=tile-toggle]').click();
  await expect(view).toHaveCount(0);
  // mobil: nur Symbole, kein seitlicher Überlauf
  await page.setViewportSize({ width: 390, height: 844 });
  await np.locator('[data-test=tile-toggle]').click();
  await expect(view.locator('.ts__view-text').first()).toBeHidden();
  await expect(view.getByRole('button', { name: 'Alle Daten' })).toBeVisible();
  expect(await page.evaluate(() => (window.scrollTo(500, window.scrollY), window.scrollX))).toBe(0);
});

test('Alle aufklappen und zuklappen: Liste und Kacheln, im Bedarfsmodus lädt es nach', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=loading-mode]').getByText('Beim Aufklappen', { exact: true }).click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toBeVisible();
  const all = page.locator('[data-test=expand-all]');
  const units = page.locator('[data-test=submodel-tile][data-submodel=US11381_Units]');
  await expect(units).toHaveAttribute('data-state', 'idle');
  await expect(all).toHaveAttribute('aria-label', 'Alle aufklappen');
  await all.click();
  await expect(page.locator('[data-test=tile-toggle][aria-expanded=false]')).toHaveCount(0);
  await expect(units.locator('.tree__row')).toHaveCount(5);
  await expect(all).toHaveAttribute('aria-label', 'Alle zuklappen');
  await all.click();
  await expect(page.locator('[data-test=tile-toggle][aria-expanded=true]')).toHaveCount(0);
  await expect(all).toHaveAttribute('aria-label', 'Alle aufklappen');
  // Kacheldarstellung: derselbe Knopf öffnet alle Kacheln, jede über die volle Breite
  await page.locator('[data-test=layout-tiles]').click();
  await expect(page.locator('.stack')).toHaveAttribute('data-layout', 'tiles');
  await expect(all).toHaveAttribute('aria-label', 'Alle aufklappen');
  await all.click();
  await expect(page.locator('[data-test=tile-toggle][aria-expanded=false]')).toHaveCount(0);
  const full = (await page.locator('.stack').boundingBox())!.width;
  expect((await units.boundingBox())!.width).toBeCloseTo(full, 0);
  await expect(all).toHaveAttribute('aria-label', 'Alle zuklappen');
  await all.click();
  await expect(page.locator('[data-test=tile-toggle][aria-expanded=true]')).toHaveCount(0);
  await page.locator('[data-test=layout-list]').click();
  // zurück auf sofort laden
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=loading-mode]').getByText('Sofort', { exact: true }).click();
  await save(page);
});

test('AXON-Logo: Kopfleiste und Fußzeile zeigen es ohne Rand, mindestens 27 und 24 px hoch', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toBeVisible();
  const head = page.locator('header .viewer-logo img').first();
  expect((await head.boundingBox())!.height).toBeGreaterThanOrEqual(27);
  expect((await page.locator('[data-test=powered-by-axon] img').first().boundingBox())!.height).toBeGreaterThanOrEqual(24);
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
  await page.locator('[data-test=view-expert]').click();
  await expect(page.locator('[data-test=view-business]')).toBeDisabled();
  // Standardansicht kann keine abgeschaltete Ansicht sein
  await expect(page.locator('[data-test=default-view]').getByRole('radio', { name: 'AAS', exact: true })).toBeDisabled();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  await expect(page.getByRole('link', { name: 'AAS', exact: true })).toHaveCount(0);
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
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect.poll(() => page.evaluate(() => getComputedStyle(document.documentElement).getPropertyValue('--av-primary'))).toBe('#8A2BE2');
});

test('Speicherleiste: erscheint mit der ersten Änderung, zählt über Seiten, Verwerfen setzt zurück', async ({ page }) => {
  await login(page);
  const bar = page.locator('[data-test=save-bar]');
  const count = bar.locator('[data-test=save-count]');
  const marked = page.locator('.bo__nav .nav').filter({ has: page.locator('[data-test=nav-changed]') });
  const confirm = page.locator('[data-test=confirm]');
  await go(page, 'Branding');
  await expect(bar).toHaveCount(0);
  await expect(marked).toHaveCount(0);
  const live = await liveConfig(page);
  const banner = page.getByRole('switch', { name: /Banner unter dem Kopfbereich/ });
  const was = (await banner.getAttribute('aria-checked'))!;
  await banner.click();
  await expect(count).toHaveText('1');
  await expect(bar).toContainText('ungespeicherte Änderung');
  // zweite Änderung auf einer anderen Seite zählt weiter
  await go(page, 'Symbole');
  const form = page.locator('[data-test=icon-map] [data-test=entry-form]');
  await form.locator('[data-test=icon-form-id]').fill('urn:test:leiste');
  await form.locator('[data-test=entry-submit]').click();
  await expect(count).toHaveText('2');
  await expect(bar).toContainText('ungespeicherte Änderungen');
  await expect(marked.locator('.nav__label')).toHaveText(['Branding', 'Symbole']);
  // Leiste unten rechts, fest am Bildrand
  const box = (await bar.boundingBox())!;
  expect(box.x + box.width).toBeGreaterThan(1440 - 40);
  expect(box.y + box.height).toBeGreaterThan(900 - 40);
  expect(await liveConfig(page)).toBe(live);
  // Verlassen des Backoffice fragt nach, „Bleiben“ behält alles
  await page.locator('.bo__header a').first().click();
  await expect(confirm).toContainText('Backoffice verlassen und Änderungen verwerfen?');
  await confirm.getByRole('button', { name: 'Bleiben' }).click();
  await expect(page).toHaveURL(/backoffice\/symbole$/);
  await expect(count).toHaveText('2');
  // Verwerfen setzt beide Seiten zurück
  await bar.locator('[data-test=save-discard]').click();
  await expect(confirm).toContainText('Die 2 ungespeicherten Änderungen gehen verloren.');
  await confirm.getByRole('button', { name: 'Verwerfen' }).click();
  await expect(bar).toHaveCount(0);
  await expect(marked).toHaveCount(0);
  await expect(page.locator('[data-test=icon-row]', { hasText: 'urn:test:leiste' })).toHaveCount(0);
  await go(page, 'Branding');
  await expect(banner).toHaveAttribute('aria-checked', was);
  expect(await liveConfig(page)).toBe(live);

  // Entfernen zählt als Änderung und wirkt erst mit Speichern
  await go(page, 'Symbole');
  await form.locator('[data-test=icon-form-id]').fill('urn:test:leiste');
  await form.locator('[data-test=entry-submit]').click();
  await save(page);
  expect(await liveConfig(page)).toContain('urn:test:leiste');
  await page.locator('[data-test=icon-row]', { hasText: 'urn:test:leiste' }).locator('[data-test=entry-remove]').click();
  await expect(count).toHaveText('1');
  expect(await liveConfig(page)).toContain('urn:test:leiste');
  await save(page);
  expect(await liveConfig(page)).not.toContain('urn:test:leiste');

  // Logo: Hochladen und Entfernen ändern den Viewer erst beim Speichern
  await go(page, 'Branding');
  await page.setInputFiles('#up-logo', { name: 'logo.svg', mimeType: 'image/svg+xml', buffer: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 10 10"><rect width="10" height="10"/></svg>') });
  await expect(count).toHaveText('1');
  expect(await liveConfig(page)).not.toMatch(/"logo":"logo-/);
  await save(page);
  expect(await liveConfig(page)).toMatch(/"logo":"logo-\d+-[0-9a-f]{8}\.svg"/);
  await page.locator('.upload', { hasText: 'Ersetzen' }).first().getByRole('button', { name: 'Entfernen' }).click();
  await expect(count).toHaveText('1');
  expect(await liveConfig(page)).toMatch(/"logo":"logo-/);
  await save(page);
  expect(await liveConfig(page)).toContain('"logo":null');
});

test('unbekannte Item-ID ergibt eine verständliche Meldung', async ({ page }) => {
  await page.goto('/GIBTESNICHT123');
  await expect(page.getByText('Zu GIBTESNICHT123 liegen keine Produktdaten vor')).toBeVisible();
  await page.locator('[data-test=new-search]').click();
  await expect(page).toHaveURL(/\/$/);
});

test('Kopfwerte und Kennzahl im Backoffice setzen: erst nach dem Speichern live', async ({ page }) => {
  await login(page);
  // alte Adresse „Inhalte“ führt auf „Kopf“
  await page.goto('/backoffice/inhalte');
  await expect(page).toHaveURL(/backoffice\/kopf$/);
  const title = page.locator('[data-test=slot-title]');
  await title.getByRole('button', { name: 'Fester Text' }).click();
  await page.fill('#slot-title-en', 'Demo pump');
  await page.fill('#slot-title-de', 'Demopumpe');
  // erste Kennzahl bearbeiten: das Formular übernimmt sie, die Zeile ist markiert
  const kpis = page.locator('[data-test=kpis]');
  await kpis.locator('[data-test=kpi-row]').first().locator('[data-test=entry-edit]').click();
  await expect(kpis.locator('[data-test=kpi-row]').first()).toHaveClass(/is-active/);
  await page.locator('#kpi-src').selectOption('aas');
  // Fundstelle fehlt: Übernehmen gesperrt
  await expect(kpis.locator('[data-test=entry-submit]')).toBeDisabled();
  await page.fill('#kpi-ref-prop', 'SerialNumber');
  await page.fill('#kpi-label-de', 'Serie');
  await kpis.locator('[data-test=entry-submit]').click();
  await expect(kpis.locator('[data-test=kpi-row]').first()).toContainText('Serie');
  // ungespeichert: der Viewer zeigt den alten Stand
  expect(await liveConfig(page)).not.toContain('Demopumpe');
  await save(page);
  expect(await liveConfig(page)).toContain('Demopumpe');
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toHaveText('Demopumpe');
  await expect(page.locator('.kpi').first()).toContainText(ITEM);
  await expect(page.locator('.kpi').first()).toContainText('Serie');
});

test('Fußzeile einschalten und Banner ausschalten wirkt im Viewer', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/fusszeile');
  await page.getByRole('switch', { name: /Fußzeile anzeigen/ }).click();
  await page.locator('[data-test=footer-company]').fill('Muster Antriebe GmbH');
  // Seitenwechsel über das Menü: beide Änderungen gehen mit einem Speichern live
  await go(page, 'Branding');
  await page.getByRole('switch', { name: /Banner unter dem Kopfbereich/ }).click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('[data-test=footer]')).toContainText('Muster Antriebe GmbH');
  await expect(page.locator('[data-test=footer] [data-test=powered-by-axon]')).toContainText('Powered by');
  await expect(page.locator('[data-test=footer] [data-test=powered-by-axon] img')).toHaveAttribute('alt', 'AXON Neoception');
  await expect(page.locator('.hero__title')).toBeVisible();
  await expect(page.locator('[data-test=banner]')).toHaveCount(0);
});

test('Rechtliches: gleiche Adresse für beide Sprachen oder je Sprache eine eigene', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/fusszeile');
  const legal = page.locator('[data-test=legal-link]');
  const before = await legal.count();
  const form = page.locator('[data-test=footer-links] [data-test=entry-form]');
  // Vorgabe des Ziels: Rechtliches
  await expect(page.locator('#link-target')).toHaveValue('legal');
  await expect(form.locator('[data-test=entry-submit]')).toBeDisabled();
  await page.fill('#link-form-en', 'Imprint');
  await page.fill('#link-form-de', 'Impressum');
  // ungültige Adresse: Hinweis am Feld, Hinzufügen gesperrt
  await form.locator('[data-test=link-url]').fill('keine adresse');
  await expect(form.locator('.bo-field__error')).toBeVisible();
  await expect(form.locator('[data-test=entry-submit]')).toBeDisabled();
  await form.locator('[data-test=link-url]').fill('https://example.com/impressum');
  // Umschalten übernimmt die gemeinsame Adresse in beide Sprachen
  await form.locator('[data-test=link-per-language]').check();
  await expect(form.locator('[data-test=link-url-de]')).toHaveValue('https://example.com/impressum');
  await expect(form.locator('[data-test=link-url-en]')).toHaveValue('https://example.com/impressum');
  await form.locator('[data-test=link-url-en]').fill('https://example.com/en/imprint');
  await form.locator('[data-test=entry-submit]').click();
  // Eintrag steht in der Liste, das Formular ist wieder leer
  await expect(legal).toHaveCount(before + 1);
  await expect(legal.nth(before)).toContainText('Impressum');
  await expect(page.locator('#link-form-de')).toHaveValue('');
  await save(page);

  await page.goto(`/${ITEM}`);
  const footer = page.locator('[data-test=footer]');
  await expect(footer.getByRole('link', { name: 'Impressum' })).toHaveAttribute('href', 'https://example.com/impressum');
  await page.getByRole('button', { name: 'EN', exact: true }).first().click();
  await expect(footer.getByRole('link', { name: 'Imprint' })).toHaveAttribute('href', 'https://example.com/en/imprint');

  // Zurück auf eine gemeinsame Adresse: die deutsche gilt dann für beide
  await page.goto('/backoffice/fusszeile');
  await page.locator('[data-test=legal-link]').nth(before).locator('[data-test=entry-edit]').click();
  await expect(form.locator('[data-test=link-url-en]')).toHaveValue('https://example.com/en/imprint');
  await form.locator('[data-test=link-per-language]').uncheck();
  await expect(form.locator('[data-test=link-url]')).toHaveValue('https://example.com/impressum');
  await form.locator('[data-test=entry-submit]').click();
  await save(page);
  expect(await liveConfig(page)).not.toContain('https://example.com/en/imprint');
  await expect(page.locator('[data-test=legal-link]').nth(before)).toContainText('https://example.com/impressum');
});

test('Social Media: Plattform wählen, Link eintragen, erscheint in der Fußzeile; vergebene gesperrt, wieder entfernen', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/fusszeile');
  const card = page.locator('[data-test=footer-social]');
  const form = card.locator('[data-test=entry-form]');
  const rows = card.locator('[data-test=social-row]');
  await expect(rows).toHaveCount(0);
  // mehr als die früheren sechs Plattformen
  expect(await form.locator('[data-network]').count()).toBeGreaterThan(20);
  // erst Plattform und gültiger Link geben das Hinzufügen frei
  await expect(form.locator('[data-test=entry-submit]')).toBeDisabled();
  await form.locator('[data-network=tiktok]').click();
  await expect(form.locator('[data-test=entry-submit]')).toBeDisabled();
  await form.locator('[data-test=social-url]').fill('keine adresse');
  await expect(form.locator('.bo-field__error')).toBeVisible();
  await expect(form.locator('[data-test=entry-submit]')).toBeDisabled();
  await form.locator('[data-test=social-url]').fill('https://www.tiktok.com/@muster');
  await form.locator('[data-test=entry-submit]').click();
  await expect(rows).toHaveCount(1);
  await expect(rows.first()).toContainText('TikTok');
  // vergebene Plattform ist gesperrt, das Formular wieder leer
  await expect(form.locator('[data-network=tiktok]')).toBeDisabled();
  await expect(form.locator('[data-test=social-url]')).toHaveValue('');
  await form.locator('[data-network=xing]').click();
  await form.locator('[data-test=social-url]').fill('https://www.xing.com/pages/muster');
  await form.locator('[data-test=entry-submit]').click();
  await expect(rows).toHaveCount(2);
  // die Vorschau steht direkt unter dem Titel und zeigt beide in der gepflegten Reihenfolge
  await expect(page.locator('.bh + *')).toHaveAttribute('data-test', 'footer-preview');
  await expect(page.locator('[data-test=footer-preview] [data-social]')).toHaveCount(2);
  await save(page);

  await page.goto(`/${ITEM}`);
  const links = page.locator('[data-test=footer] [data-social]');
  await expect(links).toHaveCount(2);
  await expect(links.nth(0)).toHaveAttribute('href', 'https://www.tiktok.com/@muster');
  await expect(links.nth(0)).toHaveAttribute('aria-label', 'TikTok');
  await expect(links.nth(1)).toHaveAttribute('href', 'https://www.xing.com/pages/muster');
  await expect(links.nth(1).locator('svg path')).toHaveAttribute('d', /.+/);

  // bearbeiten: die eigene Plattform bleibt wählbar; danach beide wieder entfernen
  await page.goto('/backoffice/fusszeile');
  await rows.nth(0).locator('[data-test=entry-edit]').click();
  await expect(form.locator('[data-network=tiktok]')).toBeEnabled();
  await expect(form.locator('[data-network=xing]')).toBeDisabled();
  await expect(form.locator('[data-test=social-url]')).toHaveValue('https://www.tiktok.com/@muster');
  await form.locator('[data-test=entry-cancel]').click();
  await rows.nth(1).locator('[data-test=entry-remove]').click();
  await rows.nth(0).locator('[data-test=entry-remove]').click();
  await expect(rows).toHaveCount(0);
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('[data-test=footer]')).toBeVisible();
  await expect(page.locator('[data-test=footer] [data-social]')).toHaveCount(0);
});

test('Backoffice: kein Satz unter dem Seitentitel, Vorschau im Branding zuerst', async ({ page }) => {
  await login(page);
  for (const name of ['Verbindung', 'Branding', 'Kopfbereich', 'Kacheln', 'Symbole', 'Fußzeile', 'Produktpass', 'Ansichten', 'Betrieb']) {
    await go(page, name);
    await expect(page.locator('.bh h1')).toBeVisible();
    await expect(page.locator('.bh p'), name).toHaveCount(0);
  }
  await go(page, 'Branding');
  await expect(page.locator('.bh + *')).toHaveAttribute('data-test', 'branding-preview');
  await expect(page.getByText('Startwerte.')).toHaveCount(0);
});

test('Fußzeile mobil: Firma, Rechtliches und Powered by stehen mittig, am Desktop links', async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/${ITEM}`);
  const footer = page.locator('[data-test=footer]');
  await expect(footer).toContainText('Muster Antriebe GmbH');
  // Mitte des sichtbaren Inhalts, nicht der Box: ein Block über die volle Breite hätte sonst immer die Seitenmitte
  const center = (selector: string) =>
    footer
      .locator(selector)
      .first()
      .evaluate((el) => {
        const range = document.createRange();
        range.selectNodeContents(el);
        const b = range.getBoundingClientRect();
        return b.x + b.width / 2;
      });
  const middle = await center('.vf__inner');
  for (const selector of ['.vf__name', '.vf__legal', '.vf__powered']) {
    expect(Math.abs((await center(selector)) - middle), selector).toBeLessThan(2);
  }
  await page.setViewportSize({ width: 1440, height: 900 });
  expect(await center('.vf__name')).toBeLessThan(400);
});

test('eigene Vorlage speichern, anwenden und löschen; mitgelieferte sind gesperrt', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/branding');
  await expect(page.locator('[data-test=builtin-presets] .chip__lock').first()).toBeVisible();
  await expect(page.locator('[data-test=builtin-presets] .chip__del')).toHaveCount(0);
  await page.locator('[data-test=save-preset]').click();
  await page.fill('#preset-name', 'Testvorlage');
  await page.getByRole('button', { name: 'Sichern' }).click();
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
  const expert = page.locator('[data-test=view-expert]');
  if ((await expert.getAttribute('aria-checked')) !== 'true') await expert.click();
  await page.locator('[data-test=default-view]').getByRole('radio', { name: 'AAS', exact: true }).click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.tree .row').first()).toBeVisible();
  // Pfad bleibt /<ItemID> (die Experten-Ansicht ergänzt nur ?sm=)
  expect(new URL(page.url()).pathname).toBe(`/${ITEM}`);
  await page.getByRole('link', { name: 'Business' }).first().click();
  await expect(page).toHaveURL(new RegExp(`/${ITEM}/business$`));
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  // zurück auf Business als Standard
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=default-view]').getByRole('radio', { name: 'Business' }).click();
  await save(page);
});

/** Rahmen des Entwicklermodus über die Lasche am rechten Rand öffnen */
async function openDevPanel(page: Page) {
  const dock = page.locator('[data-test=dev-dock]');
  if ((await dock.getAttribute('data-open')) !== 'true') await page.locator('[data-test=dev-toggle]').click();
  await expect(dock).toHaveAttribute('data-open', 'true');
}

test('Laden beim Aufklappen: erst nur Kopfquellen, der Rest beim Öffnen; Entwicklermodus zeigt die Aufrufe', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=loading-mode]').getByText('Beim Aufklappen', { exact: true }).click();
  await go(page, 'Betrieb');
  await page.locator('[data-test=developer]').getByRole('switch').click();
  await expect(page.locator('[data-test=save-count]')).toHaveText('2');
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.np')).toHaveAttribute('data-state', 'ready');
  // geschlossen: nur die Lasche am rechten Rand, der Rahmen liegt außerhalb des Bildes
  const tab = page.locator('[data-test=dev-toggle]');
  await expect(tab).toBeVisible();
  const vp = page.viewportSize()!;
  expect((await tab.boundingBox())!.x + 44).toBeGreaterThan(vp.width - 16);
  expect((await page.locator('[data-test=dev-panel]').boundingBox())!.x).toBeGreaterThanOrEqual(vp.width);
  await openDevPanel(page);
  // gleitet herein, bis er ganz im Bild steht
  await expect.poll(async () => (await page.locator('[data-test=dev-panel]').boundingBox())!.x + 560).toBeLessThanOrEqual(vp.width);
  const calls = page.locator('[data-test=dev-call]');
  // Kopf mit automatischen Werten; die Kennzahl Dokumente hat ein früherer Test durch einen AAS-Wert ersetzt.
  // Also lädt sofort nur das Typenschild, die Dokumentation erst beim Aufklappen.
  const head = calls.filter({ hasText: 'Kopf:' });
  await expect(head).toHaveCount(1);
  await expect(head).toContainText('Nameplate');
  await expect(calls.filter({ hasText: 'Kachel aufgeklappt' })).toHaveCount(0);
  await head.first().locator('.dev__row').click();
  const detail = page.locator('[data-test=dev-call-detail]');
  await expect(detail).toContainText('https://viewer-rc.test.dti.neoception.dev/at/sm/');
  await expect(detail).toContainText('application/json');
  await page.locator('[data-test=dev-tab-submodels]').click();
  await expect(page.locator('[data-test=dev-submodel]', { hasText: 'US11381_Units' })).toContainText('nicht geladen');
  await page.keyboard.press('Escape');
  await expect(page.locator('[data-test=dev-dock]')).toHaveAttribute('data-open', 'false');
  const units = page.locator('[data-test=submodel-tile][data-submodel=US11381_Units]');
  const toggle = units.locator('[data-test=tile-toggle]');
  await expect(toggle).toHaveAttribute('aria-expanded', 'false');
  // nicht geladen: ausgegraut statt Text; der Text steht nur für Screenreader da
  await expect(units).toHaveAttribute('data-state', 'idle');
  await expect(units.locator('.ts__state')).toHaveCount(0);
  await expect(units.locator('.sr')).toHaveText('Noch nicht geladen');
  const bg = (l: typeof units) => l.evaluate((el) => getComputedStyle(el).backgroundColor);
  await page.mouse.move(0, 0);
  await expect.poll(() => bg(units)).toBe('rgb(247, 247, 248)');
  await toggle.click();
  await expect(units.locator('.tree__row')).toHaveCount(5);
  await expect(units).toHaveAttribute('data-state', 'ready');
  await page.mouse.move(0, 0);
  await toggle.blur();
  await expect.poll(() => bg(units)).toBe('rgb(255, 255, 255)');
  await openDevPanel(page);
  await page.locator('[data-test=dev-tab-calls]').click();
  await expect(calls.filter({ hasText: 'Kachel aufgeklappt' })).toHaveCount(1);
  // zurück auf sofort laden, Entwicklermodus aus: kein Rahmen mehr
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=loading-mode]').getByText('Sofort', { exact: true }).click();
  await go(page, 'Betrieb');
  await page.locator('[data-test=developer]').getByRole('switch').click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toBeVisible();
  await expect(page.locator('[data-test=dev-toggle]')).toHaveCount(0);
});

test('Kopf: Vorschau mit dem Beispielprodukt folgt den Eingaben, Variante wirkt im Viewer', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/kopf');
  const card = page.locator('[data-test=header-preview-card]');
  const preview = page.locator('[data-testid=header-preview]');
  // ohne Wahl zeigt die Vorschau das Beispiel, jedes Feld gefüllt
  await expect(preview.locator('.hero__line')).toContainText('Musterwerk GmbH');
  // ID-Link ist die Asset-ID des Beispiels, nicht seine Produkt-URI (example.com/produkte/mu-400)
  await expect(preview.locator('[data-test=id-link] a')).toHaveText('example.com/MW-4711-0815');
  await expect(preview.locator('[data-test=id-link] a')).toHaveAttribute('href', 'https://example.com/MW-4711-0815');
  // nur Beispieldaten, keine Wahl eines echten Assets
  await expect(card.locator('[data-test=preview-note]')).toHaveText('Beispieldaten eines fiktiven Produkts.');
  await expect(card.locator('[data-test=preview-test]')).toHaveCount(0);
  await page.fill('#slot-title-de', 'Vorschaupumpe');
  await expect(preview.locator('.hero__title')).toHaveText('Vorschaupumpe');
  await page.getByRole('button', { name: 'Mobil' }).first().click();
  await expect(preview.locator('.mkpi').first()).toBeVisible();
  await page.locator('[data-test=variant-header-band]').click();
  await expect(preview.locator('.ph[data-variant]')).toHaveAttribute('data-variant', 'band');
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.ph[data-variant=band]')).toBeVisible();
  await expect(page.locator('.hero__title')).toHaveText('Vorschaupumpe');
});

test('Kacheln: Variante je Spezialkachel im Backoffice wählen, Viewer zeigt sie', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/kacheln');
  // Ein Reiter je Kachel: zuerst das Typenschild, die anderen stehen nicht auf der Seite
  await expect(page.locator('[data-test=tiles-tab-nameplate]')).toHaveAttribute('aria-selected', 'true');
  await expect(page.locator('[data-test=tiles-nameplate]')).toBeVisible();
  await expect(page.locator('[data-test=tiles-handover]')).toHaveCount(0);
  await page.locator('[data-test=tiles-tab-handover]').click();
  await expect(page.locator('[data-test=tiles-nameplate]')).toHaveCount(0);
  const card = page.locator('[data-test=tiles-handover]');
  // Die Vorschau ist die erste Karte unter den Reitern
  await expect(card.locator('> section').first()).toHaveAttribute('data-test', 'tile-preview-card');
  await expect(page.locator('[data-testid=tile-preview-handover] [data-variant=grouped]')).toBeVisible();
  await card.locator('[data-test=variant-handover-library]').click();
  await expect(page.locator('[data-testid=tile-preview-handover] [data-variant=library]')).toBeVisible();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('#dokumente')).toHaveAttribute('data-variant', 'library');
  await expect(page.locator('#dokumente [data-test=document]')).toHaveCount(2);
});

test('Kachel- und Listenansicht: Vorgabe aus dem Backoffice, Umschalter, Kachel öffnet über volle Breite', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=layout-default-tiles]').click();
  await save(page);
  await page.goto(`/${ITEM}`);
  const stack = page.locator('.stack');
  await expect(stack).toHaveAttribute('data-layout', 'tiles');
  const units = page.locator('[data-test=submodel-tile][data-submodel=US11381_Units]');
  const before = (await units.boundingBox())!;
  const full = (await stack.boundingBox())!;
  expect(before.width).toBeLessThan(full.width / 2);
  await units.locator('[data-test=tile-toggle]').click();
  await expect(units.locator('.tree__row')).toHaveCount(5);
  expect((await units.boundingBox())!.width).toBeCloseTo(full.width, 0);
  // Wahl des Besuchers gilt, auch nach dem Neuladen
  await page.locator('[data-test=layout-list]').click();
  await expect(stack).toHaveAttribute('data-layout', 'list');
  await page.reload();
  await expect(page.locator('.stack')).toHaveAttribute('data-layout', 'list');
  // nur eine Darstellung angeboten: kein Umschalter
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=layouts]').getByRole('switch').first().click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.stack')).toHaveAttribute('data-layout', 'list');
  await expect(page.locator('[data-test=layout-tiles]')).toHaveCount(0);
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=layouts]').getByRole('switch').first().click();
  // Abschalten der Kacheln hat die Vorgabe auf Liste gesetzt; sie bleibt es nach dem Wiedereinschalten
  await expect(page.locator('[data-test=layout-default-list]')).toHaveAttribute('aria-checked', 'true');
  await save(page);
});

test('Symbol einer semanticId zuordnen: Formular oben, Liste darunter, Kachel zeigt es', async ({ page }) => {
  const UNITS = 'https://neoception.com/test/us11381/sm/Units/semantic';
  await login(page);
  await page.goto('/backoffice/symbole');
  const card = page.locator('[data-test=icon-map]');
  const form = card.locator('[data-test=entry-form]');
  const id = form.locator('[data-test=icon-form-id]');
  const submit = form.locator('[data-test=entry-submit]');
  const rows = card.locator('[data-test=icon-row]');
  const before = await rows.count();
  // leer: Hinzufügen gesperrt
  await expect(submit).toBeDisabled();
  await id.fill(UNITS);
  await form.locator('[data-icon=tune]').click();
  await submit.click();
  // Eintrag unten in der Liste, Formular wieder leer
  await expect(rows).toHaveCount(before + 1);
  await expect(rows.last()).toContainText(UNITS);
  await expect(id).toHaveValue('');
  // doppelt: Hinweis am Feld, Hinzufügen gesperrt
  await id.fill(UNITS);
  await expect(form.locator('[data-test=icon-form-error]')).toHaveText('Diese semanticId hat schon ein Symbol.');
  await expect(submit).toBeDisabled();
  await id.fill('');
  // Bearbeiten lädt den Eintrag ins Formular, Übernehmen ändert die Zeile
  await rows.last().locator('[data-test=entry-edit]').click();
  await expect(id).toHaveValue(UNITS);
  await expect(form.locator('[data-test=icon-form-error]')).toHaveCount(0);
  const factory = await form.locator('[data-icon=factory] path').getAttribute('d');
  await form.locator('[data-icon=factory]').click();
  await expect(submit).toHaveText('Übernehmen');
  await submit.click();
  await expect(rows).toHaveCount(before + 1);
  await expect(rows.last().locator('path').first()).toHaveAttribute('d', factory!);
  await expect(page.locator('[data-test=save-count]')).toHaveText('1');
  await save(page);
  await page.goto(`/${ITEM}`);
  const units = page.locator('[data-test=submodel-tile][data-submodel=US11381_Units]');
  await expect(units.locator('.ts__icon path').first()).toHaveAttribute('d', factory!);
});

test('„Powered by AXON“ in den Einstellungen ausblenden', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/fusszeile');
  await page.locator('[data-test=powered-by]').click();
  await save(page);
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__title')).toBeVisible();
  await expect(page.locator('[data-test=powered-by-axon]')).toHaveCount(0);
});

test('Backoffice-Menü: Gruppentitel klein und grau, Menüpunkte mit Symbol; Produktpass hat eine eigene Seite', async ({ page }) => {
  await login(page);
  const nav = page.locator('.bo__nav');
  await expect(nav.locator('.bo__section')).toHaveText(['Gestaltung', 'Produktseite', 'Ansichten', 'System']);
  await expect(nav).not.toContainText('Viewer');
  await expect(nav.locator('[data-test=nav-views] .nav__label')).toHaveText(['Ansichten', 'Produktpass']);
  await expect(nav.locator('[data-test=nav-system] .nav__label')).toHaveText(['Verbindung', 'Betrieb']);
  // Titel und Menüpunkt unterscheiden sich: Größe, Farbe, Versalien, Symbol nur am Menüpunkt
  const style = (l: ReturnType<Page['locator']>) => l.evaluate((el) => ({ size: getComputedStyle(el).fontSize, color: getComputedStyle(el).color, transform: getComputedStyle(el).textTransform }));
  const title = await style(nav.locator('.bo__section').first());
  const item = await style(nav.locator('.nav__label').first());
  expect(title.transform).toBe('uppercase');
  expect(item.transform).not.toBe('uppercase');
  expect(parseFloat(title.size)).toBeLessThan(parseFloat(item.size));
  expect(title.color).not.toBe(item.color);
  await expect(nav.locator('.bo__section svg')).toHaveCount(0);
  await expect(nav.locator('.nav .nav__icon')).toHaveCount(await nav.locator('.nav').count());
  // aktiver Punkt mit Balken links
  await expect(nav.locator('.nav.is-active .nav__label')).toHaveText('Verbindung');
  await go(page, 'Produktpass');
  await expect(page).toHaveURL(/backoffice\/dpp$/);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('Produktpass');
});

test('Vorschauen im Backoffice nutzen nur Beispieldaten: kein Aufruf an den AAS-Server', async ({ page }) => {
  await login(page);
  const calls: string[] = [];
  page.on('request', (r) => {
    if (r.url().startsWith(BASE_URL)) calls.push(r.url());
  });
  await go(page, 'Kopfbereich');
  await expect(page.locator('[data-testid=header-preview] .hero__line')).toContainText('Musterwerk GmbH');
  await go(page, 'Kacheln');
  for (const k of ['nameplate', 'technical', 'handover', 'carbon']) {
    await page.locator(`[data-test=tiles-tab-${k}]`).click();
    await expect(page.locator(`[data-testid=tile-preview-${k}]`)).toBeVisible();
  }
  await go(page, 'Symbole');
  await expect(page.locator('[data-test=icon-map]')).toBeVisible();
  await go(page, 'Produktpass');
  await expect(page.locator('[data-test=dpp-content]')).toBeVisible();
  // Zeit für verspätete Aufrufe, bevor gezählt wird
  await page.waitForTimeout(1500);
  expect(calls).toEqual([]);
});

/** Sichtbarer Text der DPP-Seite ohne Kopf- und Fußleiste */
const dppText = async (page: Page) => (await page.locator('[data-test=dpp-passport]').innerText()) + (await page.locator('.page > main').innerText());

test('DPP aus dem Backoffice: Angaben für alle Assets, Kennungen aus dem Asset, nur gewählte Inhalte', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/ansichten');
  await page.locator('[data-test=view-dpp]').click();
  await go(page, 'Produktpass');
  await expect(page.locator('[data-test=dpp-source-backoffice]')).toBeChecked();
  await expect(page.locator('[data-test=dpp-auto-passportId]')).toContainText('/dpp?itemId=');
  await page.fill('[data-test=dpp-operatorId]', 'gxx:op-123');
  await page.fill('[data-test=dpp-lastUpdate]', '2026-12-17');
  // nur das Typenschild: Dokumentation abwählen
  await page.locator('[data-test="dpp-content-0173-1#01-AHF578#003"]').uncheck();
  await expect(page.locator('[data-test=save-count]')).toHaveText('4');
  await save(page);

  await page.goto(`/${ITEM}/dpp`);
  await expect(page.locator('[data-test=dpp-passportId]')).toContainText(`https://viewer-rc.test.dti.neoception.dev/at/dpp?itemId=${ITEM}`);
  await expect(page.locator('[data-test=dpp-productId]')).toContainText(`https://viewer-rc.test.dti.neoception.dev/at/${ITEM}`);
  await expect(page.locator('[data-test=dpp-status]')).toHaveText('Aktiv');
  await expect(page.locator('[data-test=dpp-granularity]')).toContainText('Einzelstück');
  await expect(page.locator('[data-test=dpp-lastUpdate]')).toContainText('17.12.2026');
  await expect(page.locator('[data-test=dpp-operatorId]')).toContainText('gxx:op-123');
  await expect(page.locator('[data-test=dpp-schemaVersion]')).toContainText('ENXXX:v1.0');
  await expect(page.locator('[data-test=dpp-facilityId]')).toHaveCount(0);
  const stack = page.locator('[data-test=dpp-contents]');
  await expect(stack).toHaveAttribute('data-layout', 'list');
  await expect(stack.locator('> *')).toHaveCount(1);
  await expect(stack).toContainText('Typenschild');
  const text = await dppText(page);
  for (const word of ['Teilmodell', 'semanticId', 'AAS']) expect(text).not.toContain(word);
  // dritter Reiter, aktiv
  await expect(page.locator('header .seg')).toHaveText(['Business', 'AAS', 'DPP']);
  await expect(page.locator('header .seg[aria-current=page]')).toHaveText('DPP');
  // Kennung des Passes als Adresse
  await page.goto(`/dpp?itemId=${ITEM}`);
  await expect(page).toHaveURL(new RegExp(`/${ITEM}/dpp$`));
  await expect(page.locator('[data-test=dpp-passport]')).toBeVisible();
  // mobil: drei Einträge im Ansichtsmenü
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator('[data-test=view-menu-btn]').click();
  const menu = page.locator('[data-test=view-menu]');
  await expect(menu.locator('a')).toHaveText(['Business', 'AAS', 'DPP']);
  await expect(menu.locator('a[aria-current=page]')).toHaveText('DPP');
});

test('DPP: Sprachkennung zuordnen, unvollständige und doppelte abweisen, wieder entfernen', async ({ page }) => {
  await login(page);
  await page.goto('/backoffice/dpp');
  const card = page.locator('[data-test=dpp-languages]');
  const from = card.locator('[data-test=dpp-lang-from]');
  const to = card.locator('[data-test=dpp-lang-to]');
  const add = card.locator('[data-test=entry-submit]');
  const rows = card.locator('[data-test=dpp-lang-row]');
  const tags = async () => JSON.parse(await liveConfig(page)).config.dpp.languageTags;
  await expect(card.locator('[data-test=dpp-lang-empty]')).toBeVisible();
  await expect(add).toBeDisabled();
  await from.fill('de');
  await to.fill('deutsch');
  await expect(card.locator('[data-test=dpp-lang-error]')).toHaveText('Sprache und Land wie „de-DE“.');
  await expect(add).toBeDisabled();
  await to.fill('de-DE');
  await add.click();
  await expect(rows).toHaveText(['de → de-DE']);
  await expect(from).toHaveValue('');
  // dieselbe Kennung noch einmal, auch groß geschrieben
  await from.fill('DE');
  await to.fill('de-AT');
  await expect(card.locator('[data-test=dpp-lang-error]')).toHaveText('Für diese Kennung gibt es schon eine Zuordnung.');
  await expect(add).toBeDisabled();
  await save(page);
  expect(await tags()).toEqual([{ from: 'de', to: 'de-DE' }]);
  // nach dem Neuladen noch da; entfernen stellt den Stand von vorher her
  await page.reload();
  await expect(rows).toHaveText(['de → de-DE']);
  await card.locator('[data-test=entry-remove]').click();
  await expect(card.locator('[data-test=dpp-lang-empty]')).toBeVisible();
  await save(page);
  expect(await tags()).toEqual([]);
});

/**
 * Offen seit der ersten Messung am 20.12.2026: Farbkontraste unter 4,5:1 (Fußzeilen-Link 4,44, grüne Dachzeilen
 * 4,03 und 4,33, Abzeichen auf Primärfarbe 3,11, Dachzeile im Kopf). Sie ändern das Design und berühren die
 * Entscheidung „Buttontext ab 3:1“, bleiben also bis zur Entscheidung des Nutzers ausgenommen. Liste in der Akte.
 */
const OPEN = ['color-contrast'];

test('Barrierefreiheit: Business, DPP und mobil ohne Verstöße gegen WCAG 2.1 A und AA, Farbkontrast offen', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('#dokumente [data-test=document]')).toHaveCount(2);
  expect(await a11y(page, OPEN), 'Business').toEqual([]);

  await page.goto(`/${ITEM}/dpp`);
  await expect(page.locator('[data-test=dpp-contents] > *')).toHaveCount(1);
  expect(await a11y(page, OPEN), 'DPP').toEqual([]);

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto(`/${ITEM}`);
  await expect(page.locator('#dokumente [data-test=document]')).toHaveCount(2);
  expect(await a11y(page, OPEN), 'Business mobil').toEqual([]);
  await page.locator('[data-test=view-menu-btn]').click();
  await expect(page.locator('[data-test=view-menu]')).toBeVisible();
  expect(await a11y(page, OPEN), 'Ansichtsmenü mobil').toEqual([]);
});

test('DPP aus dem Teilmodell: Angaben und Inhalte je Asset', async ({ page, context }) => {
  test.skip(process.env.E2E_MOCK !== '1', 'braucht das DppMetadata-Teilmodell aus dem Mock');
  await mockDppSubmodel(context);
  await login(page);
  await page.goto('/backoffice/dpp');
  await page.locator('[data-test=dpp-source-submodel]').check();
  await expect(page.locator('[data-test=dpp-fields]')).toHaveCount(0);
  await save(page);

  await page.goto(`/${ITEM}/dpp`);
  await expect(page.locator('[data-test=dpp-passportId]')).toContainText('https://example.org/dpp/4711');
  await expect(page.locator('[data-test=dpp-productId]')).toContainText('https://example.org/4711');
  await expect(page.locator('[data-test=dpp-granularity]')).toContainText('Charge');
  await expect(page.locator('[data-test=dpp-lastUpdate]')).toContainText('22.08.2025');
  await expect(page.locator('[data-test=dpp-operatorId]')).toContainText('gxx:ppp456789');
  await expect(page.locator('[data-test=dpp-facilityId]')).toContainText('gxx:xxx987654');
  // Inhalte aus der Liste des Teilmodells: Dokumentation und Herstellermitteilungen, das Teilmodell selbst nicht
  const stack = page.locator('[data-test=dpp-contents]');
  await expect(stack.locator('> *')).toHaveCount(2);
  await expect(stack).toContainText('Dokumentation');
  await expect(stack.locator('[data-submodel=DppMetadata]')).toHaveCount(0);
  // Alle zuklappen und wieder aufklappen auch in DPP
  const all = page.locator('[data-test=expand-all]');
  await expect(all).toHaveAttribute('aria-label', 'Alle zuklappen');
  await all.click();
  await expect(stack.locator('[data-test=tile-toggle][aria-expanded=true]')).toHaveCount(0);
  await all.click();
  await expect(stack.locator('[data-test=tile-toggle][aria-expanded=false]')).toHaveCount(0);
  // Kacheln auch in DPP: Umschalter, Raster (zu Beginn alle zu), Alle aufklappen öffnet jede Kachel über die volle Breite
  await page.locator('[data-test=layout-tiles]').click();
  await expect(stack).toHaveAttribute('data-layout', 'tiles');
  await expect(stack.locator('[data-test=tile-toggle][aria-expanded=true]')).toHaveCount(0);
  await expect(all).toHaveAttribute('aria-label', 'Alle aufklappen');
  const tiles = await stack.locator('> *').evaluateAll((els) => els.map((e) => Math.round(e.getBoundingClientRect().left)));
  expect(new Set(tiles).size).toBe(2);
  await all.click();
  await expect(stack.locator('[data-test=tile-toggle][aria-expanded=false]')).toHaveCount(0);
  const full = (await stack.boundingBox())!.width;
  for (const box of await stack.locator('> *').evaluateAll((els) => els.map((e) => e.getBoundingClientRect().width))) expect(box).toBeCloseTo(full, 0);
  await page.locator('[data-test=layout-list]').click();
  await expect(stack).toHaveAttribute('data-layout', 'list');
});

test('DPP „aus dem Produkt, sonst von hier“: semanticId vorbelegt und änderbar, Asset mit DppMetadata nutzt es', async ({ page, context }) => {
  test.skip(process.env.E2E_MOCK !== '1', 'braucht das DppMetadata-Teilmodell aus dem Mock');
  await mockDppSubmodel(context);
  await login(page);
  await page.goto('/backoffice/dpp');
  await expect(page.locator('.mode__title')).toHaveText(['Aus dem Produkt', 'Aus dem Produkt, sonst von hier', 'Hier für alle Produkte']);
  const sem = page.locator('[data-test=dpp-semanticId]');
  await expect(sem).toHaveValue('https://admin-shell.io/idta/cds/dppMetadata/1');
  await page.locator('[data-test=dpp-source-auto]').check();
  // Angaben von hier gelten für Produkte ohne Teilmodell
  await expect(page.locator('[data-test=dpp-fields]')).toBeVisible();
  await expect(page.locator('[data-test=dpp-auto-hint]')).toHaveText('Gilt für Produkte ohne Teilmodell DppMetadata.');
  await expect(page.locator('[data-test=dpp-content] fieldset')).toBeEnabled();
  // Vorgabe-Knopf nur bei abweichender semanticId; leer zeigt den Hinweis
  await expect(page.locator('[data-test=dpp-semanticId-reset]')).toHaveCount(0);
  await sem.fill('');
  await expect(page.locator('[data-test=dpp-semanticId-field] .fld__warn')).toHaveText('Ohne semanticId findet der Viewer das Teilmodell nicht.');
  await page.locator('[data-test=dpp-semanticId-reset]').click();
  await expect(sem).toHaveValue('https://admin-shell.io/idta/cds/dppMetadata/1');
  // nur bei „Hier für alle“ kein Feld
  await page.locator('[data-test=dpp-source-backoffice]').check();
  await expect(page.locator('[data-test=dpp-semanticId-field]')).toHaveCount(0);
  await page.locator('[data-test=dpp-source-auto]').check();
  await save(page);

  await page.goto(`/${ITEM}/dpp`);
  await expect(page.locator('[data-test=dpp-passportId]')).toContainText('https://example.org/dpp/4711');
  await expect(page.locator('[data-test=dpp-granularity]')).toContainText('Charge');
});

test('DPP „aus dem Produkt, sonst von hier“: ohne DppMetadata oder wenn es fehlt, gelten die Angaben von hier', async ({ page, context }) => {
  test.skip(process.env.E2E_MOCK !== '1', 'braucht das DppMetadata-Teilmodell aus dem Mock');
  const fromHere = async () => {
    await expect(page.locator('[data-test=dpp-passportId]')).toContainText(`https://viewer-rc.test.dti.neoception.dev/at/dpp?itemId=${ITEM}`);
    await expect(page.locator('[data-test=dpp-operatorId]')).toContainText('gxx:op-123');
    await expect(page.locator('[data-test=dpp-granularity]')).toContainText('Einzelstück');
    await expect(page.locator('[data-test=dpp-none]')).toHaveCount(0);
  };
  await page.goto(`/${ITEM}/dpp`);
  await fromHere();
  // Schale verweist auf DppMetadata, Axon liefert es nicht
  await mockDppSubmodel(context, { missing: true });
  await page.reload();
  await fromHere();
  // zurück auf „Aus dem Produkt“ für den nächsten Test
  await login(page);
  await page.goto('/backoffice/dpp');
  await page.locator('[data-test=dpp-source-submodel]').check();
  await save(page);
});

test('DPP aus dem Teilmodell, Asset ohne Pass: Hinweis; danach DPP wieder aus', async ({ page }) => {
  await page.goto(`/${ITEM}/dpp`);
  await expect(page.locator('[data-test=dpp-none]')).toContainText('Für dieses Produkt liegt kein digitaler Produktpass vor.');
  // zurücksetzen: Quelle Backoffice, alle Inhalte, DPP-Ansicht aus
  await login(page);
  await page.goto('/backoffice/dpp');
  await page.locator('[data-test=dpp-source-backoffice]').check();
  await page.locator('[data-test="dpp-content-0173-1#01-AHF578#003"]').check();
  await go(page, 'Ansichten');
  await page.locator('[data-test=view-dpp]').click();
  await save(page);
  await page.goto(`/${ITEM}/dpp`);
  await expect(page).toHaveURL(new RegExp(`/${ITEM}$`));
});
