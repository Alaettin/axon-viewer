<script setup lang="ts">
/**
 * Button des Neoception Design Systems (bundle.js, Button) auf Vuetifys VBtn.
 * Größen und Varianten tragen die Werte aus dem Bundle; Primärfarbe und Form kommen aus dem Branding.
 */
import type { RouteLocationRaw } from 'vue-router';

withDefaults(
  defineProps<{
    variant?: 'primary' | 'secondary' | 'outline' | 'ghost' | 'inverse';
    size?: 'sm' | 'md' | 'lg';
    fullWidth?: boolean;
    disabled?: boolean;
    loading?: boolean;
    href?: string;
    to?: RouteLocationRaw;
    target?: string;
    type?: 'button' | 'submit';
  }>(),
  { variant: 'primary', size: 'md', fullWidth: false, disabled: false, loading: false, type: 'button' },
);
</script>

<template>
  <v-btn
    :class="['av-btn', `av-btn--${variant}`, `av-btn--${size}`, { 'av-btn--full': fullWidth }]"
    variant="flat"
    :ripple="false"
    :disabled="disabled || loading"
    :href="href"
    :to="to"
    :target="target"
    :type="type"
    :block="fullWidth"
  >
    <slot />
  </v-btn>
</template>

<style>
.v-btn.av-btn {
  display: inline-flex;
  align-items: center;
  justify-content: center;
  gap: 10px;
  height: auto;
  font-family: var(--av-font);
  font-weight: 600;
  letter-spacing: 0.01em;
  line-height: 1;
  text-transform: none;
  text-decoration: none;
  border-radius: var(--av-button-radius);
  border: 1px solid transparent;
  box-shadow: none;
  transition:
    background-color 150ms var(--av-ease),
    color 150ms var(--av-ease),
    border-color 150ms var(--av-ease);
}
.v-btn.av-btn .v-btn__overlay,
.v-btn.av-btn .v-btn__underlay {
  display: none;
}
.v-btn.av-btn:active {
  filter: brightness(0.92);
}
.v-btn.av-btn--sm {
  font-size: 14px;
  padding: 9px 20px;
  min-height: 38px;
}
.v-btn.av-btn--md {
  font-size: 16px;
  padding: 13px 28px;
  min-height: 48px;
}
.v-btn.av-btn--lg {
  font-size: 18px;
  padding: 16px 36px;
  min-height: 56px;
}
.v-btn.av-btn--full {
  width: 100%;
}
.v-btn.av-btn--primary {
  background: var(--av-primary);
  color: var(--av-on-primary);
  border-color: var(--av-primary);
}
.v-btn.av-btn--primary:hover {
  background: var(--av-primary-hover);
  border-color: var(--av-primary-hover);
}
.v-btn.av-btn--secondary {
  background: var(--av-hero);
  color: var(--av-on-hero);
  border-color: var(--av-hero);
}
.v-btn.av-btn--outline {
  background: transparent;
  color: #1b1d26;
  border-color: #1b1d26;
}
.v-btn.av-btn--outline:hover {
  background: #1b1d26;
  color: #ffffff;
}
.v-btn.av-btn--ghost {
  background: transparent;
  color: var(--av-primary);
}
.v-btn.av-btn--ghost:hover {
  background: rgba(0, 165, 135, 0.14);
}
.v-btn.av-btn--inverse {
  background: #ffffff;
  color: #1b1d26;
  border-color: #ffffff;
}
.v-btn.av-btn--inverse:hover {
  background: #efefef;
  border-color: #efefef;
}
.v-btn.av-btn.v-btn--disabled {
  background: #cbccd2;
  color: #82848f;
  border-color: #cbccd2;
  opacity: 1;
}
</style>
