<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiClose } from '@mdi/js';
import { SOCIAL_NETWORKS, type FooterLink } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvSwitch from '../../components/ds/AvSwitch.vue';
import ViewerFooter from '../../components/viewer/ViewerFooter.vue';
import { useAdminStore } from '../../di/inject';

const { t } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const f = computed(() => draft.value.footer);
const previewHref = computed(() => (draft.value.server.testItemId ? `/${encodeURIComponent(draft.value.server.testItemId)}?entwurf=1` : null));

const okUrl = (u: string) => u === '' || /^(https?:\/\/|mailto:|tel:)/i.test(u);
const emptyLink = (): FooterLink => ({ label: { en: '', de: '' }, url: '' });
const NAMES: Record<string, string> = { linkedin: 'LinkedIn', youtube: 'YouTube', x: 'X', instagram: 'Instagram', facebook: 'Facebook', xing: 'XING' };

const ownColor = computed({
  get: () => f.value.background !== null,
  set: (on: boolean) => (f.value.background = on ? (f.value.background ?? draft.value.branding.text) : null),
});
function setBg(e: Event) {
  f.value.background = (e.target as HTMLInputElement).value.toUpperCase();
}
function addColumn() {
  if (f.value.columns.length < 4) f.value.columns.push({ title: { en: '', de: '' }, links: [emptyLink()] });
}
</script>

<template>
  <BoPageHead :eyebrow="t('backoffice.footer.eyebrow')" :title="t('backoffice.footer.title')" :sub="t('backoffice.footer.lead')">
    <template #actions>
      <AvButton v-if="previewHref" variant="outline" :href="previewHref" target="_blank">{{ t('backoffice.previewDraft') }}</AvButton>
    </template>
  </BoPageHead>

  <section class="bo-card">
    <AvSwitch v-model="f.enabled" :label="t('backoffice.footer.enabled')" :hint="t('backoffice.footer.enabledHint')" data-test="footer-enabled" />
    <AvSwitch v-model="f.poweredBy" :label="t('backoffice.footer.poweredBy')" />
    <div class="bg">
      <AvSwitch v-model="ownColor" :label="t('backoffice.footer.ownColor')" :hint="t('backoffice.footer.ownColorHint')" />
      <input v-if="f.background" type="color" :value="f.background.toLowerCase()" :aria-label="t('backoffice.footer.color')" @input="setBg" />
    </div>
  </section>

  <template v-if="f.enabled">
    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.footer.company') }}</h2>
      <div class="grid2">
        <label class="fld"><span>{{ t('backoffice.footer.name') }}</span><input v-model="f.company.name" class="av-input" maxlength="300" data-test="footer-company" /></label>
        <label class="fld"><span>{{ t('backoffice.footer.phone') }}</span><input v-model="f.company.phone" class="av-input" maxlength="300" /></label>
        <label class="fld"><span>{{ t('backoffice.footer.email') }}</span><input v-model="f.company.email" class="av-input" type="email" maxlength="300" /></label>
        <label class="fld is-wide"><span>{{ t('backoffice.footer.address') }}</span><textarea v-model="f.company.address" class="av-input" rows="3" maxlength="500" /></label>
      </div>
    </section>

    <section class="bo-card">
      <div class="card-head">
        <h2 class="bo-card__title">{{ t('backoffice.footer.columns') }}</h2>
        <AvButton size="sm" variant="outline" :disabled="f.columns.length >= 4" @click="addColumn">{{ t('backoffice.footer.addColumn') }}</AvButton>
      </div>
      <div v-for="(c, ci) in f.columns" :key="ci" class="group">
        <div class="group__head">
          <span class="group__label">{{ t('backoffice.footer.column', { n: ci + 1 }) }}</span>
          <button type="button" class="icon-btn" :aria-label="t('backoffice.footer.removeColumn', { n: ci + 1 })" @click="f.columns.splice(ci, 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
        </div>
        <span class="mini">{{ t('backoffice.footer.columnTitle') }}</span>
        <I18nInput :id="`col-${ci}`" v-model="c.title" />
        <div v-for="(l, li) in c.links" :key="li" class="link">
          <I18nInput :id="`col-${ci}-${li}`" v-model="l.label" :placeholder="t('backoffice.footer.linkText')" />
          <div class="link__url">
            <input v-model="l.url" class="av-input mono" :class="{ 'is-invalid': !okUrl(l.url) }" maxlength="500" placeholder="https://" :aria-label="t('backoffice.footer.url')" />
            <button type="button" class="icon-btn" :aria-label="t('backoffice.footer.removeLink')" @click="c.links.splice(li, 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
          </div>
        </div>
        <button v-if="c.links.length < 8" type="button" class="add" @click="c.links.push(emptyLink())">{{ t('backoffice.footer.addLink') }}</button>
      </div>
      <p v-if="!f.columns.length" class="note">{{ t('backoffice.footer.noColumns') }}</p>
    </section>

    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.footer.legal') }}</h2>
      <p class="note">{{ t('backoffice.footer.legalHint') }}</p>
      <div v-for="(l, li) in f.legal" :key="li" class="link">
        <I18nInput :id="`legal-${li}`" v-model="l.label" :placeholder="t('backoffice.footer.linkText')" />
        <div class="link__url">
          <input v-model="l.url" class="av-input mono" :class="{ 'is-invalid': !okUrl(l.url) }" maxlength="500" placeholder="https://" :aria-label="t('backoffice.footer.url')" />
          <button type="button" class="icon-btn" :aria-label="t('backoffice.footer.removeLink')" @click="f.legal.splice(li, 1)"><svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiClose" /></svg></button>
        </div>
      </div>
      <button v-if="f.legal.length < 6" type="button" class="add" @click="f.legal.push(emptyLink())">{{ t('backoffice.footer.addLink') }}</button>
    </section>

    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.footer.social') }}</h2>
      <div class="grid2">
        <label v-for="n in SOCIAL_NETWORKS" :key="n" class="fld">
          <span>{{ NAMES[n] }}</span>
          <input v-model="f.social[n]" class="av-input mono" :class="{ 'is-invalid': !okUrl(f.social[n]) }" maxlength="500" placeholder="https://" />
        </label>
      </div>
    </section>

    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.footer.copyright') }}</h2>
      <I18nInput id="copyright" v-model="f.copyright" placeholder="© {year} …" />
      <p class="note">{{ t('backoffice.footer.copyrightHint') }}</p>
    </section>
  </template>

  <section :aria-label="t('backoffice.footer.preview')" class="pv">
    <span class="pv__title">{{ t('backoffice.footer.preview') }}</span>
    <div class="pv__frame">
      <ViewerFooter :footer="f" :hero="draft.branding.hero" />
    </div>
  </section>
</template>

<style scoped>
.card-head,
.group__head {
  display: flex;
  justify-content: space-between;
  align-items: center;
  gap: 12px;
}
.bg {
  display: flex;
  align-items: center;
  gap: 16px;
}
.bg input[type='color'] {
  width: 44px;
  height: 36px;
  border: 1px solid #cbccd2;
  padding: 2px;
  background: #fff;
  cursor: pointer;
}
.grid2 {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 12px;
}
.fld {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 13px;
  font-weight: 600;
}
.fld.is-wide {
  grid-column: 1 / -1;
}
.fld .av-input,
.link .av-input {
  padding: 9px 12px;
  font-size: 15px;
  font-weight: 400;
}
textarea.av-input {
  resize: vertical;
  font-family: var(--av-font);
}
.av-input.is-invalid {
  border-color: #c93c3c;
}
.group {
  display: flex;
  flex-direction: column;
  gap: 8px;
  padding: 14px;
  background: #f6f7f8;
}
.group__label {
  font-weight: 700;
}
.mini {
  font-size: 12px;
  font-weight: 600;
  color: #43454f;
}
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
.add {
  all: unset;
  cursor: pointer;
  align-self: flex-start;
  font-size: 14px;
  font-weight: 600;
  color: #00846d;
}
.add:focus-visible {
  outline: 2px solid #1c5db3;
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
.note {
  margin: 0;
  font-size: 13px;
  color: #43454f;
}
.pv {
  display: flex;
  flex-direction: column;
  gap: 12px;
  margin-top: 8px;
}
.pv__title {
  font-size: 16px;
  font-weight: 700;
}
.pv__frame {
  background: #ffffff;
  box-shadow: 0 18px 48px rgba(27, 29, 38, 0.13);
  min-height: 40px;
}
@media (max-width: 759px) {
  .grid2 {
    grid-template-columns: 1fr;
  }
}
</style>
