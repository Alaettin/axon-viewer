<script setup lang="ts">
/** Beschriftung, Hinweis und Fehler um ein Eingabefeld (bundle.js, Field). */
defineProps<{ label: string; for: string; hint?: string; error?: string | null }>();
</script>

<template>
  <div class="av-field">
    <label :for="$props.for" class="av-field__label">{{ label }}</label>
    <slot />
    <span v-if="error" class="av-field__error" role="alert">{{ error }}</span>
    <span v-else-if="hint" class="av-field__hint">{{ hint }}</span>
  </div>
</template>

<style>
.av-field {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.av-field__label {
  font-size: 14px;
  font-weight: 600;
  color: #1b1d26;
}
.av-field__hint {
  font-size: 13px;
  color: #43454f;
}
.av-field__error {
  font-size: 13px;
  color: #c93c3c;
}
</style>
