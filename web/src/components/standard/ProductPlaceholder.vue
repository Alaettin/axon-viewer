<script setup lang="ts">
defineProps<{ label: string; loading?: boolean }>();
</script>

<template>
  <div class="ph" :class="{ 'is-loading': loading }" role="img" :aria-label="label" data-test="product-placeholder">
    <!-- neutrales Gerät: Gehäuse mit Klemmenreihen, Typenfeld und Status-LED -->
    <svg class="ph__art" viewBox="0 0 160 160" fill="none" aria-hidden="true">
      <rect x="40" y="18" width="80" height="124" rx="6" fill="#ffffff" stroke="currentColor" stroke-width="3" />
      <g fill="currentColor" opacity="0.55">
        <rect x="50" y="28" width="12" height="10" rx="2" />
        <rect x="66" y="28" width="12" height="10" rx="2" />
        <rect x="82" y="28" width="12" height="10" rx="2" />
        <rect x="98" y="28" width="12" height="10" rx="2" />
        <rect x="50" y="122" width="12" height="10" rx="2" />
        <rect x="66" y="122" width="12" height="10" rx="2" />
        <rect x="82" y="122" width="12" height="10" rx="2" />
        <rect x="98" y="122" width="12" height="10" rx="2" />
      </g>
      <rect x="52" y="52" width="56" height="44" rx="3" stroke="currentColor" stroke-width="2.5" opacity="0.7" />
      <path d="M60 64h30M60 74h40M60 84h24" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity="0.45" />
      <circle cx="58" cy="108" r="4.5" class="ph__led" />
      <path d="M68 108h34" stroke="currentColor" stroke-width="2.5" stroke-linecap="round" opacity="0.3" />
      <path d="M28 70v20M132 70v20" stroke="currentColor" stroke-width="3" stroke-linecap="round" opacity="0.3" />
    </svg>
    <span class="ph__label">{{ label }}</span>
  </div>
</template>

<style scoped>
.ph {
  width: 100%;
  height: 100%;
  display: flex;
  flex-direction: column;
  align-items: center;
  justify-content: center;
  gap: 14px;
  color: color-mix(in srgb, var(--av-hero) 55%, #9a9ca3);
}
.ph__art {
  width: 42%;
  max-width: 220px;
  height: auto;
}
.ph__led {
  fill: var(--av-primary);
}
.ph__label {
  font-size: 14px;
  color: #6b6e78;
}
.ph.is-loading .ph__art {
  animation: ph-pulse 1.6s ease-in-out infinite;
}
@keyframes ph-pulse {
  50% {
    opacity: 0.45;
  }
}
@media (prefers-reduced-motion: reduce) {
  .ph.is-loading .ph__art {
    animation: none;
  }
}
</style>
