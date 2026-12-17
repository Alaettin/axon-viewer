<script setup lang="ts">
/**
 * Bühne für Vorschauen im Backoffice: zeichnet den Inhalt in echter Breite (Desktop 1280, Mobil 390)
 * mit dem Branding des Entwurfs und verkleinert ihn per transform auf die verfügbare Breite.
 * Inhalt ist inert: Vorschau, keine Bedienung.
 */
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue';
import { brandingCssVars, brandingWeights, type Branding } from '@axon-viewer/shared';
import { ensureFontLoaded } from '../../composables/useBranding';

const props = withDefaults(defineProps<{ branding: Branding; device: 'desktop' | 'mobile'; padded?: boolean }>(), { padded: false });

watchEffect(() => {
  for (const [font, weights] of Object.entries(brandingWeights(props.branding))) ensureFontLoaded(font, weights);
});
const vars = computed(() => brandingCssVars(props.branding));

const WIDTH = { desktop: 1280, mobile: 390 } as const;
const stage = ref<HTMLElement | null>(null);
const frame = ref<HTMLElement | null>(null);
const stageWidth = ref(0);
const frameHeight = ref(0);
let ro: ResizeObserver | null = null;
onMounted(() => {
  ro = new ResizeObserver(() => {
    stageWidth.value = stage.value?.clientWidth ?? 0;
    frameHeight.value = frame.value?.offsetHeight ?? 0;
  });
  if (stage.value) ro.observe(stage.value);
  if (frame.value) ro.observe(frame.value);
});
onBeforeUnmount(() => ro?.disconnect());
const width = computed(() => WIDTH[props.device]);
const scale = computed(() => (stageWidth.value ? Math.min(1, (stageWidth.value - 48) / width.value) : 1));
</script>

<template>
  <div ref="stage" class="pf">
    <div class="pf__box" :style="{ width: `${width * scale}px`, height: `${frameHeight * scale}px` }">
      <div ref="frame" class="pf__frame av-themed" :class="{ 'is-padded': padded, 'is-mobile': device === 'mobile' }" :style="{ ...vars, width: `${width}px`, transform: `scale(${scale})` }" inert>
        <slot />
      </div>
    </div>
  </div>
</template>

<style scoped>
.pf {
  background: #d5d6db;
  padding: 24px;
  display: flex;
  justify-content: center;
  overflow: hidden;
}
.pf__box {
  position: relative;
  box-shadow: 0 18px 48px rgba(27, 29, 38, 0.13);
}
.pf__frame {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: top left;
  background: var(--av-bg);
}
.pf__frame.is-padded {
  padding: 32px;
  box-sizing: border-box;
}
.pf__frame.is-padded.is-mobile {
  padding: 20px;
}
</style>
