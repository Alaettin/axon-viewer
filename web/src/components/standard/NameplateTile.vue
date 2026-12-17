<script setup lang="ts">
/** Digitales Typenschild: Hülle und Zustand über TileShell, Inhalt je Variante aus dem Backoffice (Kacheln). */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { TileVariants } from '@axon-viewer/shared';
import TileShell from './TileShell.vue';
import AllData from './AllData.vue';
import NameplateCard from './nameplate/NameplateCard.vue';
import NameplateSheet from './nameplate/NameplateSheet.vue';
import type { StandardModel } from '../../domain/standardModel';

defineOptions({ inheritAttrs: false });
const props = withDefaults(defineProps<{ nameplate: NonNullable<StandardModel['nameplate']>; variant?: TileVariants['nameplate'] }>(), { variant: 'card' });
const { t } = useI18n();
const logoFailed = ref(false);
const maker = computed(() => props.nameplate.fields.find((f) => f.key === 'manufacturer')?.value);
</script>

<template>
  <TileShell
    v-bind="$attrs"
    class="np"
    special
    :title="t('standard.nameplate.title')"
    :sub="variant === 'sheet' && maker ? maker : t('standard.nameplate.sub')"
    :summary="t('standard.tile.fields', nameplate.fields.length)"
    :data-variant="variant"
  >
    <template v-if="variant === 'sheet' && nameplate.logo && !logoFailed" #end>
      <img class="np__logo" :src="nameplate.logo" :alt="t('standard.nameplate.logo')" @error="logoFailed = true" />
    </template>
    <NameplateSheet v-if="variant === 'sheet'" :nameplate="nameplate" />
    <NameplateCard v-else :nameplate="nameplate" />
    <AllData :nodes="nameplate.tree" />
  </TileShell>
</template>

<style scoped>
.np__logo {
  flex: 0 0 auto;
  max-width: 140px;
  max-height: 40px;
  object-fit: contain;
}
</style>
