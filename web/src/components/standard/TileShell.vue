<script setup lang="ts">
/**
 * Hülle jeder Kachel der Business-Ansicht, in zwei Darstellungen:
 * list  = Akkordeon, Kopf als Knopf zum Auf- und Zuklappen;
 * tiles = geschlossen kompakte Rasterkachel (Symbol, Titel, „+“), geöffnet über die volle Zeile.
 * Der Kopf zeigt Symbol und Titel, dazu nur Ladezustände (noch nicht geladen, wird geladen, nicht verfügbar).
 * Der Inhalt wird erst beim ersten Öffnen gebaut und bleibt danach stehen.
 * Container „tile“: Varianten passen sich der Breite der Kachel an, nicht dem Fenster (Vorschau im Backoffice).
 */
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiAlertCircleOutline, mdiCardTextOutline, mdiFileTreeOutline, mdiPlus } from '@mdi/js';
import { provideTileVisible, useReveal } from '../../composables/useMotion';
import SubmodelTree from './SubmodelTree.vue';
import type { DataNode } from '../../domain/dataTree';

const props = withDefaults(
  defineProps<{
    title: string;
    /** SVG-Pfad (MDI) des Symbols aus der Symbolzuordnung */
    icon?: string;
    state?: 'idle' | 'loading' | 'error' | 'ready';
    error?: string;
    /** Spezialkachel: Akzentlinie in Primärfarbe */
    special?: boolean;
    layout?: 'list' | 'tiles';
    /** Position in der Liste, für das gestaffelte Einblenden */
    index?: number;
    /** Spezialkachel: vollständiger Baum des Teilmodells; zeigt im Kopf den Umschalter Übersicht/Alle Daten */
    allData?: DataNode[];
  }>(),
  { state: 'ready', index: 0, layout: 'list' },
);
const open = defineModel<boolean>('open', { default: true });
const emit = defineEmits<{ retry: [] }>();
const { t } = useI18n();

const root = ref<HTMLElement | null>(null);
const revealed = useReveal(root);
const bodyId = useId();
const everOpen = ref(open.value);
watch(open, (o) => {
  if (o) everOpen.value = true;
});
const visible = computed(() => revealed.value && open.value && props.state === 'ready');
// Bauteile im Inhalt (CountUp) lesen es per inject
provideTileVisible(visible);
const delay = computed(() => `${Math.min(props.index, 6) * 70}ms`);
const compact = computed(() => props.layout === 'tiles' && !open.value);
const VIEW_MODES = [
  { key: 'overview', label: 'standard.allData.overview', icon: mdiCardTextOutline },
  { key: 'all', label: 'standard.allData.all', icon: mdiFileTreeOutline },
] as const;
/** Darstellung der Spezialkachel, je Kachel in der Sitzung */
const mode = ref<(typeof VIEW_MODES)[number]['key']>('overview');
const hasSwitch = computed(() => !!props.allData?.length && open.value && props.state === 'ready');
const status = computed(() => (props.state === 'idle' ? t('standard.tile.notLoaded') : props.state === 'error' ? t('standard.tile.unavailable') : undefined));
</script>

<template>
  <article
    ref="root"
    class="tile ts"
    :class="[`is-${layout}`, { 'is-open': open, 'is-compact': compact, 'is-special': special, 'is-revealed': revealed }]"
    :style="{ '--ts-delay': delay }"
    :data-state="state"
    :aria-busy="state === 'loading' || undefined"
  >
    <!-- Rasterkachel, geschlossen -->
    <h3 v-if="compact" class="ts__h">
      <button type="button" class="ts__card" :aria-expanded="false" :aria-controls="bodyId" data-test="tile-toggle" @click="open = true">
        <span class="ts__card-top">
          <span v-if="icon" class="ts__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg></span>
          <span class="ts__plus" aria-hidden="true"><svg viewBox="0 0 24 24"><path :d="mdiPlus" /></svg></span>
        </span>
        <span class="ts__card-text">
          <span class="ts__title">{{ title }}</span>
          <span v-if="state === 'loading'" class="ts__state is-loading"><span class="ts__spin" />{{ t('standard.tile.loading') }}</span>
          <span v-else-if="state === 'error'" class="ts__state is-error">{{ status }}</span>
        </span>
      </button>
    </h3>

    <!-- Kopf der Liste und der geöffneten Rasterkachel -->
    <h3 v-else class="ts__h">
      <!-- Die ganze Zeile klappt auf und zu; der Umschalter liegt daneben, nicht im Knopf (keine verschachtelten Knöpfe) -->
      <span class="ts__headrow" @click="open = !open">
        <button type="button" class="ts__head" :aria-expanded="open" :aria-controls="bodyId" data-test="tile-toggle">
          <span v-if="icon" class="ts__icon"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="icon" /></svg></span>
          <span class="ts__text">
            <span class="ts__title">{{ title }}</span>
          </span>
          <span v-if="state === 'loading'" class="ts__state is-loading"><span class="ts__spin" />{{ t('standard.tile.loading') }}</span>
          <span v-else-if="state === 'error'" class="ts__state is-error">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiAlertCircleOutline" /></svg>{{ status }}
          </span>
          <!-- nicht geladen: ausgegraut statt Text, der Text nur für Screenreader -->
          <span v-else-if="state === 'idle'" class="sr">{{ status }}</span>
          <slot name="end" />
          <span v-if="layout === 'tiles'" class="ts__close">{{ t('standard.tile.close') }}</span>
        </button>
        <span v-if="hasSwitch" class="ts__view" role="group" :aria-label="t('standard.allData.label')" data-test="tile-view" @click.stop>
          <button
            v-for="m in VIEW_MODES"
            :key="m.key"
            type="button"
            :aria-pressed="mode === m.key"
            :aria-label="t(m.label)"
            :title="t(m.label)"
            :data-mode="m.key"
            @click="mode = m.key"
          >
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="m.icon" /></svg>
            <span class="ts__view-text">{{ t(m.label) }}</span>
          </button>
        </span>
        <span class="ts__chev" aria-hidden="true" />
      </span>
    </h3>

    <div :id="bodyId" class="ts__body" :inert="!open || undefined">
      <div class="ts__clip">
        <div class="ts__inner">
          <div v-if="state === 'loading'" class="ts__skeleton" aria-hidden="true">
            <div v-for="n in 6" :key="n"><span class="av-sk" :style="{ width: `${30 + ((n * 17) % 30)}%` }" /><span class="av-sk" :style="{ width: `${50 + ((n * 13) % 35)}%` }" /></div>
          </div>
          <div v-else-if="state === 'error'" class="ts__failed">
            <p>{{ t('standard.tile.failed') }}<span v-if="error" class="ts__detail"> {{ error }}</span></p>
            <button type="button" class="av-pill is-ghost" data-test="tile-retry" @click="emit('retry')">{{ t('common.retry') }}</button>
          </div>
          <template v-else-if="everOpen && state === 'ready'">
            <!-- Übersicht bleibt beim Wechsel stehen (kein neues Einblenden); Alle Daten erst bei Bedarf -->
            <div v-show="mode === 'overview'" class="ts__overview"><slot :visible="visible" /></div>
            <div v-if="hasSwitch && mode === 'all'" class="ts__all" data-test="tile-all-data"><SubmodelTree :nodes="allData!" /></div>
          </template>
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.ts {
  container: tile / inline-size;
  position: relative;
  min-width: 0;
  overflow: hidden;
  /* Einblenden beim Scrollen (Rückfall nach 600 ms in useReveal) */
  opacity: 0;
  translate: 0 20px;
  transition:
    opacity 480ms var(--av-ease) var(--ts-delay),
    translate 480ms var(--av-ease) var(--ts-delay),
    transform 240ms var(--av-ease),
    box-shadow 240ms var(--av-ease),
    background 160ms var(--av-ease);
}
.ts.is-revealed {
  opacity: 1;
  translate: 0 0;
}
.ts.is-open {
  box-shadow: 0 8px 24px rgba(27, 29, 38, 0.1);
}
.ts.is-tiles.is-open {
  grid-column: 1 / -1;
}
/* Akzentlinie geöffneter Spezialkacheln */
.ts.is-special::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 2px;
  background: var(--av-primary);
  transform: scaleX(0);
  transform-origin: left;
  transition: transform 600ms var(--av-ease) 120ms;
  z-index: 1;
}
.ts.is-special.is-open::before {
  transform: scaleX(1);
}

.ts__h {
  margin: 0;
  font: inherit;
}

/* Noch nicht geladen (Laden bei Bedarf): ausgegraut; Zeigen oder Fokus holt die Farbe zurück, ein Klick lädt */
.ts[data-state='idle']:not(:hover):not(:focus-within) {
  background: #f7f7f8;
  box-shadow: none;
}
.ts[data-state='idle']:not(:hover):not(:focus-within) .ts__icon {
  background: #ebecee;
}
.ts[data-state='idle']:not(:hover):not(:focus-within) .ts__icon svg {
  fill: #9a9ca3;
}
.ts[data-state='idle']:not(:hover):not(:focus-within) .ts__title {
  color: var(--av-muted);
  opacity: 0.75;
}
.ts__icon,
.ts__icon svg,
.ts__title {
  transition:
    background 160ms var(--av-ease),
    fill 160ms var(--av-ease),
    color 160ms var(--av-ease),
    opacity 160ms var(--av-ease);
}
.ts__icon {
  flex: 0 0 auto;
  width: 48px;
  height: 48px;
  border-radius: 4px;
  background: var(--av-primary-tint);
  display: flex;
  align-items: center;
  justify-content: center;
}
.ts__icon svg {
  width: 26px;
  height: 26px;
  fill: var(--av-link);
}
.ts__title {
  font-family: var(--av-font-heading);
  font-size: 20px;
  font-weight: var(--av-heading-weight);
  line-height: 1.25;
  color: var(--av-text);
  overflow-wrap: anywhere;
}

/* Liste und geöffnete Kachel */
.ts__headrow {
  display: flex;
  align-items: center;
  gap: 12px;
  padding-right: 32px;
  cursor: pointer;
}
.ts__head {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 20px 0 20px 32px;
}
.ts__head:focus-visible,
.ts__card:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: -4px;
}
.ts__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ts__state,
.ts__close {
  flex: 0 0 auto;
  font-size: 13px;
  white-space: nowrap;
}
.ts__state {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  color: var(--av-muted);
}
.ts__state.is-loading {
  color: var(--av-link);
}
.ts__state.is-error {
  color: #c93c3c;
}
.ts__state svg {
  width: 16px;
  height: 16px;
  fill: currentColor;
}
.ts__spin {
  width: 13px;
  height: 13px;
  border: 2px solid var(--av-primary-tint);
  border-top-color: var(--av-primary);
  border-radius: 50%;
  animation: ts-spin 0.9s linear infinite;
}
@keyframes ts-spin {
  to {
    rotate: 360deg;
  }
}
.ts__close {
  color: var(--av-muted);
}
.ts__chev {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: var(--av-button-radius);
  position: relative;
  transition: background 160ms var(--av-ease);
}
.ts__chev::after {
  content: '';
  position: absolute;
  left: 50%;
  top: 50%;
  width: 9px;
  height: 9px;
  border-right: 2px solid var(--av-text);
  border-bottom: 2px solid var(--av-text);
  transform: translate(-50%, -70%) rotate(45deg);
  transition: transform 320ms var(--av-ease);
}
.ts.is-open .ts__chev::after {
  transform: translate(-50%, -30%) rotate(-135deg);
}
/* Umschalter Übersicht / Alle Daten, angelehnt an Kacheln/Liste in der Ansicht */
.ts__view {
  flex: 0 0 auto;
  display: inline-flex;
  gap: 2px;
  padding: 3px;
  background: #efefef;
  border-radius: var(--av-button-radius);
  cursor: default;
}
.ts__view button {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  height: 30px;
  padding: 0 12px;
  display: inline-flex;
  align-items: center;
  gap: 6px;
  border-radius: var(--av-button-radius);
  font-size: 13px;
  font-weight: 600;
  color: var(--av-muted);
  white-space: nowrap;
  transition:
    background 160ms var(--av-ease),
    color 160ms var(--av-ease);
}
.ts__view button:hover {
  color: var(--av-text);
}
.ts__view button[aria-pressed='true'] {
  background: var(--av-text);
  color: #ffffff;
}
.ts__view button:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}
.ts__view svg {
  width: 16px;
  height: 16px;
  fill: currentColor;
}
.ts__overview {
  display: contents;
}
.ts__all {
  border-top: 1px solid var(--av-line);
  padding-top: 4px;
}
.ts__headrow:hover .ts__chev {
  background: var(--av-primary-tint);
}

/* Rasterkachel geschlossen */
.ts.is-compact:hover {
  transform: translateY(-2px);
  box-shadow: 0 8px 24px rgba(27, 29, 38, 0.1);
}
.ts__card {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  width: 100%;
  min-height: 200px;
  padding: 24px;
  display: flex;
  flex-direction: column;
  gap: 18px;
}
.ts__card-top {
  display: flex;
  justify-content: space-between;
  align-items: flex-start;
}
.ts__plus {
  width: 40px;
  height: 40px;
  border-radius: var(--av-button-radius);
  border: 1px solid var(--av-line-strong);
  display: flex;
  align-items: center;
  justify-content: center;
  transition:
    background 160ms var(--av-ease),
    border-color 160ms var(--av-ease);
}
.ts__plus svg {
  width: 22px;
  height: 22px;
  fill: var(--av-text);
}
.ts__card:hover .ts__plus {
  background: var(--av-primary);
  border-color: var(--av-primary);
}
.ts__card:hover .ts__plus svg {
  fill: var(--av-on-primary);
}
.ts__card-text {
  margin-top: auto;
  display: flex;
  flex-direction: column;
  gap: 4px;
}
.ts.is-compact .ts__body {
  display: none;
}

/* Auf- und Zuklappen über die Zeilenhöhe: 0fr → 1fr */
.ts__body {
  display: grid;
  grid-template-rows: 0fr;
  transition: grid-template-rows 380ms var(--av-ease);
}
.ts.is-open .ts__body {
  grid-template-rows: 1fr;
}
.ts__clip {
  min-height: 0;
  overflow: hidden;
}
.ts__inner {
  padding: 0 32px 32px;
  display: flex;
  flex-direction: column;
  gap: 24px;
  opacity: 0;
  transition: opacity 240ms var(--av-ease);
}
.ts.is-open .ts__inner {
  opacity: 1;
  transition-delay: 120ms;
}
.ts__skeleton {
  display: grid;
  grid-template-columns: repeat(3, minmax(0, 1fr));
  gap: 18px 32px;
  padding-top: 20px;
  border-top: 1px solid var(--av-line);
}
.ts__skeleton > div {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ts__skeleton .av-sk:first-child {
  height: 12px;
}
.ts__skeleton .av-sk:last-child {
  height: 18px;
}
.ts__failed {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 20px;
  padding-top: 20px;
  border-top: 1px solid var(--av-line);
}
.ts__failed p {
  margin: 0;
  flex: 1 1 280px;
  font-size: 15px;
}
.ts__detail {
  color: var(--av-muted);
  font-size: 13px;
}

@container tile (max-width: 600px) {
  .ts__headrow {
    padding-right: 20px;
    gap: 8px;
  }
  .ts__head {
    padding: 16px 0 16px 20px;
    gap: 12px;
  }
  /* schmal: nur Symbole, Beschriftung als aria-label und title */
  .ts__view-text {
    display: none;
  }
  .ts__view button {
    padding: 0 10px;
  }
  .ts__icon {
    width: 40px;
    height: 40px;
  }
  .ts__icon svg {
    width: 22px;
    height: 22px;
  }
  .ts__title {
    font-size: 17px;
  }
  .ts__close {
    display: none;
  }
  .ts__inner {
    padding: 0 20px 22px;
    gap: 16px;
  }
  .ts__card {
    min-height: 0;
    padding: 16px;
    flex-direction: row;
    align-items: center;
    gap: 12px;
  }
  .ts__card-top {
    display: contents;
  }
  .ts__card-text {
    margin: 0;
    flex: 1;
    order: 1;
  }
  .ts__plus {
    order: 2;
  }
  .ts__skeleton {
    grid-template-columns: repeat(2, minmax(0, 1fr));
  }
}

@media (prefers-reduced-motion: reduce) {
  .ts,
  .ts.is-special::before,
  .ts__body,
  .ts__inner,
  .ts__chev::after,
  .ts__icon,
  .ts__icon svg,
  .ts__title,
  .ts__view button {
    transition: none;
  }
  .ts {
    translate: none;
  }
  .ts__spin {
    animation: none;
  }
}
</style>
