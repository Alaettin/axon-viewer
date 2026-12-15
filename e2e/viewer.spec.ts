import { expect, test, type Page } from '@playwright/test';

const BASE_URL = 'https://rc.test.dti.neoception.dev/';
const ITEM = 'VNDP77EV202504291';

test.describe.configure({ mode: 'serial' });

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
  await page.getByRole('button', { name: 'Vorschlag übernehmen' }).click();
  await expect(page.locator('#srv-template')).toHaveValue('https://viewer-rc.test.dti.neoception.dev/aas?itemId={itemId}');
  await page.fill('#srv-item', ITEM);
  await page.getByRole('button', { name: 'Verbindung prüfen' }).click();
  await expect(page.locator('.step').nth(1)).toContainText('200', { timeout: 120_000 });
  await publish(page);
});

test('Standard-Ansicht zeigt Hersteller, Seriennummer und Dokumente', async ({ page }) => {
  await page.goto(`/${ITEM}`);
  await expect(page.locator('.hero__serial-value')).toHaveText(ITEM);
  await expect(page.locator('.hero__line')).toContainText('VoltaNova GmbH');
  await expect(page.locator('#dokumente .docs__row')).toHaveCount(2);
  await expect(page.locator('.kpi')).toContainText(['Dokumente']);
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
  await expect(page.getByRole('switch', { name: /Standard-Ansicht/ })).toBeDisabled();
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
