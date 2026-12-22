<script setup lang="ts">
/**
 * Entwicklermodus: Rahmen am rechten Rand mit allen Aufrufen an den AAS-Server (Wasserfall, Anlass,
 * Kennung, Antwortvorschau), den Teilmodellen der Seite samt Kopfbezug und den wirksamen Einstellungen.
 * Lasche am rechten Rand öffnet und schließt ihn, der Rahmen gleitet herein; Esc oder das Kreuz schließt.
 * Offen bleibt er, bis er geschlossen wird, auch über Seitenwechsel in derselben Sitzung.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose, mdiCodeBraces } from '@mdi/js';
import { callLog, clearCallLog, type LoggedCall } from '../../stores/callLog';
import { devState } from '../../stores/devState';
import { PREVIEW_MAX } from '../../api/httpClient';

const { t, locale } = useI18n();
const OPEN_KEY = 'av-dev-open';
const open = ref(sessionStorage.getItem(OPEN_KEY) === '1');
watch(open, (o) => (o ? sessionStorage.setItem(OPEN_KEY, '1') : sessionStorage.removeItem(OPEN_KEY)));

type Tab = 'calls' | 'submodels' | 'settings';
const tab = ref<Tab>('calls');
const TABS: Tab[] = ['calls', 'submodels', 'settings'];

const togglePanel = () => (open.value = !open.value);
const close = () => (open.value = false);
function onKey(e: KeyboardEvent) {
  if (e.key === 'Escape' && open.value) close();
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

/* Aufrufe chronologisch; Beginn = Ende − Dauer */
const calls = computed(() => [...callLog.value].reverse());
const startOf = (c: LoggedCall) => c.at.getTime() - c.ms;
const isError = (c: LoggedCall) => c.status === 0 || c.status >= 400;

const onlyErrors = ref(false);
const search = ref('');
const shownCalls = computed(() => {
  const q = search.value.trim().toLowerCase();
  return calls.value.filter((c) => (!onlyErrors.value || isError(c)) && (!q || `${c.reason ?? ''} ${c.decoded} ${c.status}`.toLowerCase().includes(q)));
});

const span = computed(() => {
  const list = calls.value;
  if (!list.length) return { from: 0, total: 1 };
  const from = Math.min(...list.map(startOf));
  const to = Math.max(...list.map((c) => c.at.getTime()));
  return { from, total: Math.max(to - from, 1) };
});
const ticks = computed(() => [0, 1, 2, 3].map((i) => (span.value.total * i) / 3));

const summary = computed(() => {
  const list = calls.value;
  const slowest = list.reduce<LoggedCall | null>((a, c) => (!a || c.ms > a.ms ? c : a), null);
  return {
    n: list.length,
    wall: list.length ? span.value.total : 0,
    bytes: list.reduce((s, c) => s + c.bytes, 0),
    slowest,
    errors: list.filter(isError).length,
  };
});

const nf = computed(() => new Intl.NumberFormat(locale.value, { maximumFractionDigits: 1, minimumFractionDigits: 1 }));
const dur = (ms: number) => (ms < 1000 ? `${Math.round(ms)} ms` : `${nf.value.format(ms / 1000)} s`);
const size = (b: number) => (b >= 1048576 ? `${nf.value.format(b / 1048576)} MB` : b >= 1024 ? `${Math.round(b / 1024)} kB` : `${b} B`);

/* Farbe nach Art des Aufrufs: Kopf, Bild, Kachel, Fehler, Sonstiges */
function toneOf(c: LoggedCall): string {
  if (isError(c)) return 'error';
  const r = c.reason ?? '';
  if (r.startsWith('Kopf')) return 'head';
  if ((c.contentType ?? '').startsWith('image/') || /Vorschaubild|logo/i.test(r)) return 'image';
  if (/Kachel|aufgeklappt/i.test(r)) return 'tile';
  return 'base';
}
const bar = (c: LoggedCall) => ({
  left: `${((startOf(c) - span.value.from) / span.value.total) * 100}%`,
  width: `max(2px, ${(c.ms / span.value.total) * 100}%)`,
});

const expanded = ref<number | null>(null);
const toggle = (n: number) => (expanded.value = expanded.value === n ? null : n);

/** Kennung: der erste dekodierte Teil {…} des Pfads */
const idOf = (c: LoggedCall) => /\{([^}]+)\}/.exec(c.decoded)?.[1] ?? '';
/** Ziel kurz: lange Kennungen ab ihrem letzten Pfadteil, z. B. /submodels/{…/Nameplate?itemId=181363}; der Name bleibt sichtbar */
const targetOf = (c: LoggedCall) =>
  c.decoded.replace(/\{([^}]+)\}/g, (_, id: string) => {
    const last = id.replace(/[?#].*$/, '').replace(/\/+$/, '').lastIndexOf('/');
    return id.length > 30 && last > 0 ? `{…${id.slice(last)}}` : `{${id}}`;
  });
const statusText = (c: LoggedCall) => (c.status ? String(c.status) : t('dev.calls.aborted'));
function previewOf(c: LoggedCall): string {
  if (!c.preview) return '';
  const truncated = c.preview.length >= PREVIEW_MAX && c.bytes > PREVIEW_MAX;
  if (!truncated && (c.contentType ?? '').includes('json')) {
    try {
      return JSON.stringify(JSON.parse(c.preview), null, 2);
    } catch {
      /* kein gültiges JSON: roh zeigen */
    }
  }
  return truncated ? `${c.preview}\n… ${t('dev.calls.truncated', { size: size(c.bytes) })}` : c.preview;
}

const copied = ref('');
async function copy(text: string, what: string) {
  try {
    await navigator.clipboard.writeText(text);
    copied.value = what;
    setTimeout(() => (copied.value = ''), 1500);
  } catch {
    /* Zwischenablage gesperrt: nichts tun */
  }
}

const snap = computed(() => devState.value);
const host = computed(() => {
  try {
    return snap.value ? new URL(snap.value.baseUrl).host : '';
  } catch {
    return snap.value?.baseUrl ?? '';
  }
});
const settings = computed(() => {
  const s = snap.value;
  if (!s) return [];
  return [
    [t('dev.settings.server'), s.baseUrl],
    [t('dev.settings.idDomain'), s.idDomain || t('dev.settings.ownAddress')],
    [t('dev.settings.itemId'), s.itemId],
    [t('dev.settings.shellId'), s.shellId],
    [t('dev.settings.loading'), t(`dev.loading.${s.loading}`)],
    [t('dev.settings.layout'), t(`dev.layout.${s.layout}`)],
    [t('dev.settings.header'), t(`backoffice.head.variant.${s.headerVariant}`)],
  ] as const;
});
</script>

<template>
  <div class="dev-dock" :class="{ 'is-open': open }" :data-open="open" data-test="dev-dock">
    <button
      type="button"
      class="dev-tab"
      :aria-expanded="open"
      aria-controls="dev-panel"
      :title="open ? t('dev.close') : t('dev.open')"
      data-test="dev-toggle"
      @click="togglePanel"
    >
      <svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path :d="mdiCodeBraces" fill="currentColor" /></svg>
      <span class="dev-tab__label">{{ t('dev.tabLabel') }}</span>
      <span class="dev-tab__count" :class="{ 'is-bad': summary.errors }">{{ summary.n }}</span>
    </button>
    <aside id="dev-panel" class="dev" :aria-label="t('dev.title')" :inert="!open" data-test="dev-panel">
      <header class="dev__head">
        <span class="dev__dot" />
        <strong class="dev__title">{{ t('dev.title') }}</strong>
        <button type="button" class="dev__icon" :aria-label="t('dev.close')" data-test="dev-close" @click="close">
          <svg viewBox="0 0 24 24" width="18" height="18"><path :d="mdiClose" fill="currentColor" /></svg>
        </button>
      </header>

      <dl class="dev__sum" data-test="dev-summary">
        <div>
          <dt>{{ t('dev.sum.calls') }}</dt>
          <dd>{{ summary.n }}</dd>
        </div>
        <div>
          <dt>{{ t('dev.sum.wall') }}</dt>
          <dd>{{ dur(summary.wall) }}</dd>
        </div>
        <div>
          <dt>{{ t('dev.sum.data') }}</dt>
          <dd>{{ size(summary.bytes) }}</dd>
        </div>
        <div>
          <dt>{{ t('dev.sum.slowest') }}</dt>
          <dd :title="summary.slowest?.reason">{{ summary.slowest ? dur(summary.slowest.ms) : '–' }}</dd>
        </div>
        <div>
          <dt>{{ t('dev.sum.errors') }}</dt>
          <dd :class="summary.errors ? 'is-bad' : 'is-good'">{{ summary.errors }}</dd>
        </div>
      </dl>

      <nav class="dev__tabs" role="tablist">
        <button
          v-for="k in TABS"
          :key="k"
          type="button"
          role="tab"
          :aria-selected="tab === k"
          :class="{ 'is-active': tab === k }"
          :data-test="`dev-tab-${k}`"
          @click="tab = k"
        >
          {{ t(`dev.tab.${k}`) }}
        </button>
      </nav>

      <template v-if="tab === 'calls'">
        <div class="dev__tools">
          <input v-model="search" type="search" :placeholder="t('dev.calls.search')" data-test="dev-search" />
          <label class="dev__check"><input v-model="onlyErrors" type="checkbox" data-test="dev-errors" /> {{ t('dev.calls.onlyErrors') }}</label>
          <button type="button" class="dev__ghost" @click="clearCallLog">{{ t('dev.calls.clear') }}</button>
        </div>
        <div class="dev__axis">
          <span class="dev__axis-label">{{ t('dev.calls.reasonTarget') }}</span>
          <span class="dev__axis-ticks"><span v-for="(tk, i) in ticks" :key="i">{{ dur(tk) }}</span></span>
        </div>
        <ol class="dev__list">
          <li v-for="c in shownCalls" :key="c.n" class="dev__call" :class="[`is-${toneOf(c)}`, { 'is-open': expanded === c.n }]" data-test="dev-call">
            <button type="button" class="dev__row" :aria-expanded="expanded === c.n" @click="toggle(c.n)">
              <span class="dev__label">
                <span class="dev__reason">{{ c.reason ?? t('dev.calls.noReason') }}</span>
                <span class="dev__target" :title="c.decoded">{{ targetOf(c) }}</span>
              </span>
              <span class="dev__track"><span class="dev__bar" :style="bar(c)" /></span>
              <span class="dev__ms">{{ isError(c) ? statusText(c) : dur(c.ms) }}</span>
            </button>
            <div v-if="expanded === c.n" class="dev__detail" data-test="dev-call-detail">
              <div class="dev__kv">
                <span>{{ t('dev.calls.status') }}</span>
                <span :class="isError(c) ? 'is-bad' : 'is-good'">{{ statusText(c) }}<template v-if="c.contentType"> · {{ c.contentType }}</template> · {{ size(c.bytes) }} · {{ dur(c.ms) }}</span>
              </div>
              <div class="dev__kv"><span>{{ t('dev.calls.reason') }}</span><span>{{ c.reason ?? t('dev.calls.noReason') }}</span></div>
              <div v-if="idOf(c)" class="dev__kv"><span>{{ t('dev.calls.id') }}</span><span class="dev__break">{{ idOf(c) }}</span></div>
              <div class="dev__kv"><span>URL</span><span class="dev__break dev__muted">{{ c.method }} {{ c.url }}</span></div>
              <div v-if="c.error" class="dev__kv"><span>{{ t('dev.calls.error') }}</span><span class="is-bad">{{ c.error }}</span></div>
              <pre v-if="c.preview" class="dev__pre">{{ previewOf(c) }}</pre>
              <div class="dev__actions">
                <button type="button" class="dev__ghost" data-test="dev-copy-url" @click="copy(c.url, `u${c.n}`)">{{ copied === `u${c.n}` ? t('dev.calls.copied') : t('dev.calls.copyUrl') }}</button>
                <button v-if="c.preview" type="button" class="dev__ghost" @click="copy(c.preview, `r${c.n}`)">{{ copied === `r${c.n}` ? t('dev.calls.copied') : t('dev.calls.copyResponse') }}</button>
              </div>
            </div>
          </li>
          <li v-if="!shownCalls.length" class="dev__empty">{{ calls.length ? t('dev.calls.noMatch') : t('dev.calls.empty') }}</li>
        </ol>
      </template>

      <div v-else-if="tab === 'submodels'" class="dev__scroll">
        <p v-if="!snap" class="dev__empty">{{ t('dev.submodels.none') }}</p>
        <ul v-else class="dev__sms">
          <li v-for="s in snap.submodels" :key="s.id" class="dev__sm" data-test="dev-submodel">
            <div class="dev__sm-head">
              <span class="dev__state" :class="`is-${s.state}`" />
              <strong>{{ s.name }}</strong>
              <span v-if="s.kind" class="dev__tag">{{ t(`dev.kind.${s.kind}`) }}</span>
              <span class="dev__sm-state">{{ t(`dev.state.${s.state}`) }}</span>
            </div>
            <div class="dev__kv"><span>semanticId</span><span class="dev__break dev__muted">{{ s.semanticId || t('dev.submodels.noSemanticId') }}</span></div>
            <div class="dev__kv">
              <span>{{ t('dev.submodels.header') }}</span>
              <span>{{ s.headerUses.length ? s.headerUses.join(', ') : t('dev.submodels.notHeader') }}</span>
            </div>
            <div v-if="s.error" class="dev__kv"><span>{{ t('dev.calls.error') }}</span><span class="is-bad">{{ s.error }}</span></div>
          </li>
        </ul>
      </div>

      <div v-else class="dev__scroll">
        <p v-if="!snap" class="dev__empty">{{ t('dev.submodels.none') }}</p>
        <div v-for="[k, v] in settings" v-else :key="k" class="dev__kv dev__kv--wide"><span>{{ k }}</span><span class="dev__break">{{ v }}</span></div>
      </div>

      <footer v-if="snap" class="dev__foot">
        <span>{{ t('dev.settings.loading') }}: {{ t(`dev.loading.${snap.loading}`) }}</span>
        <span>{{ t('dev.settings.server') }}: {{ host }}</span>
      </footer>
    </aside>
  </div>
</template>

<style scoped>
.dev-dock {
  --dev-w: min(560px, calc(100vw - 72px));
  position: fixed;
  top: 12px;
  right: 12px;
  bottom: 12px;
  z-index: 3000;
  width: var(--dev-w);
  transform: translateX(calc(100% + 12px));
  transition: transform 0.32s cubic-bezier(0.2, 0.8, 0.2, 1);
}
.dev-dock.is-open {
  transform: none;
}
/* geschlossen kein Schatten, sonst schimmert er am Rand ins Bild */
.dev-dock:not(.is-open) .dev {
  box-shadow: none;
}
@media (prefers-reduced-motion: reduce) {
  .dev-dock {
    transition: none;
  }
}
.dev-tab {
  position: absolute;
  top: 50%;
  left: -44px;
  transform: translateY(-50%);
  width: 44px;
  padding: 14px 0 12px;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 10px;
  border: 0;
  border-radius: 10px 0 0 10px;
  background: #1b1d26;
  color: #e3e4e7;
  box-shadow: -8px 8px 24px rgba(27, 29, 38, 0.25);
  cursor: pointer;
  font: 600 12px/1 Raleway, system-ui, sans-serif;
}
.dev-tab:hover,
.dev-tab:focus-visible {
  color: #fff;
  background: #262935;
}
.dev-tab:focus-visible {
  outline: 2px solid #00a587;
  outline-offset: 2px;
}
.dev-tab__label {
  writing-mode: vertical-rl;
  transform: rotate(180deg);
  letter-spacing: 0.08em;
}
.dev-tab__count {
  min-width: 24px;
  padding: 3px 6px;
  border-radius: 999px;
  background: rgba(0, 165, 135, 0.22);
  color: #4cc3ab;
  font-size: 11px;
  text-align: center;
}
.dev-tab__count.is-bad {
  background: rgba(255, 138, 128, 0.2);
  color: #ff8a80;
}
.dev {
  --ink: #1b1d26;
  --line: rgba(255, 255, 255, 0.1);
  --mute: #82848f;
  --soft: #aaacb5;
  height: 100%;
  display: flex;
  flex-direction: column;
  background: var(--ink);
  color: #e3e4e7;
  font: 13px/1.45 Raleway, system-ui, sans-serif;
  box-shadow: 0 24px 64px rgba(27, 29, 38, 0.45);
}
.dev__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 14px 18px;
  border-bottom: 1px solid var(--line);
}
.dev__dot {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: #00a587;
}
.dev__title {
  flex: 1;
  font-size: 15px;
  color: #fff;
}
.dev__icon {
  width: 34px;
  height: 34px;
  display: grid;
  place-items: center;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: transparent;
  color: #e3e4e7;
  cursor: pointer;
}
.dev__icon:hover {
  background: rgba(255, 255, 255, 0.1);
}
.dev__sum {
  display: grid;
  grid-template-columns: repeat(5, minmax(0, 1fr));
  margin: 0;
  border-bottom: 1px solid var(--line);
}
.dev__sum div {
  padding: 10px 14px;
  min-width: 0;
}
.dev__sum dt {
  color: var(--mute);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dev__sum dd {
  margin: 2px 0 0;
  font-size: 18px;
  font-weight: 700;
  color: #fff;
  white-space: nowrap;
}
.is-good {
  color: #4cc3ab !important;
}
.is-bad {
  color: #ff8a80 !important;
}
.dev__tabs {
  display: flex;
  gap: 4px;
  padding: 10px 14px;
  border-bottom: 1px solid var(--line);
}
.dev__tabs button {
  padding: 6px 12px;
  border: 0;
  border-radius: 999px;
  background: transparent;
  color: var(--soft);
  font: inherit;
  font-weight: 600;
  cursor: pointer;
}
.dev__tabs button.is-active {
  background: rgba(255, 255, 255, 0.1);
  color: #fff;
}
.dev__tools {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 18px 4px;
}
.dev__tools input[type='search'] {
  flex: 1;
  min-width: 0;
  height: 30px;
  padding: 0 10px;
  border: 1px solid rgba(255, 255, 255, 0.14);
  border-radius: 999px;
  background: #101219;
  color: #e3e4e7;
  font: inherit;
  font-size: 12px;
}
.dev__check {
  display: flex;
  align-items: center;
  gap: 6px;
  color: var(--soft);
  font-size: 12px;
  white-space: nowrap;
}
.dev__ghost {
  height: 28px;
  padding: 0 12px;
  border: 1px solid rgba(255, 255, 255, 0.18);
  border-radius: 999px;
  background: transparent;
  color: #e3e4e7;
  font: inherit;
  font-size: 11px;
  cursor: pointer;
  white-space: nowrap;
}
.dev__ghost:hover {
  background: rgba(255, 255, 255, 0.08);
}
.dev__axis,
.dev__row {
  display: grid;
  grid-template-columns: 200px minmax(0, 1fr) 64px;
  gap: 10px;
  align-items: center;
}
.dev__axis {
  padding: 8px 18px;
  color: var(--mute);
  font: 11px/1 'JetBrains Mono', ui-monospace, monospace;
}
.dev__axis-ticks {
  grid-column: 2 / 4;
  display: flex;
  white-space: nowrap;
  justify-content: space-between;
  padding-right: 74px;
}
.dev__list {
  flex: 1;
  overflow: auto;
  margin: 0;
  padding: 0 0 8px;
  list-style: none;
  font: 12px/1.4 'JetBrains Mono', ui-monospace, monospace;
}
.dev__row {
  width: 100%;
  padding: 6px 18px;
  border: 0;
  border-left: 2px solid transparent;
  background: transparent;
  color: inherit;
  font: inherit;
  text-align: left;
  cursor: pointer;
}
.dev__row:hover {
  background: rgba(255, 255, 255, 0.04);
}
.dev__call.is-open .dev__row {
  background: rgba(0, 165, 135, 0.12);
  border-left-color: #00a587;
}
.dev__label {
  display: flex;
  flex-direction: column;
  min-width: 0;
}
.dev__reason {
  color: var(--soft);
  font-size: 11px;
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dev__target {
  white-space: nowrap;
  overflow: hidden;
  text-overflow: ellipsis;
}
.dev__track {
  position: relative;
  height: 10px;
}
.dev__bar {
  position: absolute;
  top: 0;
  height: 10px;
  background: #4cc3ab;
}
.is-head .dev__bar {
  background: #00a587;
}
.is-image .dev__bar {
  background: #5a8dd0;
}
.is-tile .dev__bar {
  background: #c08be4;
}
.is-error .dev__bar {
  background: #ff8a80;
}
.is-error .dev__ms {
  color: #ff8a80;
}
.dev__ms {
  text-align: right;
  white-space: nowrap;
}
.dev__detail {
  margin: 0 18px 8px;
  padding: 12px 14px;
  background: #101219;
  border: 1px solid rgba(255, 255, 255, 0.08);
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.dev__kv {
  display: grid;
  grid-template-columns: 96px minmax(0, 1fr);
  gap: 10px;
  font-size: 12px;
}
.dev__kv > span:first-child {
  color: var(--mute);
}
.dev__kv--wide {
  grid-template-columns: 140px minmax(0, 1fr);
  padding: 8px 18px;
  border-bottom: 1px solid var(--line);
}
.dev__break {
  word-break: break-all;
}
.dev__muted {
  color: var(--soft);
}
.dev__pre {
  margin: 6px 0 0;
  padding: 10px;
  max-height: 280px;
  overflow: auto;
  background: var(--ink);
  color: #cbccd2;
  font: 11px/1.5 'JetBrains Mono', ui-monospace, monospace;
  white-space: pre-wrap;
  word-break: break-all;
}
.dev__actions {
  display: flex;
  gap: 8px;
  margin-top: 4px;
}
.dev__empty {
  padding: 24px 18px;
  color: var(--mute);
  list-style: none;
}
.dev__scroll {
  flex: 1;
  overflow: auto;
}
.dev__sms {
  margin: 0;
  padding: 8px 0;
  list-style: none;
}
.dev__sm {
  display: flex;
  flex-direction: column;
  gap: 4px;
  padding: 10px 18px;
  border-bottom: 1px solid var(--line);
}
.dev__sm-head {
  display: flex;
  align-items: center;
  gap: 8px;
}
.dev__sm-head strong {
  color: #fff;
}
.dev__sm-state {
  margin-left: auto;
  color: var(--soft);
  font-size: 12px;
}
.dev__tag {
  padding: 1px 8px;
  border-radius: 999px;
  background: rgba(0, 165, 135, 0.18);
  color: #4cc3ab;
  font-size: 11px;
}
.dev__state {
  width: 8px;
  height: 8px;
  border-radius: 50%;
  background: var(--mute);
}
.dev__state.is-loading {
  background: #f5c26b;
}
.dev__state.is-loaded {
  background: #4cc3ab;
}
.dev__state.is-error {
  background: #ff8a80;
}
.dev__foot {
  display: flex;
  gap: 14px;
  padding: 10px 18px;
  border-top: 1px solid var(--line);
  color: var(--mute);
  font: 11px/1.3 'JetBrains Mono', ui-monospace, monospace;
  white-space: nowrap;
  overflow: hidden;
}
@media (max-width: 600px) {
  /* unten statt mittig und nur mit Symbol: verdeckt sonst QR-Code und Pfeile */
  .dev-tab {
    top: auto;
    bottom: 12px;
    left: -36px;
    width: 36px;
    transform: none;
  }
  .dev-tab__label {
    position: absolute;
    width: 1px;
    height: 1px;
    overflow: hidden;
    clip-path: inset(50%);
  }
  .dev__sum {
    grid-template-columns: repeat(3, minmax(0, 1fr));
  }
  .dev__axis,
  .dev__row {
    grid-template-columns: 120px minmax(0, 1fr) 56px;
  }
  /* schmal: nur Anfang und Ende der Zeitachse */
  .dev__axis-ticks span:nth-child(2),
  .dev__axis-ticks span:nth-child(3) {
    display: none;
  }
  .dev__axis-ticks {
    padding-right: 66px;
  }
}
</style>
