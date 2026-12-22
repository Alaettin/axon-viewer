<script setup lang="ts">
/** Anschrift und Kennzeichnungen des Typenschilds, gemeinsam für beide Varianten. */
import { ref } from 'vue';
import { useI18n } from 'vue-i18n';
import type { StandardModel } from '../../../domain/standardModel';

defineProps<{ nameplate: NonNullable<StandardModel['nameplate']> }>();
const { t } = useI18n();
/* Bis das Bild da ist (Axon Core braucht dafür Sekunden) und wenn es fehlt, steht der Name */
const loadedMarks = ref(new Set<number>());
const failedMarks = ref(new Set<number>());
</script>

<template>
  <div v-if="nameplate.address || nameplate.markings.length" class="nf">
    <div v-if="nameplate.address" class="nf__address">
      <span class="eyebrow">{{ t('standard.nameplate.address') }}</span>
      <span>{{ nameplate.address }}</span>
    </div>
    <div v-if="nameplate.markings.length" class="nf__marks">
      <span class="eyebrow">{{ t('standard.nameplate.markings') }}</span>
      <ul>
        <li
          v-for="(m, i) in nameplate.markings"
          :key="i"
          :title="[m.certificate && t('standard.nameplate.certificate', { id: m.certificate }), m.validUntil && t('standard.nameplate.validUntil', { date: m.validUntil })].filter(Boolean).join(' · ') || undefined"
        >
          <img v-if="m.image && !failedMarks.has(i)" v-show="loadedMarks.has(i)" :src="m.image" :alt="m.name" @load="loadedMarks.add(i)" @error="failedMarks.add(i)" />
          <span v-if="!loadedMarks.has(i)" class="nf__mark-name">{{ m.name }}</span>
        </li>
      </ul>
    </div>
  </div>
</template>

<style scoped>
.nf {
  display: flex;
  flex-wrap: wrap;
  gap: 20px 48px;
  padding-top: 20px;
  border-top: 1px solid var(--av-line);
}
.nf__address,
.nf__marks {
  display: flex;
  flex-direction: column;
  gap: 10px;
  font-size: calc(var(--av-base-size) - 1px);
  min-width: 0;
}
.nf__address {
  flex: 1 1 240px;
}
.nf__marks {
  flex: 2 1 320px;
}
ul {
  list-style: none;
  margin: 0;
  padding: 0;
  display: flex;
  flex-wrap: wrap;
  gap: 10px;
}
li {
  display: inline-flex;
  align-items: center;
  min-height: 44px;
  padding: 6px 12px;
  border: 1px solid var(--av-line-strong);
  border-radius: 4px;
  background: #ffffff;
}
li img {
  height: 30px;
  width: auto;
  max-width: 80px;
  object-fit: contain;
}
.nf__mark-name {
  font-size: 14px;
  font-weight: 700;
  letter-spacing: 0.02em;
}
</style>
