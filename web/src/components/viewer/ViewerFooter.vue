<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import { mdiAlphaX, mdiEmailOutline, mdiFacebook, mdiInstagram, mdiLinkedin, mdiPhoneOutline, mdiYoutube } from '@mdi/js';
import { linkUrlIn, onColor, SOCIAL_NETWORKS, textIn, type FooterLink, type FooterSettings, type SocialNetwork } from '@axon-viewer/shared';
import { usePublicConfig } from '../../composables/usePublicConfig';
import PoweredBy from './PoweredBy.vue';

/**
 * Fußzeile wie auf Kundenseiten: Firma, Linkspalten, Social Media, Rechtliches, Copyright.
 * Ohne eingeschaltete Fußzeile bleibt nur „Powered by AXON“, sofern gewünscht.
 * Mit `footer` zeigt sie einen Entwurf (Vorschau im Backoffice).
 */
const props = defineProps<{ footer?: FooterSettings; hero?: string }>();
const { t, locale } = useI18n();
const { config } = usePublicConfig();

const f = computed(() => props.footer ?? config.value.footer);
const bg = computed(() => f.value.background ?? props.hero ?? config.value.branding.hero);
const fg = computed(() => onColor(bg.value));
const ICONS: Partial<Record<SocialNetwork, string>> = { linkedin: mdiLinkedin, youtube: mdiYoutube, x: mdiAlphaX, instagram: mdiInstagram, facebook: mdiFacebook };
const NAMES: Record<SocialNetwork, string> = { linkedin: 'LinkedIn', youtube: 'YouTube', x: 'X', instagram: 'Instagram', facebook: 'Facebook', xing: 'XING' };
const social = computed(() => SOCIAL_NETWORKS.filter((n) => f.value.social[n]).map((n) => ({ n, url: f.value.social[n], icon: ICONS[n], name: NAMES[n] })));
const resolve = (l: FooterLink) => {
  const url = linkUrlIn(l, locale.value);
  return { label: textIn(l.label, locale.value) || url, url };
};
const columns = computed(() =>
  f.value.columns
    .map((c) => ({ title: textIn(c.title, locale.value), links: c.links.map(resolve).filter((l) => l.url) }))
    .filter((c) => c.title || c.links.length),
);
const legal = computed(() => f.value.legal.map(resolve).filter((l) => l.url));
const copyright = computed(() => textIn(f.value.copyright, locale.value).replace('{year}', String(new Date().getFullYear())));
const company = computed(() => f.value.company);
const hasCompany = computed(() => !!(company.value.name || company.value.address || company.value.phone || company.value.email));
const isExternal = (url: string) => /^https?:/i.test(url);
const tel = (p: string) => `tel:${p.replace(/[^\d+]/g, '')}`;
</script>

<template>
  <footer v-if="f.enabled" class="vf" :class="{ 'is-dark': fg.isWhite }" :style="{ '--vf-bg': bg, '--vf-fg': fg.hex }" data-test="footer">
    <div class="vf__inner">
      <div v-if="hasCompany || columns.length" class="vf__top">
        <div v-if="hasCompany" class="vf__company">
          <strong v-if="company.name" class="vf__name">{{ company.name }}</strong>
          <address v-if="company.address" class="vf__address">{{ company.address }}</address>
          <a v-if="company.phone" class="vf__contact" :href="tel(company.phone)">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiPhoneOutline" /></svg>{{ company.phone }}
          </a>
          <a v-if="company.email" class="vf__contact" :href="`mailto:${company.email}`">
            <svg viewBox="0 0 24 24" aria-hidden="true"><path :d="mdiEmailOutline" /></svg>{{ company.email }}
          </a>
        </div>
        <nav v-for="(c, i) in columns" :key="i" class="vf__col" :aria-label="c.title || undefined">
          <h2 v-if="c.title" class="vf__col-title">{{ c.title }}</h2>
          <ul>
            <li v-for="(l, j) in c.links" :key="j">
              <a :href="l.url" :target="isExternal(l.url) ? '_blank' : undefined" :rel="isExternal(l.url) ? 'noopener' : undefined">{{ l.label }}</a>
            </li>
          </ul>
        </nav>
      </div>

      <div v-if="social.length" class="vf__social">
        <a v-for="s in social" :key="s.n" :href="s.url" target="_blank" rel="noopener" :aria-label="s.name" :title="s.name" class="vf__icon">
          <svg v-if="s.icon" viewBox="0 0 24 24" aria-hidden="true"><path :d="s.icon" /></svg>
          <span v-else class="vf__icon-text" aria-hidden="true">{{ s.name }}</span>
        </a>
      </div>

      <div class="vf__bottom">
        <span v-if="copyright" class="vf__copy">{{ copyright }}</span>
        <ul v-if="legal.length" class="vf__legal">
          <li v-for="(l, i) in legal" :key="i">
            <a :href="l.url" :target="isExternal(l.url) ? '_blank' : undefined" :rel="isExternal(l.url) ? 'noopener' : undefined">{{ l.label }}</a>
          </li>
        </ul>
        <PoweredBy v-if="f.poweredBy" class="vf__powered" :on-dark="fg.isWhite" />
      </div>
    </div>
  </footer>
  <footer v-else-if="f.poweredBy" class="vf-min"><PoweredBy /></footer>
</template>

<style scoped>
.vf {
  background: var(--vf-bg);
  color: var(--vf-fg);
  --vf-soft: color-mix(in srgb, var(--vf-fg) 76%, transparent);
  --vf-line: color-mix(in srgb, var(--vf-fg) 20%, transparent);
}
.vf__inner {
  max-width: 1440px;
  margin: 0 auto;
  padding: 56px 32px 32px;
  display: flex;
  flex-direction: column;
  gap: 32px;
}
.vf__top {
  display: grid;
  grid-template-columns: repeat(auto-fit, minmax(180px, 1fr));
  gap: 32px;
}
.vf__company {
  display: flex;
  flex-direction: column;
  gap: 8px;
  font-size: 14px;
}
.vf__name {
  font-family: var(--av-font-heading);
  font-size: 18px;
  font-weight: var(--av-heading-weight);
}
.vf__address {
  font-style: normal;
  white-space: pre-line;
  color: var(--vf-soft);
  line-height: 1.5;
}
.vf__contact {
  display: inline-flex;
  align-items: center;
  gap: 8px;
}
.vf__contact svg {
  width: 18px;
  height: 18px;
  fill: currentColor;
}
.vf__col-title {
  margin: 0 0 12px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: var(--av-eyebrow-tracking);
  text-transform: uppercase;
  color: var(--vf-soft);
}
.vf ul {
  list-style: none;
  margin: 0;
  padding: 0;
}
.vf__col li + li {
  margin-top: 8px;
}
.vf a {
  color: inherit;
  text-decoration: none;
  font-size: 14px;
}
.vf a:hover {
  color: inherit;
  text-decoration: underline;
  text-underline-offset: 3px;
}
.vf a:focus-visible {
  outline: 2px solid currentColor;
  outline-offset: 2px;
}
.vf__social {
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
.vf .vf__icon {
  width: 40px;
  height: 40px;
  border-radius: 999px;
  border: 1px solid var(--vf-line);
  display: inline-flex;
  align-items: center;
  justify-content: center;
}
.vf .vf__icon:hover {
  text-decoration: none;
  background: var(--vf-line);
}
.vf__icon svg {
  width: 20px;
  height: 20px;
  fill: currentColor;
}
.vf__icon-text {
  font-size: 10px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
.vf__bottom {
  display: flex;
  flex-wrap: wrap;
  align-items: center;
  gap: 12px 24px;
  padding-top: 20px;
  border-top: 1px solid var(--vf-line);
  font-size: 13px;
  color: var(--vf-soft);
}
.vf__legal {
  display: flex;
  flex-wrap: wrap;
  gap: 8px 20px;
}
.vf__legal a {
  font-size: 13px;
}
.vf__powered {
  margin-left: auto;
}
.vf-min {
  padding: 24px 20px 32px;
  font-size: 13px;
  color: var(--av-muted);
  text-align: center;
}
@media (max-width: 759px) {
  .vf__inner {
    padding: 40px 20px 28px;
    gap: 24px;
  }
  .vf__top {
    grid-template-columns: 1fr;
    gap: 28px;
    text-align: center;
  }
  .vf__company {
    align-items: center;
  }
  .vf__social,
  .vf__legal {
    justify-content: center;
  }
  .vf__bottom {
    flex-direction: column;
    gap: 14px;
    text-align: center;
  }
  .vf__powered {
    margin-left: 0;
  }
}
</style>
