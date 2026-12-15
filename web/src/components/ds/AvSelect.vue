<script setup lang="ts">
/** Native Auswahl mit Rahmen und Pfeil des Design Systems (bundle.js, Select). */
defineProps<{ id?: string; options: { value: string; label: string }[] }>();
const model = defineModel<string>({ required: true });
</script>

<template>
  <div class="av-select">
    <select :id="id" v-model="model">
      <option v-for="o in options" :key="o.value" :value="o.value">{{ o.label }}</option>
    </select>
    <span aria-hidden="true" class="av-select__chevron">▼</span>
  </div>
</template>

<style>
.av-select {
  position: relative;
  width: 100%;
}
.av-select select {
  appearance: none;
  font-family: var(--av-font);
  font-size: 16px;
  color: #1b1d26;
  background: #ffffff;
  border: 1px solid #cbccd2;
  border-radius: 0;
  padding: 12px 40px 12px 14px;
  width: 100%;
  outline: none;
  cursor: pointer;
  transition:
    border-color 150ms var(--av-ease),
    box-shadow 150ms var(--av-ease);
}
.av-select select:focus {
  border-color: #1c5db3;
  box-shadow: 0 0 0 3px rgba(28, 93, 179, 0.35);
}
.av-select__chevron {
  position: absolute;
  right: 14px;
  top: 50%;
  transform: translateY(-50%);
  pointer-events: none;
  color: #82848f;
  font-size: 12px;
}
</style>
