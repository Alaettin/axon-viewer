<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import AvSwitch from '../../components/ds/AvSwitch.vue';
import { useAdminStore } from '../../di/inject';

const { t } = useI18n();
const admin = useAdminStore();
const views = computed(() => admin.draft.value!.views);
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.views.eyebrow')" :title="t('backoffice.views.title')" :sub="t('backoffice.views.lead')" />
  <section class="bo-card views">
    <!-- Die letzte eingeschaltete Ansicht lässt sich nicht ausschalten -->
    <AvSwitch v-model="views.standard" :label="t('backoffice.views.standard')" :hint="t('backoffice.views.standardHint')" :disabled="views.standard && !views.expert" />
    <AvSwitch v-model="views.expert" :label="t('backoffice.views.expert')" :hint="t('backoffice.views.expertHint')" :disabled="views.expert && !views.standard" />
    <AvSwitch v-model="views.poweredBy" :label="t('backoffice.views.poweredBy')" />
    <p v-if="!views.standard || !views.expert" class="views__note">{{ t('backoffice.views.atLeastOne') }}</p>
  </section>
</template>

<style scoped>
.views {
  max-width: 560px;
  gap: 18px;
}
.views__note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
</style>
