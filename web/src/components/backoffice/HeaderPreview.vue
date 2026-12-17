<script setup lang="ts">
/**
 * Kopf der Business-Ansicht, wie er mit dem Entwurf aussieht: dasselbe Bauteil wie im Viewer (ProductHero),
 * Werte aus dem Testasset, Branding aus dem Entwurf. In echter Breite gezeichnet und auf die Spalte verkleinert.
 */
import { computed, onBeforeUnmount, onMounted, ref, watchEffect } from 'vue';
import { useI18n } from 'vue-i18n';
import { brandingCssVars, brandingWeights, textIn, type ViewerConfig } from '@axon-viewer/shared';
import ProductHero from '../standard/ProductHero.vue';
import keyvisual from '../../assets/ds/keyvisual.svg';
import { uploadUrl } from '../../api/viewerApi';
import { ensureFontLoaded } from '../../composables/useBranding';
import { buildStandardModel } from '../../domain/standardModel';
import type { AssetAdministrationShell, Submodel } from '../../domain/aasTypes';

const props = defineProps<{
  config: ViewerConfig;
  shell: AssetAdministrationShell | null;
  submodels: Submodel[];
  itemId: string;
  device: 'desktop' | 'mobile';
}>();
const { t, locale } = useI18n();

watchEffect(() => {
  for (const [font, weights] of Object.entries(brandingWeights(props.config.branding))) ensureFontLoaded(font, weights);
});

/** Ohne Testasset: neutrale Schale, damit feste Texte und Ausblenden trotzdem zu sehen sind. */
const placeholderShell = computed<AssetAdministrationShell>(() => ({
  id: 'preview',
  idShort: t('backoffice.content.previewProduct'),
  assetInformation: { assetKind: 'Instance', globalAssetId: 'https://example.com/preview' },
  submodels: [],
}) as unknown as AssetAdministrationShell);

const model = computed(() =>
  buildStandardModel(props.shell ?? placeholderShell.value, props.shell ? props.submodels : [], {
    baseUrl: props.config.server.baseUrl,
    locale: locale.value,
    itemId: props.itemId || 'ITEM-ID',
    header: props.config.header,
    tiles: props.config.tiles,
  }),
);
const serialLabel = computed(() => textIn(props.config.header.serialLabel, locale.value) || t('standard.serial'));
const banner = computed(() => {
  const b = props.config.branding;
  if (!b.showBanner) return null;
  return b.banner ? { src: uploadUrl(b.banner), own: true } : { src: keyvisual, own: false };
});
const vars = computed(() => brandingCssVars(props.config.branding));

/* Verkleinern: echte Breite zeichnen, per transform auf die Bühne skalieren */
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
  <div ref="stage" class="hp" data-testid="header-preview">
    <div class="hp__box" :style="{ width: `${width * scale}px`, height: `${frameHeight * scale}px` }">
      <div ref="frame" class="hp__frame av-themed" :style="{ ...vars, width: `${width}px`, transform: `scale(${scale})` }" inert>
        <ProductHero
          :hero="model.hero"
          :kpis="model.kpis"
          :mobile="device === 'mobile'"
          :serial-label="serialLabel"
          thumbnail-state="none"
          :banner="banner"
        />
      </div>
    </div>
  </div>
</template>

<style scoped>
.hp {
  background: #d5d6db;
  padding: 24px;
  display: flex;
  justify-content: center;
  overflow: hidden;
}
.hp__box {
  position: relative;
  box-shadow: 0 18px 48px rgba(27, 29, 38, 0.13);
}
.hp__frame {
  position: absolute;
  left: 0;
  top: 0;
  transform-origin: top left;
  background: var(--av-bg);
}
</style>
