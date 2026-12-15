<script setup lang="ts">
/** Eingabefeld des Design Systems (bundle.js, Input). */
defineProps<{ id?: string; placeholder?: string; type?: string; invalid?: boolean; disabled?: boolean; autocomplete?: string }>();
const model = defineModel<string>({ default: '' });
</script>

<template>
  <input
    :id="id"
    v-model="model"
    class="av-input"
    :class="{ 'is-invalid': invalid }"
    :type="type ?? 'text'"
    :placeholder="placeholder"
    :disabled="disabled"
    :autocomplete="autocomplete"
    :aria-invalid="invalid || undefined"
  />
</template>

<style>
.av-input {
  font-family: var(--av-font);
  font-size: 16px;
  color: #1b1d26;
  background: #ffffff;
  border: 1px solid #cbccd2;
  border-radius: 0;
  padding: 12px 14px;
  width: 100%;
  outline: none;
  transition:
    border-color 150ms var(--av-ease),
    box-shadow 150ms var(--av-ease);
}
.av-input:focus {
  border-color: #1c5db3;
  box-shadow: 0 0 0 3px rgba(28, 93, 179, 0.35);
  outline: none;
}
.av-input.is-invalid {
  border-color: #c93c3c;
}
.av-input:disabled {
  background: #efefef;
}
.av-input::placeholder {
  color: #82848f;
}
</style>
