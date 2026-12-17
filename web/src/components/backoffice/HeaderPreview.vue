<script setup lang="ts">
/**
 * Kopf der Business-Ansicht mit dem Entwurf: dasselbe Bauteil wie im Viewer (ProductHero),
 * Werte aus dem Test-Asset oder dem Beispiel, Branding und Variante aus dem Entwurf.
 */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { textIn, type ViewerConfig } from '@axon-viewer/shared';
import PreviewFrame from './PreviewFrame.vue';
import ProductHero from '../standard/ProductHero.vue';
import keyvisual from '../../assets/ds/keyvisual.svg';
import { uploadUrl } from '../../api/viewerApi';
import { buildStandardModel } from '../../domain/standardModel';
import type { AssetAdministrationShell, Submodel } from '../../domain/aasTypes';

const props = defineProps<{
  config: ViewerConfig;
  shell: AssetAdministrationShell;
  submodels: Submodel[];
  itemId: string;
  thumbnailUrl?: string;
  device: 'desktop' | 'mobile';
}>();
const { t, locale } = useI18n();

const model = computed(() =>
  buildStandardModel(props.shell, props.submodels, {
    baseUrl: props.config.server.baseUrl,
    locale: locale.value,
    itemId: props.itemId,
    thumbnailUrl: props.thumbnailUrl,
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
</script>

<template>
  <PreviewFrame :branding="config.branding" :device="device" data-testid="header-preview">
    <ProductHero
      :hero="model.hero"
      :kpis="model.kpis"
      :mobile="device === 'mobile'"
      :variant="config.header.variant"
      :serial-label="serialLabel"
      :thumbnail-state="thumbnailUrl ? 'image' : 'none'"
      :banner="banner"
    />
  </PreviewFrame>
</template>
