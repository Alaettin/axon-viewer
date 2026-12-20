<script setup lang="ts">
/**
 * Backoffice „Fußzeile“: Firma, Linkspalten, Rechtliches, Social Media und Copyright.
 * Spalten und Links entstehen in festen Formularen oben und erscheinen erst vollständig in der Liste.
 */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import { MAX_SOCIAL, SOCIAL_NETWORKS, textIn, type FooterLink, type I18nText, type SocialNetwork } from '@axon-viewer/shared';
import BoPageHead from '../../components/backoffice/BoPageHead.vue';
import EntryForm from '../../components/backoffice/EntryForm.vue';
import EntryRow from '../../components/backoffice/EntryRow.vue';
import I18nInput from '../../components/backoffice/I18nInput.vue';
import FooterLinkEditor from '../../components/backoffice/FooterLinkEditor.vue';
import AvInput from '../../components/ds/AvInput.vue';
import AvSelect from '../../components/ds/AvSelect.vue';
import AvSwitch from '../../components/ds/AvSwitch.vue';
import ViewerFooter from '../../components/viewer/ViewerFooter.vue';
import { useAdminStore } from '../../di/inject';
import { SOCIAL } from '../../domain/socialNetworks';

const MAX_COLUMNS = 4;
const MAX_LINKS = 8;
const MAX_LEGAL = 6;
const { t, locale } = useI18n();
const admin = useAdminStore();
const draft = computed(() => admin.draft.value!);
const f = computed(() => draft.value.footer);

const okUrl = (u: string) => u === '' || /^(https?:\/\/|mailto:|tel:)/i.test(u);
const clone = <T,>(v: T): T => JSON.parse(JSON.stringify(v)) as T;
const hasText = (x: I18nText) => !!(x.en.trim() || (x.de ?? '').trim());

const ownColor = computed({
  get: () => f.value.background !== null,
  set: (on: boolean) => (f.value.background = on ? (f.value.background ?? draft.value.branding.text) : null),
});
function setBg(e: Event) {
  f.value.background = (e.target as HTMLInputElement).value.toUpperCase();
}
function move<T>(list: T[], i: number, d: -1 | 1) {
  const j = i + d;
  if (j < 0 || j >= list.length) return;
  [list[i], list[j]] = [list[j]!, list[i]!];
}

/* Spalten */
const colEdit = ref<number | null>(null);
const colForm = ref<I18nText>({ en: '', de: '' });
const colBlocked = computed(() => (colEdit.value === null && f.value.columns.length >= MAX_COLUMNS ? t('backoffice.footer.columnsFull', { n: MAX_COLUMNS }) : null));
const colName = (title: I18nText, i: number) => textIn(title, locale.value) || t('backoffice.footer.column', { n: i + 1 });
function resetCol() {
  colEdit.value = null;
  colForm.value = { en: '', de: '' };
}
function submitCol() {
  if (colEdit.value === null) f.value.columns.push({ title: clone(colForm.value), links: [] });
  else f.value.columns[colEdit.value]!.title = clone(colForm.value);
  resetCol();
}
function editCol(i: number) {
  colEdit.value = i;
  colForm.value = clone(f.value.columns[i]!.title);
}
function removeCol(i: number) {
  f.value.columns.splice(i, 1);
  resetCol();
  resetLink();
  linkTarget.value = 'legal';
}
/* Spaltennummern verschieben sich: offene Formulare beginnen neu */
function moveCol(i: number, d: -1 | 1) {
  move(f.value.columns, i, d);
  resetCol();
  resetLink();
  linkTarget.value = 'legal';
}

/* Links: Ziel ist eine Spalte (Nummer) oder Rechtliches */
type Target = number | 'legal';
const emptyLink = (): FooterLink => ({ label: { en: '', de: '' }, url: '', urls: null });
const linkEdit = ref<{ target: Target; index: number } | null>(null);
const linkForm = ref<FooterLink>(emptyLink());
const linkTarget = ref<string>('legal');
/* Eine entfernte Spalte als Ziel fällt auf Rechtliches zurück */
const target = computed<Target>(() => {
  const n = Number(linkTarget.value);
  return linkTarget.value !== 'legal' && f.value.columns[n] ? n : 'legal';
});
const targetOptions = computed(() => [
  ...f.value.columns.map((c, i) => ({ value: String(i), label: colName(c.title, i) })),
  { value: 'legal', label: t('backoffice.footer.legal') },
]);
const listOf = (tg: Target) => (tg === 'legal' ? f.value.legal : f.value.columns[tg]!.links);
const maxOf = (tg: Target) => (tg === 'legal' ? MAX_LEGAL : MAX_LINKS);
const urlsOk = computed(() => {
  const l = linkForm.value;
  return l.urls ? !!(l.urls.en.trim() || l.urls.de.trim()) && okUrl(l.urls.en) && okUrl(l.urls.de) : !!l.url.trim() && okUrl(l.url);
});
const linkValid = computed(() => hasText(linkForm.value.label) && urlsOk.value);
const linkBlocked = computed(() => {
  const tg = target.value;
  const sameList = linkEdit.value && linkEdit.value.target === tg;
  return !sameList && listOf(tg).length >= maxOf(tg) ? t('backoffice.footer.linksFull', { n: maxOf(tg) }) : null;
});
function resetLink() {
  linkEdit.value = null;
  linkForm.value = emptyLink();
}
function submitLink() {
  const link = clone(linkForm.value);
  const e = linkEdit.value;
  if (e && e.target === target.value) listOf(e.target).splice(e.index, 1, link);
  else {
    if (e) listOf(e.target).splice(e.index, 1);
    listOf(target.value).push(link);
  }
  resetLink();
}
function editLink(tg: Target, i: number) {
  linkEdit.value = { target: tg, index: i };
  linkTarget.value = String(tg);
  linkForm.value = clone(listOf(tg)[i]!);
}
function removeLink(tg: Target, i: number) {
  listOf(tg).splice(i, 1);
  resetLink();
}
const linkName = (l: FooterLink) => textIn(l.label, locale.value) || l.url;
const linkUrl = (l: FooterLink) => (l.urls ? [l.urls.de, l.urls.en].filter(Boolean).join(' · ') : l.url);
const isEditing = (tg: Target, i: number) => linkEdit.value?.target === tg && linkEdit.value.index === i;

/* Social Media: Plattform wählen, ein Link für alle Sprachen; jede Plattform einmal */
const socialEdit = ref<number | null>(null);
const socialForm = ref<{ network: SocialNetwork | null; url: string }>({ network: null, url: '' });
const socialTaken = (n: SocialNetwork) => f.value.social.some((s, i) => s.network === n && i !== socialEdit.value);
const socialUrlOk = computed(() => /^https?:\/\/\S+$/i.test(socialForm.value.url.trim()));
const socialValid = computed(() => !!socialForm.value.network && !socialTaken(socialForm.value.network) && socialUrlOk.value);
const socialBlocked = computed(() => (socialEdit.value === null && f.value.social.length >= MAX_SOCIAL ? t('backoffice.footer.socialFull', { n: MAX_SOCIAL }) : null));
function resetSocial() {
  socialEdit.value = null;
  socialForm.value = { network: null, url: '' };
}
function submitSocial() {
  const entry = { network: socialForm.value.network!, url: socialForm.value.url.trim() };
  if (socialEdit.value === null) f.value.social.push(entry);
  else f.value.social.splice(socialEdit.value, 1, entry);
  resetSocial();
}
function editSocial(i: number) {
  socialEdit.value = i;
  socialForm.value = { ...f.value.social[i]! };
}
function removeSocial(i: number) {
  f.value.social.splice(i, 1);
  resetSocial();
}
function moveSocial(i: number, d: -1 | 1) {
  move(f.value.social, i, d);
  resetSocial();
}
</script>

<template>
  <BoPageHead :title="t('backoffice.footer.title')" />

  <section :aria-label="t('backoffice.footer.preview')" class="pv" data-test="footer-preview">
    <span class="pv__title">{{ t('backoffice.footer.preview') }}</span>
    <div class="pv__frame">
      <ViewerFooter :footer="f" :hero="draft.branding.hero" />
    </div>
  </section>

  <section class="bo-card">
    <AvSwitch v-model="f.enabled" :label="t('backoffice.footer.enabled')" :hint="t('backoffice.footer.enabledHint')" data-test="footer-enabled" />
    <AvSwitch v-model="f.poweredBy" :label="t('backoffice.footer.poweredBy')" data-test="powered-by" />
    <div class="bg">
      <AvSwitch v-model="ownColor" :label="t('backoffice.footer.ownColor')" :hint="t('backoffice.footer.ownColorHint')" />
      <input v-if="f.background" type="color" :value="f.background.toLowerCase()" :aria-label="t('backoffice.footer.color')" @input="setBg" />
    </div>
  </section>

  <template v-if="f.enabled">
    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.footer.company') }}</h2>
      <div class="grid2">
        <label class="bo-field"><span class="bo-field__label">{{ t('backoffice.footer.name') }}</span><AvInput v-model="f.company.name" maxlength="300" data-test="footer-company" /></label>
        <label class="bo-field"><span class="bo-field__label">{{ t('backoffice.footer.phone') }}</span><AvInput v-model="f.company.phone" maxlength="300" /></label>
        <label class="bo-field"><span class="bo-field__label">{{ t('backoffice.footer.email') }}</span><AvInput v-model="f.company.email" type="email" maxlength="300" /></label>
        <label class="bo-field is-wide"><span class="bo-field__label">{{ t('backoffice.footer.address') }}</span><textarea v-model="f.company.address" class="av-input" rows="3" maxlength="500" /></label>
      </div>
    </section>

    <section class="bo-card" data-test="footer-columns">
      <h2 class="bo-card__title">{{ t('backoffice.footer.columns') }}</h2>
      <EntryForm :title="colEdit === null ? t('backoffice.footer.columnNew') : t('backoffice.footer.columnEdit')" :valid="hasText(colForm)" :editing="colEdit !== null" :blocked="colBlocked" @submit="submitCol" @cancel="resetCol">
        <div class="bo-field">
          <span class="bo-field__label">{{ t('backoffice.footer.columnTitle') }}</span>
          <I18nInput id="col-form" v-model="colForm" />
        </div>
      </EntryForm>
      <ol v-if="f.columns.length" class="bo-list">
        <EntryRow
          v-for="(c, ci) in f.columns"
          :key="ci"
          :name="colName(c.title, ci)"
          :active="colEdit === ci"
          sortable
          :first="ci === 0"
          :last="ci === f.columns.length - 1"
          data-test="footer-column"
          @edit="editCol(ci)"
          @remove="removeCol(ci)"
          @up="moveCol(ci, -1)"
          @down="moveCol(ci, 1)"
        >
          <span class="entry">
            <span class="entry__name">{{ colName(c.title, ci) }}</span>
            <span class="entry__meta">{{ t('backoffice.footer.linkCount', { n: c.links.length }, c.links.length) }}</span>
          </span>
        </EntryRow>
      </ol>
      <p v-else class="bo-empty">{{ t('backoffice.footer.noColumns') }}</p>
    </section>

    <section class="bo-card" data-test="footer-links">
      <h2 class="bo-card__title">{{ t('backoffice.footer.links') }}</h2>
      <p class="bo-note">{{ t('backoffice.footer.linksHint') }}</p>
      <EntryForm :title="linkEdit === null ? t('backoffice.footer.linkNew') : t('backoffice.footer.linkEdit')" :valid="linkValid" :editing="linkEdit !== null" :blocked="linkBlocked" @submit="submitLink" @cancel="resetLink">
        <div class="bo-field">
          <label class="bo-field__label" for="link-target">{{ t('backoffice.footer.target') }}</label>
          <AvSelect id="link-target" v-model="linkTarget" :options="targetOptions" data-test="link-target" />
        </div>
        <div class="bo-field">
          <span class="bo-field__label">{{ t('backoffice.footer.linkText') }} · {{ t('backoffice.footer.url') }}</span>
          <FooterLinkEditor id="link-form" :link="linkForm" />
          <span v-if="hasText(linkForm.label) && !urlsOk" class="bo-field__error">{{ t('backoffice.footer.urlInvalid') }}</span>
        </div>
      </EntryForm>

      <div v-for="(c, ci) in f.columns" :key="`links-${ci}`" class="links-group">
        <p class="bo-list-head">{{ colName(c.title, ci) }}</p>
        <ul v-if="c.links.length" class="bo-list">
          <EntryRow
            v-for="(l, li) in c.links"
            :key="li"
            :name="linkName(l)"
            :active="isEditing(ci, li)"
            sortable
            :first="li === 0"
            :last="li === c.links.length - 1"
            data-test="footer-link-row"
            @edit="editLink(ci, li)"
            @remove="removeLink(ci, li)"
            @up="move(c.links, li, -1)"
            @down="move(c.links, li, 1)"
          >
            <span class="entry">
              <span class="entry__name">{{ linkName(l) }}</span>
              <span class="bo-id">{{ linkUrl(l) }}</span>
            </span>
          </EntryRow>
        </ul>
        <p v-else class="bo-empty">{{ t('backoffice.footer.noLinks') }}</p>
      </div>
      <div class="links-group">
        <p class="bo-list-head">{{ t('backoffice.footer.legal') }}</p>
        <ul v-if="f.legal.length" class="bo-list">
          <EntryRow
            v-for="(l, li) in f.legal"
            :key="li"
            :name="linkName(l)"
            :active="isEditing('legal', li)"
            sortable
            :first="li === 0"
            :last="li === f.legal.length - 1"
            data-test="legal-link"
            @edit="editLink('legal', li)"
            @remove="removeLink('legal', li)"
            @up="move(f.legal, li, -1)"
            @down="move(f.legal, li, 1)"
          >
            <span class="entry">
              <span class="entry__name">{{ linkName(l) }}</span>
              <span class="bo-id">{{ linkUrl(l) }}</span>
            </span>
          </EntryRow>
        </ul>
        <p v-else class="bo-empty">{{ t('backoffice.footer.noLinks') }}</p>
      </div>
    </section>

    <section class="bo-card" data-test="footer-social">
      <h2 class="bo-card__title">{{ t('backoffice.footer.social') }}</h2>
      <EntryForm :title="socialEdit === null ? t('backoffice.footer.socialNew') : t('backoffice.footer.socialEdit')" :valid="socialValid" :editing="socialEdit !== null" :blocked="socialBlocked" @submit="submitSocial" @cancel="resetSocial">
        <div class="bo-field">
          <span id="social-network" class="bo-field__label">{{ t('backoffice.footer.socialNetwork') }}</span>
          <div class="nets" role="radiogroup" aria-labelledby="social-network">
            <button
              v-for="n in SOCIAL_NETWORKS"
              :key="n"
              type="button"
              role="radio"
              class="net"
              :class="{ 'is-active': socialForm.network === n }"
              :aria-checked="socialForm.network === n"
              :disabled="socialTaken(n)"
              :title="SOCIAL[n].name"
              :data-network="n"
              @click="socialForm.network = n"
            >
              <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="SOCIAL[n].icon" /></svg>
              <span>{{ SOCIAL[n].name }}</span>
            </button>
          </div>
        </div>
        <label class="bo-field">
          <span class="bo-field__label">{{ t('backoffice.footer.socialUrl') }}</span>
          <AvInput v-model="socialForm.url" class="mono" :invalid="!!socialForm.url && !socialUrlOk" maxlength="500" placeholder="https://" data-test="social-url" />
          <span v-if="socialForm.url && !socialUrlOk" class="bo-field__error">{{ t('backoffice.footer.socialUrlInvalid') }}</span>
        </label>
      </EntryForm>
      <ol v-if="f.social.length" class="bo-list">
        <EntryRow
          v-for="(s, si) in f.social"
          :key="s.network"
          :name="SOCIAL[s.network].name"
          :active="socialEdit === si"
          sortable
          :first="si === 0"
          :last="si === f.social.length - 1"
          data-test="social-row"
          @edit="editSocial(si)"
          @remove="removeSocial(si)"
          @up="moveSocial(si, -1)"
          @down="moveSocial(si, 1)"
        >
          <svg class="net-icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="SOCIAL[s.network].icon" /></svg>
          <span class="entry">
            <span class="entry__name">{{ SOCIAL[s.network].name }}</span>
            <span class="bo-id">{{ s.url }}</span>
          </span>
        </EntryRow>
      </ol>
      <p v-else class="bo-empty">{{ t('backoffice.footer.socialEmpty') }}</p>
    </section>

    <section class="bo-card">
      <h2 class="bo-card__title">{{ t('backoffice.footer.copyright') }}</h2>
      <I18nInput id="copyright" v-model="f.copyright" placeholder="© {year} …" />
      <p class="bo-note">{{ t('backoffice.footer.copyrightHint') }}</p>
    </section>
  </template>
</template>

<style scoped>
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
.bo-field.is-wide {
  grid-column: 1 / -1;
}
.grid2 .av-input {
  padding: 9px 12px;
  font-size: 15px;
}
textarea.av-input {
  resize: vertical;
  font-family: var(--av-font);
}
.entry {
  min-width: 0;
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.entry__name {
  font-size: 14px;
  font-weight: 600;
}
.entry__meta {
  font-size: 12px;
  color: #5c5f6b;
}
.nets {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(88px, 1fr));
  gap: 6px;
}
.net {
  all: unset;
  box-sizing: border-box;
  cursor: pointer;
  display: flex;
  flex-direction: column;
  align-items: center;
  gap: 6px;
  padding: 10px 4px;
  background: #ffffff;
  border: 1px solid #e3e4e7;
  border-radius: 6px;
  text-align: center;
  font-size: 12px;
  color: #43454f;
}
.net svg {
  width: 22px;
  height: 22px;
  fill: #1b1d26;
}
.net:hover {
  border-color: #1b1d26;
}
.net.is-active {
  border-color: #00a587;
  box-shadow: inset 0 0 0 1px #00a587;
}
.net:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.net:disabled {
  cursor: default;
  opacity: 0.35;
  border-color: #e3e4e7;
}
.net-icon {
  flex: none;
  width: 22px;
  height: 22px;
  fill: #1b1d26;
}
.links-group {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.pv {
  display: flex;
  flex-direction: column;
  gap: 12px;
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
  /* Schmal: kleinere Zellen, sonst steht das Raster in zwei Spalten und das Formular wird sehr lang */
  .nets {
    grid-template-columns: repeat(auto-fill, minmax(64px, 1fr));
  }
  .net {
    font-size: 11px;
  }
}
</style>
