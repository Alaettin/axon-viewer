<script setup lang="ts">
import { useI18n } from 'vue-i18n';
import { LOCALES, setLocale } from '../../plugins/i18n';

const { t, locale } = useI18n();
</script>

<template>
  <div class="lang" role="group" :aria-label="t('common.language')">
    <button
      v-for="l in LOCALES"
      :key="l"
      type="button"
      class="lang__btn"
      :class="{ 'is-active': locale === l }"
      :aria-pressed="locale === l"
      :lang="l"
      @click="setLocale(l)"
    >
      {{ l.toUpperCase() }}
    </button>
  </div>
</template>

<style scoped>
.lang {
  display: inline-flex;
  border: 1px solid #d4d5d9;
  border-radius: var(--av-button-radius);
  flex: 0 0 auto;
}
.lang__btn {
  min-width: 40px;
  height: 36px;
  padding: 0 10px;
  border: 0;
  background: #ffffff;
  color: #43454f;
  font: inherit;
  font-size: 13px;
  font-weight: 600;
  letter-spacing: 0.04em;
  cursor: pointer;
}
.lang__btn + .lang__btn {
  border-left: 1px solid #d4d5d9;
}
/* Ecken innen 1 px enger als der Rahmen; ohne overflow, damit der Fokusring sichtbar bleibt */
.lang__btn:first-child {
  border-radius: max(0px, calc(var(--av-button-radius) - 1px)) 0 0 max(0px, calc(var(--av-button-radius) - 1px));
}
.lang__btn:last-child {
  border-radius: 0 max(0px, calc(var(--av-button-radius) - 1px)) max(0px, calc(var(--av-button-radius) - 1px)) 0;
}
.lang__btn.is-active {
  background: var(--av-text);
  color: #ffffff;
}
.lang__btn:focus-visible {
  outline: 2px solid var(--av-primary);
  outline-offset: 2px;
}
</style>
