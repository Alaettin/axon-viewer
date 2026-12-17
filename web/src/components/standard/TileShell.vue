<script setup lang="ts">
/**
 * Hülle jeder Kachel der Business-Ansicht: Kopf als Knopf zum Auf- und Zuklappen,
 * Inhalt mit weichem Höhenübergang, Einblenden beim Scrollen, Lade- und Fehlerzustand.
 * Der Inhalt wird erst beim ersten Aufklappen gebaut und bleibt danach stehen.
 */
import { computed, ref, useId, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { provideTileVisible, useReveal } from '../../composables/useMotion';

const props = withDefaults(
  defineProps<{
    title: string;
    sub?: string;
    icon?: string;
    tone?: 'blue' | 'green' | 'violet';
    /** Kurzwert rechts im Kopf, z. B. „12 Dokumente“ */
    summary?: string;
    state?: 'idle' | 'loading' | 'error' | 'ready';
    error?: string;
    /** Spezialkachel: Akzentlinie in Primärfarbe */
    special?: boolean;
    /** Kachel auf der Hero-Fläche (CO₂) */
    inverse?: boolean;
    /** Position in der Liste, für das gestaffelte Einblenden */
    index?: number;
  }>(),
  { state: 'ready', index: 0, tone: 'green' },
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
// Bauteile im Inhalt (CountUp) lesen es per inject, die Kachel selbst über die Slot-Eigenschaft `visible`
provideTileVisible(visible);
const delay = computed(() => `${Math.min(props.index, 6) * 70}ms`);
</script>

<template>
  <article
    ref="root"
    class="tile ts"
    :class="{ 'is-open': open, 'is-special': special, 'is-inverse': inverse, 'is-revealed': revealed }"
    :style="{ '--ts-delay': delay }"
    :data-state="state"
  >
    <h3 class="ts__h">
      <button type="button" class="ts__head" :aria-expanded="open" :aria-controls="bodyId" data-test="tile-toggle" @click="open = !open">
        <span v-if="icon" class="icon-tile" :class="`is-${tone}`"><img :src="icon" alt="" /></span>
        <span class="ts__text">
          <span class="ts__title">{{ title }}</span>
          <span v-if="sub" class="ts__sub">{{ sub }}</span>
        </span>
        <span v-if="state === 'loading'" class="ts__status">
          <v-progress-circular indeterminate size="18" width="2" />
          <span class="sr">{{ t('common.loading') }}</span>
        </span>
        <span v-else-if="summary" class="ts__summary">{{ summary }}</span>
        <slot name="end" />
        <span class="ts__chev" aria-hidden="true" />
      </button>
    </h3>
    <div :id="bodyId" class="ts__body" :inert="!open || undefined">
      <div class="ts__clip">
        <div class="ts__inner">
          <p v-if="state === 'loading'" class="ts__note">{{ t('standard.tile.loading') }}</p>
          <div v-else-if="state === 'error'" class="ts__note is-error">
            <span>{{ t('standard.tile.failed', { detail: error ?? '' }) }}</span>
            <button type="button" class="ts__retry" @click="emit('retry')">{{ t('common.retry') }}</button>
          </div>
          <slot v-else-if="everOpen && state === 'ready'" :visible="visible" />
        </div>
      </div>
    </div>
  </article>
</template>

<style scoped>
.ts {
  position: relative;
  min-width: 0;
  overflow: hidden;
  /* Einblenden beim Scrollen */
  opacity: 0;
  translate: 0 28px;
  transition:
    opacity 560ms var(--av-ease) var(--ts-delay),
    translate 560ms var(--av-ease) var(--ts-delay),
    transform 240ms var(--av-ease),
    box-shadow 240ms var(--av-ease);
}
.ts.is-revealed {
  opacity: 1;
  translate: 0 0;
}
/* Akzentlinie: wächst beim Einblenden, wird beim Überfahren kräftiger */
.ts.is-special::before {
  content: '';
  position: absolute;
  inset: 0 0 auto 0;
  height: 3px;
  background: var(--av-primary);
  transform: scaleX(0);
  transform-origin: left;
  transition:
    transform 700ms var(--av-ease) calc(var(--ts-delay) + 200ms),
    height 200ms var(--av-ease);
}
.ts.is-special.is-revealed::before {
  transform: scaleX(1);
}
.ts.is-special:hover::before {
  height: 5px;
}
.ts:hover {
  box-shadow: 0 14px 36px rgba(27, 29, 38, 0.12);
}
.ts.is-inverse {
  --av-text: var(--av-on-hero);
  --av-muted: color-mix(in srgb, var(--av-on-hero) 78%, transparent);
  --av-line: color-mix(in srgb, var(--av-on-hero) 24%, transparent);
  --av-line-strong: color-mix(in srgb, var(--av-on-hero) 40%, transparent);
  --av-link: var(--av-on-hero);
  --av-link-hover: var(--av-on-hero);
  background: var(--av-hero);
  color: var(--av-on-hero);
}
.ts.is-inverse.is-special::before {
  background: color-mix(in srgb, var(--av-primary) 80%, var(--av-on-hero));
}

.ts__h {
  margin: 0;
  font: inherit;
}
.ts__head {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  width: 100%;
  display: flex;
  align-items: center;
  gap: 16px;
  padding: 24px 32px;
}
.ts__head:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: -4px;
}
.ts.is-inverse .ts__head:focus-visible {
  outline-color: var(--av-on-hero);
}
.ts__text {
  flex: 1 1 auto;
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.ts__title {
  font-family: var(--av-font-heading);
  font-size: 22px;
  font-weight: var(--av-heading-weight);
  line-height: 1.2;
  color: var(--av-text);
  overflow-wrap: anywhere;
}
.ts__sub {
  font-size: calc(var(--av-base-size) - 2px);
  color: var(--av-muted);
}
.ts__summary {
  flex: 0 0 auto;
  font-size: 13px;
  font-weight: 600;
  padding: 5px 12px;
  border-radius: 999px;
  background: var(--av-primary-tint);
  color: var(--av-text);
  white-space: nowrap;
}
.ts.is-inverse .ts__summary {
  background: color-mix(in srgb, var(--av-on-hero) 16%, transparent);
}
.ts__status {
  flex: 0 0 auto;
  display: inline-flex;
  color: var(--av-primary);
}
.ts__chev {
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  border-radius: 999px;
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
.ts__head:hover .ts__chev {
  background: var(--av-primary-tint);
}
.ts.is-inverse .ts__head:hover .ts__chev {
  background: color-mix(in srgb, var(--av-on-hero) 14%, transparent);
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
.ts__note {
  margin: 0;
  font-size: 14px;
  color: var(--av-muted);
  display: flex;
  align-items: center;
  gap: 12px;
  flex-wrap: wrap;
}
.ts__note.is-error {
  color: #c93c3c;
}
.ts__retry {
  all: unset;
  cursor: pointer;
  font-weight: 600;
  color: var(--av-link);
}
.ts__retry:focus-visible {
  outline: 2px solid var(--av-hero);
  outline-offset: 2px;
}

@media (max-width: 759px) {
  .ts__head {
    padding: 18px 20px;
    gap: 12px;
  }
  .ts__title {
    font-size: 18px;
  }
  .ts__sub {
    font-size: 13px;
  }
  .ts__summary {
    display: none;
  }
  .ts__inner {
    padding: 0 20px 22px;
    gap: 16px;
  }
}

@media (prefers-reduced-motion: reduce) {
  .ts,
  .ts.is-special::before,
  .ts__body,
  .ts__inner,
  .ts__chev::after {
    transition: none;
  }
  .ts {
    translate: none;
  }
}
</style>
