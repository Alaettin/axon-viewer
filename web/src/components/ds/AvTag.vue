<script setup lang="ts">
/** Tag des Design Systems (bundle.js, Tag). */
withDefaults(defineProps<{ tone?: 'neutral' | 'brand' | 'blue' }>(), { tone: 'neutral' });
</script>

<template>
  <span class="av-tag" :class="`av-tag--${tone}`"><slot /></span>
</template>

<style>
.av-tag {
  display: inline-flex;
  align-items: center;
  height: 26px;
  padding: 0 12px;
  border-radius: 999px;
  font-size: 12px;
  font-weight: 600;
  letter-spacing: 0.02em;
  font-family: var(--av-font);
  white-space: nowrap;
}
.av-tag--neutral {
  background: #efefef;
  color: #1b1d26;
}
.av-tag--brand {
  background: var(--av-primary-tint);
  color: #006353;
}
.av-tag--blue {
  background: var(--av-hero-tint);
  color: var(--av-hero);
}
</style>
