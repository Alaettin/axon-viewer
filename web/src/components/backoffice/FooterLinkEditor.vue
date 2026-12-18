<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose } from '@mdi/js';
import type { FooterLink } from '@axon-viewer/shared';
import I18nInput from './I18nInput.vue';

/**
 * Ein Link der Fußzeile: Linktext in beiden Sprachen und entweder eine gemeinsame Adresse
 * oder eine je Sprache (z. B. Impressum unter /de/ und /en/).
 */
/* Der Link gehört zum reaktiven Entwurf und wird an Ort und Stelle geändert, wie in den übrigen Backoffice-Seiten */
const props = defineProps<{ id: string; link: FooterLink; removable?: boolean }>();
const emit = defineEmits<{ remove: [] }>();
const { t } = useI18n();

const okUrl = (u: string) => u === '' || /^(https?:\/\/|mailto:|tel:)/i.test(u);
/* Beim Einschalten übernehmen beide Sprachen die bisherige Adresse, beim Ausschalten gilt die deutsche, sonst die englische */
const perLanguage = computed({
  get: () => props.link.urls !== null,
  set: (on: boolean) => {
    const l = props.link;
    if (on) l.urls = { en: l.url, de: l.url };
    else {
      l.url = l.urls?.de || l.urls?.en || l.url;
      l.urls = null;
    }
  },
});
</script>

<template>
  <div class="link" data-test="footer-link">
    <I18nInput :id="id" v-model="link.label" :placeholder="t('backoffice.footer.linkTextHint')" />
    <div class="link__url">
      <template v-if="link.urls">
        <label class="lang">
          <span class="lang__tag">EN</span>
          <input v-model="link.urls.en" class="av-input mono" :class="{ 'is-invalid': !okUrl(link.urls.en) }" maxlength="500" placeholder="https://" :aria-label="t('backoffice.footer.urlIn', { lang: 'EN' })" data-test="link-url-en" />
        </label>
        <label class="lang">
          <span class="lang__tag">DE</span>
          <input v-model="link.urls.de" class="av-input mono" :class="{ 'is-invalid': !okUrl(link.urls.de) }" maxlength="500" placeholder="https://" :aria-label="t('backoffice.footer.urlIn', { lang: 'DE' })" data-test="link-url-de" />
        </label>
      </template>
      <input v-else v-model="link.url" class="av-input mono" :class="{ 'is-invalid': !okUrl(link.url) }" maxlength="500" placeholder="https://" :aria-label="t('backoffice.footer.url')" data-test="link-url" />
      <button v-if="removable" type="button" class="icon-btn" :aria-label="t('backoffice.footer.removeLink')" @click="emit('remove')"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
    </div>
    <label class="check">
      <input v-model="perLanguage" type="checkbox" data-test="link-per-language" />
      <span>{{ t('backoffice.footer.perLanguage') }}</span>
    </label>
  </div>
</template>

<style scoped>
.link {
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding-top: 8px;
  border-top: 1px solid #e3e4e7;
}
.link__url {
  display: flex;
  gap: 8px;
  align-items: center;
}
.link__url > .av-input {
  flex: 1 1 auto;
}
.link .av-input {
  padding: 9px 12px;
  font-size: 15px;
  font-weight: 400;
  min-width: 0;
}
.av-input.is-invalid {
  border-color: #c93c3c;
}
.lang {
  flex: 1 1 0;
  min-width: 0;
  display: flex;
  align-items: center;
  gap: 8px;
}
.lang .av-input {
  flex: 1 1 auto;
}
.lang__tag {
  flex: 0 0 auto;
  font-size: 11px;
  font-weight: 700;
  letter-spacing: 0.06em;
  color: #43454f;
}
.check {
  display: inline-flex;
  align-items: center;
  gap: 8px;
  align-self: flex-start;
  font-size: 13px;
  color: #43454f;
  cursor: pointer;
}
.check input {
  width: 16px;
  height: 16px;
  accent-color: #00846d;
  margin: 0;
}
.icon-btn {
  all: unset;
  cursor: pointer;
  flex: 0 0 auto;
  width: 36px;
  height: 36px;
  display: inline-flex;
  align-items: center;
  justify-content: center;
  border-radius: 999px;
}
.icon-btn:hover {
  background: #e3e4e7;
}
.icon-btn:focus-visible {
  outline: 2px solid #1c5db3;
}
.icon-btn svg {
  width: 20px;
  height: 20px;
  fill: #43454f;
}
@media (max-width: 599px) {
  .link__url {
    flex-wrap: wrap;
  }
  /* Platz für das Kreuz lassen, damit es neben der zweiten Adresse steht statt allein in einer Zeile */
  .lang {
    flex-basis: calc(100% - 44px);
  }
}
</style>
