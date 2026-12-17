<script setup lang="ts">
/** Umschalter über jeder Vorschau: Datenquelle (Test-Asset oder Beispiel) und Gerät, darunter ein Satz zum Stand. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { usePreviewAsset } from '../../composables/usePreviewAsset';

const props = defineProps<{ preview: ReturnType<typeof usePreviewAsset> }>();
const device = defineModel<'desktop' | 'mobile'>('device', { required: true });
const { t } = useI18n();
const test = computed(() => props.preview.test);
const note = computed(() => {
  const p = props.preview;
  if (p.source.value === 'test') {
    if (test.value.loading.value) return t('backoffice.preview.loading');
    if (test.value.error.value === 'missing') return t('backoffice.preview.noTestItem');
    if (test.value.error.value) return t('backoffice.preview.failed', { detail: test.value.error.value });
    if (test.value.loadedFor.value) return t('backoffice.preview.test', { id: test.value.loadedFor.value });
  }
  return t('backoffice.preview.example');
});
</script>

<template>
  <div class="pc">
    <div class="pc__row">
      <div role="group" :aria-label="t('backoffice.preview.source')" class="seg-group pc__seg">
        <button type="button" class="seg" :class="{ 'is-active': preview.source.value === 'test' }" :aria-pressed="preview.source.value === 'test'" data-test="preview-test" @click="preview.useSource('test')">
          {{ t('backoffice.preview.testAsset') }}
        </button>
        <button type="button" class="seg" :class="{ 'is-active': preview.source.value === 'example' }" :aria-pressed="preview.source.value === 'example'" data-test="preview-example" @click="preview.useSource('example')">
          {{ t('backoffice.preview.exampleData') }}
        </button>
      </div>
      <button v-if="preview.effective.value === 'test'" type="button" class="pc__reload" :disabled="test.loading.value" @click="test.load()">{{ t('backoffice.preview.reload') }}</button>
      <span class="pc__space" />
      <div role="group" :aria-label="t('backoffice.branding.device')" class="seg-group pc__seg">
        <button type="button" class="seg" :class="{ 'is-active': device === 'desktop' }" :aria-pressed="device === 'desktop'" @click="device = 'desktop'">{{ t('backoffice.branding.desktop') }}</button>
        <button type="button" class="seg" :class="{ 'is-active': device === 'mobile' }" :aria-pressed="device === 'mobile'" @click="device = 'mobile'">{{ t('backoffice.branding.mobile') }}</button>
      </div>
    </div>
    <p class="pc__note" data-test="preview-note">{{ note }}</p>
  </div>
</template>

<style scoped>
.pc {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.pc__row {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 10px;
}
.pc__space {
  flex: 1;
}
.pc__seg .seg {
  height: 32px;
  padding: 0 12px;
  font-size: 13px;
}
.pc__reload {
  all: unset;
  cursor: pointer;
  font-size: 13px;
  font-weight: 600;
  color: #00846d;
}
.pc__reload:disabled {
  opacity: 0.5;
  cursor: progress;
}
.pc__note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
</style>
