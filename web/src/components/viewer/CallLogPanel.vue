<script setup lang="ts">
/**
 * Verstecktes Aufrufprotokoll: jeder Aufruf an Axon Core mit Anlass, Pfad (Kennungen dekodiert),
 * Status, Dauer und Größe. Öffnen mit ?aufrufe=1 oder Alt+Umschalt+A; bleibt für die Sitzung offen.
 */
import { computed, onBeforeUnmount, onMounted, ref, watch } from 'vue';
import { useRoute } from 'vue-router';
import { callLog, clearCallLog } from '../../stores/callLog';

const KEY = 'av-call-log';
const route = useRoute();
const open = ref(sessionStorage.getItem(KEY) === '1');
watch(open, (o) => (o ? sessionStorage.setItem(KEY, '1') : sessionStorage.removeItem(KEY)));
watch(
  () => route.query.aufrufe,
  (q) => {
    if (q === '1') open.value = true;
  },
  { immediate: true },
);

function onKey(e: KeyboardEvent) {
  if (e.altKey && e.shiftKey && e.code === 'KeyA') {
    e.preventDefault();
    open.value = !open.value;
  }
}
onMounted(() => window.addEventListener('keydown', onKey));
onBeforeUnmount(() => window.removeEventListener('keydown', onKey));

const totals = computed(() => ({
  n: callLog.value.length,
  ms: callLog.value.reduce((s, c) => s + c.ms, 0),
  bytes: callLog.value.reduce((s, c) => s + c.bytes, 0),
}));
const size = (b: number) => (b >= 1048576 ? `${(b / 1048576).toFixed(1)} MB` : b >= 1024 ? `${Math.round(b / 1024)} kB` : `${b} B`);
const time = (d: Date) => d.toLocaleTimeString('de-DE', { hour12: false }) + `.${String(d.getMilliseconds()).padStart(3, '0')}`;
</script>

<template>
  <aside v-if="open" class="cl" aria-label="Aufrufprotokoll" data-test="call-log">
    <header class="cl__head">
      <strong>Aufrufe an Axon Core</strong>
      <span class="cl__totals">{{ totals.n }} · {{ (totals.ms / 1000).toFixed(1) }} s gesamt · {{ size(totals.bytes) }}</span>
      <button type="button" class="cl__btn" @click="clearCallLog">Leeren</button>
      <button type="button" class="cl__btn" aria-label="Schließen" @click="open = false">✕</button>
    </header>
    <p class="cl__hint">Alt+Umschalt+A blendet ein und aus. Neueste oben. Dauer ist die Antwortzeit inklusive Übertragung.</p>
    <ol class="cl__list">
      <li v-for="c in callLog" :key="c.n" class="cl__row" :class="{ 'is-error': c.status === 0 || c.status >= 400 }" data-test="call-log-row">
        <div class="cl__line">
          <span class="cl__n">#{{ c.n }}</span>
          <span class="cl__reason">{{ c.reason ?? 'ohne Anlass' }}</span>
          <span class="cl__status">{{ c.status || 'Abbruch' }}</span>
          <span class="cl__ms">{{ c.ms }} ms</span>
          <span class="cl__bytes">{{ size(c.bytes) }}</span>
        </div>
        <div class="cl__path" :title="c.url"><b>{{ c.method }}</b> {{ c.decoded }}</div>
        <div class="cl__meta">{{ time(c.at) }}<template v-if="c.error"> · {{ c.error }}</template></div>
      </li>
      <li v-if="!callLog.length" class="cl__empty">Noch keine Aufrufe.</li>
    </ol>
  </aside>
</template>

<style scoped>
.cl {
  position: fixed;
  right: 12px;
  bottom: 12px;
  z-index: 3000;
  width: min(560px, calc(100vw - 24px));
  max-height: min(70vh, 640px);
  display: flex;
  flex-direction: column;
  background: #1b1d26;
  color: #e9eaee;
  font: 12px/1.45 ui-monospace, 'Cascadia Mono', Menlo, monospace;
  box-shadow: 0 18px 48px rgba(0, 0, 0, 0.35);
}
.cl__head {
  display: flex;
  align-items: center;
  gap: 10px;
  padding: 10px 12px;
  border-bottom: 1px solid #34374a;
}
.cl__head strong {
  font-size: 13px;
}
.cl__totals {
  margin-right: auto;
  color: #a7aabb;
}
.cl__btn {
  all: unset;
  cursor: pointer;
  padding: 2px 8px;
  border: 1px solid #4a4d63;
  color: #e9eaee;
}
.cl__btn:hover {
  background: #2c2f40;
}
.cl__btn:focus-visible {
  outline: 2px solid #00a587;
}
.cl__hint {
  margin: 0;
  padding: 6px 12px;
  color: #8a8da0;
  border-bottom: 1px solid #34374a;
}
.cl__list {
  list-style: none;
  margin: 0;
  padding: 0;
  overflow: auto;
}
.cl__row {
  padding: 8px 12px;
  border-bottom: 1px solid #2a2d3c;
}
.cl__row.is-error .cl__status {
  color: #ff8a80;
}
.cl__line {
  display: flex;
  gap: 10px;
}
.cl__n {
  color: #8a8da0;
}
.cl__reason {
  color: #5fd4bd;
  margin-right: auto;
}
.cl__status {
  color: #a5d6a7;
}
.cl__path {
  margin-top: 2px;
  overflow-wrap: anywhere;
}
.cl__meta {
  color: #8a8da0;
}
.cl__empty {
  padding: 12px;
  color: #8a8da0;
}
</style>
