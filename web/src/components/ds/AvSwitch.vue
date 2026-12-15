<script setup lang="ts">
/** Schalter des Design Systems (bundle.js, Switch), als role="switch" bedienbar. */
defineProps<{ label: string; hint?: string; disabled?: boolean }>();
const model = defineModel<boolean>({ required: true });
</script>

<template>
  <button
    type="button"
    role="switch"
    class="av-switch"
    :aria-checked="model"
    :disabled="disabled"
    @click="model = !model"
  >
    <span class="av-switch__track" :class="{ 'is-on': model }"><span class="av-switch__thumb" /></span>
    <span class="av-switch__text">
      <span class="av-switch__label">{{ label }}</span>
      <span v-if="hint" class="av-switch__hint">{{ hint }}</span>
    </span>
  </button>
</template>

<style>
.av-switch {
  all: unset;
  display: inline-flex;
  align-items: center;
  gap: 12px;
  cursor: pointer;
}
.av-switch:disabled {
  cursor: not-allowed;
  opacity: 0.5;
}
.av-switch:focus-visible {
  outline: 2px solid #1c5db3;
  outline-offset: 2px;
}
.av-switch__track {
  width: 44px;
  height: 24px;
  flex-shrink: 0;
  border-radius: 999px;
  background: #cbccd2;
  position: relative;
  transition: background-color 240ms var(--av-ease);
}
.av-switch__track.is-on {
  background: #00a587;
}
.av-switch__thumb {
  position: absolute;
  top: 3px;
  left: 3px;
  width: 18px;
  height: 18px;
  border-radius: 999px;
  background: #fff;
  box-shadow: 0 1px 2px rgba(27, 29, 38, 0.06);
  transition: left 240ms var(--av-ease);
}
.av-switch__track.is-on .av-switch__thumb {
  left: 23px;
}
.av-switch__text {
  display: flex;
  flex-direction: column;
  gap: 2px;
}
.av-switch__label {
  font-size: 14px;
  color: #43454f;
}
.av-switch__hint {
  font-size: 12px;
  color: #82848f;
}
</style>
