<script setup lang="ts">
/** Backoffice „Betrieb“: Hinweisleiste und Entwicklermodus, beides keine Ansichten des Viewers. */
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import AvSwitch from '../../components/ds/AvSwitch.vue';
import { useAdminStore } from '../../di/inject';

const { t } = useI18n();
const admin = useAdminStore();
const developer = computed(() => admin.draft.value!.developer);
const pocBanner = computed(() => admin.draft.value!.pocBanner);
</script>

<template>
  <BoPageHead :title="t('backoffice.ops.title')" :sub="t('backoffice.ops.lead')" />

  <section class="bo-card ops" data-test="poc-banner-settings">
    <h2 class="bo-card__title">{{ t('backoffice.ops.pocBanner') }}</h2>
    <AvSwitch v-model="pocBanner.enabled" :label="t('backoffice.ops.pocBannerOn')" :hint="t('backoffice.ops.pocBannerHint')" />
    <div class="ops__field">
      <span class="ops__label">{{ t('backoffice.ops.pocBannerText') }}</span>
      <I18nInput id="poc-banner-text" v-model="pocBanner.text" :placeholder="t('poc.text')" />
    </div>
  </section>

  <section class="bo-card ops" data-test="developer">
    <h2 class="bo-card__title">{{ t('backoffice.ops.developer') }}</h2>
    <AvSwitch v-model="developer.enabled" :label="t('backoffice.ops.developerOn')" :hint="t('backoffice.ops.developerHint')" />
    <p v-if="developer.enabled" class="ops__warn">{{ t('backoffice.ops.developerWarn') }}</p>
  </section>
</template>

<style scoped>
.ops {
  max-width: 560px;
  gap: 18px;
}
.ops__field {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.ops__label {
  font-size: 14px;
  font-weight: 700;
}
.ops__warn {
  margin: 0;
  padding: 10px 12px;
  font-size: 13px;
  background: #fff4e0;
  color: #6b4500;
}
</style>
