<script setup lang="ts">
/** Auswahlkarten für Varianten (Kopf, Spezialkacheln): kleines Schema, Name, ein Satz. Radiogruppe für Tastatur und Vorleser. */
import { useId } from 'vue';

defineProps<{
  label: string;
  options: { value: string; label: string; desc: string }[];
  /** Schlüssel des Schemas: `${group}-${value}`, z. B. header-stage */
  group: string;
}>();
const model = defineModel<string>({ required: true });
const name = useId();

/* Schemata als Rechtecke in einem 120 × 72-Feld: [x, y, w, h, Ton] mit Ton p = Primär, h = Hero, m = Mitte, l = hell */
type R = [number, number, number, number, 'p' | 'h' | 'm' | 'l'];
const SCHEMES: Record<string, R[]> = {
  'header-stage': [[8, 12, 40, 4, 'p'], [8, 20, 56, 10, 'm'], [8, 36, 30, 6, 'l'], [8, 56, 30, 8, 'p'], [76, 8, 36, 40, 'l'], [76, 52, 10, 10, 'm']],
  'header-band': [[0, 0, 120, 44, 'h'], [8, 12, 34, 4, 'l'], [8, 20, 50, 9, 'l'], [8, 34, 26, 6, 'p'], [74, 10, 38, 52, 'l'], [80, 54, 26, 4, 'm']],
  'header-compact': [[8, 22, 28, 28, 'l'], [44, 26, 34, 4, 'p'], [44, 33, 40, 9, 'm'], [44, 45, 26, 4, 'l'], [90, 30, 22, 10, 'p']],
  'nameplate-card': [[0, 8, 40, 56, 'l'], [6, 14, 28, 8, 'm'], [6, 28, 24, 5, 'p'], [48, 14, 30, 6, 'm'], [84, 14, 30, 6, 'm'], [48, 30, 30, 6, 'm'], [84, 30, 30, 6, 'm'], [48, 46, 30, 6, 'm'], [84, 46, 30, 6, 'm']],
  'nameplate-sheet': [[8, 10, 24, 4, 'p'], [8, 20, 46, 4, 'm'], [8, 30, 46, 4, 'm'], [8, 40, 46, 4, 'm'], [66, 10, 34, 4, 'p'], [66, 20, 46, 4, 'm'], [66, 30, 46, 4, 'm'], [66, 40, 46, 4, 'm'], [66, 50, 46, 4, 'm']],
  'technical-keyfigures': [[4, 8, 25, 18, 'l'], [32, 8, 25, 18, 'l'], [60, 8, 25, 18, 'l'], [88, 8, 28, 18, 'l'], [4, 34, 32, 4, 'p'], [4, 42, 32, 4, 'm'], [4, 50, 32, 4, 'm'], [44, 34, 32, 4, 'p'], [44, 42, 32, 4, 'm'], [84, 34, 32, 4, 'p'], [84, 42, 32, 4, 'm']],
  'technical-table': [[8, 8, 40, 8, 'l'], [56, 9, 14, 6, 'p'], [74, 9, 14, 6, 'm'], [8, 22, 104, 6, 'l'], [8, 32, 60, 4, 'm'], [96, 32, 16, 4, 'm'], [8, 42, 60, 4, 'm'], [96, 42, 16, 4, 'm'], [8, 52, 60, 4, 'm'], [96, 52, 16, 4, 'm']],
  'handover-grouped': [[0, 8, 120, 6, 'l'], [8, 18, 8, 10, 'p'], [22, 20, 50, 5, 'm'], [96, 19, 18, 8, 'p'], [0, 34, 120, 6, 'l'], [8, 44, 8, 10, 'p'], [22, 46, 50, 5, 'm'], [96, 45, 18, 8, 'p']],
  'handover-library': [[4, 10, 25, 30, 'l'], [32, 10, 25, 30, 'l'], [60, 10, 25, 30, 'l'], [88, 10, 28, 30, 'l'], [4, 44, 20, 4, 'm'], [32, 44, 20, 4, 'm'], [60, 44, 20, 4, 'm'], [88, 44, 20, 4, 'm'], [4, 54, 25, 7, 'p'], [32, 54, 25, 7, 'p'], [60, 54, 25, 7, 'p'], [88, 54, 28, 7, 'p']],
  'handover-featured': [[6, 8, 28, 40, 'l'], [40, 12, 30, 4, 'p'], [40, 20, 34, 8, 'm'], [40, 48, 22, 7, 'p'], [82, 10, 34, 4, 'm'], [82, 20, 34, 4, 'm'], [82, 30, 34, 4, 'm'], [82, 40, 34, 4, 'm']],
  'carbon-bar': [[8, 14, 30, 20, 'm'], [8, 40, 30, 4, 'l'], [48, 26, 46, 8, 'p'], [95, 26, 17, 8, 'h'], [48, 42, 20, 4, 'm'], [80, 42, 20, 4, 'm']],
  'carbon-panel': [[0, 0, 44, 72, 'h'], [8, 20, 26, 16, 'l'], [52, 14, 40, 4, 'm'], [52, 22, 60, 5, 'p'], [52, 36, 30, 4, 'm'], [52, 44, 24, 5, 'h']],
};
const FILL = { p: 'var(--vp-p)', h: 'var(--vp-h)', m: '#b9bbc3', l: '#e3e4e7' } as const;
</script>

<template>
  <div class="vp" role="radiogroup" :aria-label="label">
    <label v-for="o in options" :key="o.value" class="vp__opt" :class="{ 'is-active': model === o.value }" :data-test="`variant-${group}-${o.value}`">
      <input v-model="model" class="sr" type="radio" :name="name" :value="o.value" />
      <svg class="vp__scheme" viewBox="0 0 120 72" aria-hidden="true">
        <rect width="120" height="72" fill="#f7f7f8" />
        <rect v-for="(r, i) in SCHEMES[`${group}-${o.value}`] ?? []" :key="i" :x="r[0]" :y="r[1]" :width="r[2]" :height="r[3]" :fill="FILL[r[4]]" />
      </svg>
      <span class="vp__label">{{ o.label }}</span>
      <span class="vp__desc">{{ o.desc }}</span>
    </label>
  </div>
</template>

<style scoped>
.vp {
  --vp-p: #00a587;
  --vp-h: #1c5db3;
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(190px, 1fr));
  gap: 12px;
}
.vp__opt {
  cursor: pointer;
  display: flex;
  flex-direction: column;
  gap: 6px;
  padding: 12px;
  border: 1px solid #cbccd2;
  background: #ffffff;
  transition:
    border-color 160ms ease,
    box-shadow 160ms ease;
}
.vp__opt:hover {
  border-color: #1b1d26;
}
.vp__opt.is-active {
  border-color: #00a587;
  box-shadow: inset 0 0 0 1px #00a587;
}
.vp__opt:has(input:focus-visible) {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.vp__scheme {
  width: 100%;
  height: auto;
  display: block;
  margin-bottom: 4px;
}
.vp__label {
  font-size: 15px;
  font-weight: 700;
}
.vp__opt.is-active .vp__label::after {
  content: ' ✓';
  color: #00846d;
}
.vp__desc {
  font-size: 13px;
  line-height: 1.45;
  color: #43454f;
}
</style>
