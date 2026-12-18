import { readFileSync } from 'node:fs';
import type { FastifySwaggerUiOptions } from '@fastify/swagger-ui';
import { defaultPocBanner, POC_BANNER_DEFAULT_TEXT } from '@axon-viewer/shared';

/**
 * Aussehen der Swagger-Seite: AXON-Logo mit Link zum Viewer statt Fastify, ein Rückweg in der Kopfleiste
 * und die Hinweisleiste wie im Viewer, solange sie im Backoffice eingeschaltet ist.
 *
 * Die Dateien kommen aus web/. Der Pfad gilt aus server/src (Tests) wie aus server/dist (Bündel), beide
 * liegen zwei Ebenen unter dem Repo; das Docker-Bild enthält das ganze Repo.
 */
const fromRepo = (path: string) => readFileSync(new URL(`../../${path}`, import.meta.url));

export const SWAGGER_TITLE = 'Axon Viewer · DPP API';
export const BACK_LABEL = 'Back to the viewer';

const css = `
.swagger-ui .topbar { background: #fff; border-bottom: 1px solid #e3e5ea; padding: 12px 0; }
.swagger-ui .topbar .topbar-wrapper { display: flex; flex-direction: row; align-items: center; gap: 16px; }
.swagger-ui .topbar .topbar-wrapper > a.link { flex: none; max-width: none; }
.swagger-ui .topbar .topbar-wrapper > a.link img { height: 32px; width: auto; display: block; }
/* Eingabe der Spezifikations-URL und Dunkelmodus passen nicht zur hellen Kopfleiste */
.swagger-ui .topbar .download-url-wrapper, .swagger-ui .topbar .dark-mode-toggle { display: none; }
.swagger-ui .topbar .topbar-wrapper a.av-back { flex: none; max-width: none; margin-left: auto; display: inline-flex; align-items: center;
  padding: 8px 14px; border: 1px solid #d4d7de; border-radius: 6px; color: #1b1d26; font: 600 14px/1.2 sans-serif; text-decoration: none; }
.swagger-ui .topbar .topbar-wrapper a.av-back:hover { background: #f3f4f6; }
.swagger-ui .topbar .topbar-wrapper a.av-back:focus-visible { outline: 2px solid #1b1d26; outline-offset: 2px; }
.av-poc { display: flex; align-items: center; justify-content: center; gap: 8px; min-height: 32px; padding: 6px 16px;
  background: #f5a400; color: #1b1d26; font: 700 13px/1.3 sans-serif; text-align: center; }
.av-poc svg { flex: none; width: 18px; height: 18px; fill: currentColor; }
`;

/** Warndreieck wie im Viewer (mdiAlertOutline) */
const ALERT_ICON = 'M12,2L1,21H23M12,6L19.53,19H4.47M11,10V14H13V10M11,16V18H13V16';

const js = `(function () {
  var DEFAULT_TEXT = ${JSON.stringify(POC_BANNER_DEFAULT_TEXT)};
  var DEFAULT_BANNER = ${JSON.stringify(defaultPocBanner())};
  var lang = (navigator.language || 'en').slice(0, 2).toLowerCase() === 'de' ? 'de' : 'en';

  function textIn(t) {
    t = t || {};
    return String(t[lang] || t.en || t.de || '').trim();
  }

  function whenPresent(selector, done) {
    var found = document.querySelector(selector);
    if (found) return done(found);
    var observer = new MutationObserver(function () {
      var el = document.querySelector(selector);
      if (el) {
        observer.disconnect();
        done(el);
      }
    });
    observer.observe(document.documentElement, { childList: true, subtree: true });
  }

  // Kopfleiste: das Logo führt zum Viewer, rechts steht der Rückweg
  whenPresent('#swagger-ui .topbar .topbar-wrapper', function (bar) {
    var logo = bar.querySelector('a.link');
    if (logo) {
      logo.href = '/';
      logo.removeAttribute('target');
      logo.setAttribute('aria-label', 'Axon Viewer');
    }
    var back = document.createElement('a');
    back.className = 'av-back';
    back.href = '/';
    back.textContent = ${JSON.stringify(BACK_LABEL)};
    bar.appendChild(back);
  });

  // Hinweisleiste aus der veröffentlichten Konfiguration; ohne gespeicherte Fassung gelten die Werkseinstellungen
  fetch('/api/config', { headers: { accept: 'application/json' } })
    .then(function (res) { return res.ok ? res.json() : null; })
    .then(function (data) {
      if (!data) return;
      var banner = (data.config && data.config.pocBanner) || DEFAULT_BANNER;
      if (!banner.enabled) return;
      var bar = document.createElement('div');
      bar.className = 'av-poc';
      bar.setAttribute('role', 'status');
      bar.setAttribute('data-test', 'poc-banner');
      bar.innerHTML = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ALERT_ICON}"/></svg><span></span>';
      bar.querySelector('span').textContent = textIn(banner.text) || DEFAULT_TEXT[lang];
      document.body.insertBefore(bar, document.body.firstChild);
    })
    .catch(function () {});
})();
`;

/** Optionen für @fastify/swagger-ui */
export function swaggerUiOptions(): FastifySwaggerUiOptions {
  return {
    routePrefix: '/swagger',
    logo: { type: 'image/svg+xml', content: fromRepo('web/src/assets/ds/axon-logo.svg'), href: '/', target: '_self' },
    theme: {
      title: SWAGGER_TITLE,
      css: [{ filename: 'axon.css', content: css }],
      js: [{ filename: 'axon.js', content: js }],
      favicon: [{ filename: 'favicon.svg', rel: 'icon', sizes: 'any', type: 'image/svg+xml', content: fromRepo('web/public/favicon.svg') }],
    },
    uiConfig: { defaultModelsExpandDepth: 0 },
  };
}
