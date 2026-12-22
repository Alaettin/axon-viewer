<script setup lang="ts">
import { ref } from 'vue';
import { useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import AvInput from '../components/ds/AvInput.vue';
import AvButton from '../components/ds/AvButton.vue';
import keyvisual from '../assets/ds/keyvisual.svg';
import { usePublicConfig } from '../composables/usePublicConfig';
import { itemIdFromInput } from '../domain/itemIdInput';
import { ROUTES } from '../router';

const { t } = useI18n();
const router = useRouter();
const { query: configQuery, configured, config } = usePublicConfig();
const input = ref('');

function open() {
  const id = itemIdFromInput(input.value);
  if (id) void router.push({ name: ROUTES.product, params: { itemId: id } });
}
</script>

<template>
  <div class="page">
    <ViewerHeader />
    <StatePanel v-if="configQuery.isSuccess.value && !configured" kind="not-configured" />
    <template v-else>
      <main class="start">
        <div class="start__inner">
          <span class="eyebrow">{{ t('start.eyebrow') }}</span>
          <h1 class="start__title">{{ t('start.title') }}</h1>
          <p class="start__lead">{{ t('start.lead') }}</p>
          <form class="start__form" @submit.prevent="open">
            <label for="start-q" class="sr">{{ t('common.searchLabel') }}</label>
            <AvInput id="start-q" v-model="input" placeholder="VNDP77EV202504291" autocomplete="off" />
            <AvButton type="submit" size="md" :disabled="!input.trim()">{{ t('start.open') }}</AvButton>
          </form>
        </div>
      </main>
      <div v-if="!config.branding.logo" aria-hidden="true" class="kv"><img :src="keyvisual" alt="" /></div>
    </template>
    <ViewerFooter />
  </div>
</template>

<style scoped>
.page {
  /* füllt die Höhe unter der Hinweisleiste; v-application__wrap ist eine Spalte mit 100dvh */
  flex: 1 0 auto;
  background: var(--av-bg);
  display: flex;
  flex-direction: column;
}
.start {
  flex: 1 0 auto;
  background: #ffffff;
}
.start__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 96px 32px 56px;
  display: flex;
  flex-direction: column;
  gap: 16px;
}
.start__title {
  font-size: 72px;
  line-height: 1.04;
  letter-spacing: -0.03em;
  font-weight: var(--av-heading-strong);
  max-width: 900px;
}
.start__lead {
  margin: 0;
  font-size: 18px;
  color: #43454f;
}
.start__form {
  margin-top: 12px;
  display: flex;
  gap: 12px;
  max-width: 620px;
}
.kv {
  background: #ffffff;
  height: 240px;
  overflow: hidden;
  position: relative;
}
.kv img {
  position: absolute;
  left: 50%;
  top: 50%;
  width: 1500px;
  max-width: none;
  transform: translate(-50%, -50%);
}
@media (max-width: 759px) {
  .start__inner {
    padding: 36px 20px 28px;
  }
  .start__title {
    font-size: 44px;
    line-height: 1.02;
  }
  .start__form {
    flex-direction: column;
  }
  .kv {
    height: 96px;
  }
  .kv img {
    width: 620px;
  }
}
</style>
