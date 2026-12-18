<script setup lang="ts">
import { computed, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import { LAYOUTS, LOADING_MODES, VIEW_KINDS } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import AvSwitch from '../../components/ds/AvSwitch.vue';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import { useAdminStore } from '../../di/inject';

const { t } = useI18n();
const admin = useAdminStore();
const views = computed(() => admin.draft.value!.views);
const layouts = computed(() => views.value.layouts);
const developer = computed(() => admin.draft.value!.developer);
const pocBanner = computed(() => admin.draft.value!.pocBanner);

// Wird die Standardansicht abgeschaltet, übernimmt die erste eingeschaltete
watch(
  () => VIEW_KINDS.map((k) => views.value[k]),
  () => {
    if (!views.value[views.value.default]) views.value.default = VIEW_KINDS.find((k) => views.value[k]) ?? views.value.default;
  },
);
/** Die letzte eingeschaltete Ansicht lässt sich nicht ausschalten */
const enabledCount = computed(() => VIEW_KINDS.filter((k) => views.value[k]).length);
const isLast = (k: (typeof VIEW_KINDS)[number]) => views.value[k] && enabledCount.value === 1;
// Gleiches für die Darstellung der Teilmodelle
watch(
  () => [layouts.value.tiles, layouts.value.list] as const,
  ([tiles, list]) => {
    if (!layouts.value[layouts.value.default]) layouts.value.default = tiles ? 'tiles' : list ? 'list' : layouts.value.default;
  },
);
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.views.eyebrow')" :title="t('backoffice.views.title')" :sub="t('backoffice.views.lead')" />
  <section class="bo-card views">
    <h2 class="bo-card__title">{{ t('backoffice.views.offered') }}</h2>
    <!-- Die letzte eingeschaltete Ansicht lässt sich nicht ausschalten -->
    <AvSwitch v-for="k in VIEW_KINDS" :key="k" v-model="views[k]" :label="t(`backoffice.views.${k}`)" :hint="t(`backoffice.views.${k}Hint`)" :disabled="isLast(k)" :data-test="`view-${k}`" />
    <p v-if="enabledCount === 1" class="views__note">{{ t('backoffice.views.atLeastOne') }}</p>
  </section>

  <section class="bo-card views" data-test="default-view">
    <h2 class="bo-card__title">{{ t('backoffice.views.default') }}</h2>
    <div class="seg-group" role="radiogroup" :aria-label="t('backoffice.views.default')">
      <button
        v-for="v in VIEW_KINDS"
        :key="v"
        type="button"
        role="radio"
        class="seg"
        :class="{ 'is-active': views.default === v }"
        :aria-checked="views.default === v"
        :disabled="!views[v]"
        @click="views.default = v"
      >
        {{ t(`common.${v}`) }}
      </button>
    </div>
    <p class="views__note">{{ t('backoffice.views.defaultHint') }}</p>
  </section>

  <section class="bo-card views" data-test="loading-mode">
    <h2 class="bo-card__title">{{ t('backoffice.views.loading') }}</h2>
    <p class="views__note">{{ t('backoffice.views.loadingHint') }}</p>
    <div class="modes" role="radiogroup" :aria-label="t('backoffice.views.loading')">
      <label v-for="m in LOADING_MODES" :key="m" class="mode" :class="{ 'is-active': views.loading === m }">
        <input v-model="views.loading" type="radio" name="loading" :value="m" />
        <span class="mode__text">
          <span class="mode__title">{{ t(`backoffice.views.${m}`) }}</span>
          <span class="mode__hint">{{ t(`backoffice.views.${m}Hint`) }}</span>
        </span>
      </label>
    </div>
  </section>

  <section class="bo-card views" data-test="layouts">
    <h2 class="bo-card__title">{{ t('backoffice.views.layouts') }}</h2>
    <p class="views__note">{{ t('backoffice.views.layoutsHint') }}</p>
    <AvSwitch v-model="layouts.tiles" :label="t('backoffice.views.layoutTiles')" :hint="t('backoffice.views.layoutTilesHint')" :disabled="layouts.tiles && !layouts.list" />
    <AvSwitch v-model="layouts.list" :label="t('backoffice.views.layoutList')" :hint="t('backoffice.views.layoutListHint')" :disabled="layouts.list && !layouts.tiles" />
    <span class="views__label">{{ t('backoffice.views.layoutDefault') }}</span>
    <div class="seg-group" role="radiogroup" :aria-label="t('backoffice.views.layoutDefault')">
      <button
        v-for="l in LAYOUTS"
        :key="l"
        type="button"
        role="radio"
        class="seg"
        :class="{ 'is-active': layouts.default === l }"
        :aria-checked="layouts.default === l"
        :disabled="!layouts[l]"
        :data-test="`layout-default-${l}`"
        @click="layouts.default = l"
      >
        {{ t(`standard.layout.${l}`) }}
      </button>
    </div>
    <p class="views__note">{{ layouts.tiles && layouts.list ? t('backoffice.views.layoutBoth') : t('backoffice.views.layoutOne') }}</p>
  </section>

  <section class="bo-card views" data-test="developer">
    <h2 class="bo-card__title">{{ t('backoffice.views.developer') }}</h2>
    <AvSwitch v-model="developer.enabled" :label="t('backoffice.views.developerOn')" :hint="t('backoffice.views.developerHint')" />
    <p v-if="developer.enabled" class="views__warn">{{ t('backoffice.views.developerWarn') }}</p>
  </section>
  <section class="bo-card views" data-test="poc-banner-settings">
    <h2 class="bo-card__title">{{ t('backoffice.views.pocBanner') }}</h2>
    <AvSwitch v-model="pocBanner.enabled" :label="t('backoffice.views.pocBannerOn')" :hint="t('backoffice.views.pocBannerHint')" />
    <span class="views__label">{{ t('backoffice.views.pocBannerText') }}</span>
    <I18nInput id="poc-banner-text" v-model="pocBanner.text" :placeholder="t('poc.text')" />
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
.seg-group {
  align-self: flex-start;
}
.views__label {
  font-size: 14px;
  font-weight: 700;
}
.views__warn {
  margin: 0;
  padding: 10px 12px;
  font-size: 13px;
  background: #fff4e0;
  color: #6b4500;
}
.seg:disabled {
  opacity: 0.4;
  cursor: not-allowed;
}
.modes {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.mode {
  display: flex;
  align-items: flex-start;
  gap: 12px;
  padding: 14px 16px;
  border: 1px solid #d4d5d9;
  cursor: pointer;
  transition: border-color 160ms ease, background 160ms ease;
}
.mode:hover {
  border-color: #8a8c96;
}
.mode.is-active {
  border-color: #00a587;
  background: #e5f6f2;
}
.mode input {
  margin-top: 3px;
  width: 18px;
  height: 18px;
  accent-color: #00a587;
}
.mode__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.mode__title {
  font-size: 15px;
  font-weight: 700;
}
.mode__hint {
  font-size: 13px;
  color: #43454f;
}
</style>
