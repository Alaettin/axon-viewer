<script setup lang="ts">
/** Status-Badge des Design Systems (bundle.js, Badge). */
withDefaults(defineProps<{ tone?: 'success' | 'info' | 'warning' | 'critical' | 'neutral'; dot?: boolean }>(), { tone: 'success', dot: false });
</script>

<template>
  <span class="av-badge" :class="`av-badge--${tone}`"><span v-if="dot" class="av-badge__dot" /><slot /></span>
</template>

<style>
.av-badge {
  display: inline-flex;
  align-items: center;
  gap: 6px;
  height: 22px;
  padding: 0 10px;
  border-radius: 2px;
  font-size: 12px;
  font-weight: 700;
  letter-spacing: 0.06em;
  text-transform: uppercase;
  white-space: nowrap;
  font-family: var(--av-font);
}
.av-badge__dot {
  width: 6px;
  height: 6px;
  border-radius: 999px;
  background: currentColor;
}
.av-badge--success {
  background: #00a587;
  color: #fff;
}
.av-badge--info {
  background: #1c5db3;
  color: #fff;
}
.av-badge--warning {
  background: #f77039;
  color: #1b1d26;
}
.av-badge--critical {
  background: #c93c3c;
  color: #fff;
}
.av-badge--neutral {
  background: #1b1d26;
  color: #fff;
}
</style>
