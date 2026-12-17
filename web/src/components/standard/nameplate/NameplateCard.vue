<script setup lang="ts">
/** Typenschild, Variante „Ausweis“: Herkunft links auf ruhiger Fläche, alle übrigen Angaben rechts. */
import { computed, ref } from 'vue';
import { useI18n } from 'vue-i18n';
import NameplateFoot from './NameplateFoot.vue';
import { fieldLabel, MONO_FIELDS } from './fieldLabel';
import type { StandardModel } from '../../../domain/standardModel';

const props = defineProps<{ nameplate: NonNullable<StandardModel['nameplate']> }>();
const i18n = useI18n();
const { t } = i18n;
const logoFailed = ref(false);
const ORIGIN = ['manufacturer', 'dateOfManufacture', 'origin'];
const get = (k: string) => props.nameplate.fields.find((f) => f.key === k)?.value;
const rest = computed(() => props.nameplate.fields.filter((f) => !ORIGIN.includes(f.key)));
</script>

<template>
  <div class="nc">
    <div class="nc__main">
      <aside class="nc__origin">
        <div v-if="nameplate.logo && !logoFailed" class="nc__logo"><img :src="nameplate.logo" :alt="t('standard.nameplate.logo')" @error="logoFailed = true" /></div>
        <div v-if="get('manufacturer')">
          <div class="eyebrow">{{ t('standard.field.manufacturer') }}</div>
          <div class="nc__maker">{{ get('manufacturer') }}</div>
        </div>
        <div v-if="get('dateOfManufacture') || get('origin')" class="nc__pair">
          <div v-if="get('dateOfManufacture')">
            <div class="eyebrow">{{ t('standard.nameplate.made') }}</div>
            <div class="nc__fact">{{ get('dateOfManufacture') }}</div>
          </div>
          <div v-if="get('origin')">
            <div class="eyebrow">{{ t('standard.nameplate.madeIn') }}</div>
            <div class="nc__fact">{{ get('origin') }}</div>
          </div>
        </div>
      </aside>
      <dl v-if="rest.length" class="nc__grid">
        <div v-for="f in rest" :key="f.key">
          <dt>{{ fieldLabel(i18n, f) }}</dt>
          <dd :class="{ mono: MONO_FIELDS.has(f.key) }">{{ f.value }}</dd>
        </div>
      </dl>
    </div>
    <NameplateFoot :nameplate="nameplate" />
  </div>
</template>

<style scoped>
.nc {
  display: flex;
  flex-direction: column;
  gap: 24px;
}
.nc__main {
  display: flex;
  margin: 0 -32px;
  border-top: 1px solid var(--av-line);
}
.nc__origin {
  flex: 0 0 300px;
  background: #f7f7f8;
  padding: 28px 32px;
  display: flex;
  flex-direction: column;
  gap: 18px;
  box-sizing: border-box;
}
.nc__logo {
  height: 64px;
  background: #ffffff;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 10px 16px;
}
.nc__logo img {
  max-width: 100%;
  max-height: 100%;
  object-fit: contain;
}
.nc__maker {
  font-family: var(--av-font-heading);
  font-size: 20px;
  font-weight: var(--av-heading-strong);
  margin-top: 6px;
  overflow-wrap: anywhere;
}
.nc__pair {
  display: flex;
  flex-wrap: wrap;
  gap: 16px 24px;
}
.nc__fact {
  font-size: 17px;
  font-weight: 600;
  margin-top: 6px;
}
.nc__grid {
  flex: 1 1 auto;
  min-width: 0;
  margin: 0;
  padding: 14px 32px 0;
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 0 40px;
  align-content: start;
}
.nc__grid > div {
  padding: 14px 0;
  border-bottom: 1px solid var(--av-line);
}
dt {
  font-size: 13px;
  color: var(--av-muted);
}
dd {
  margin: 4px 0 0;
  font-size: 17px;
  font-weight: 600;
  overflow-wrap: anywhere;
}
dd.mono {
  font-size: 16px;
  font-weight: 500;
}
@container tile (max-width: 700px) {
  .nc__main {
    flex-direction: column;
    margin: 0 -20px;
  }
  .nc__origin {
    flex: none;
    padding: 20px;
  }
  .nc__grid {
    padding: 4px 20px 0;
    gap: 0 16px;
  }
  dd {
    font-size: 15px;
  }
}
</style>
