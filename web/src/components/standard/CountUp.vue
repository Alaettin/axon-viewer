<script setup lang="ts">
/** Wert, dessen führende Zahl hochläuft, sobald die Kachel zu sehen ist. Am Ende steht genau der Originaltext. */
import { computed } from 'vue';
import { countable, formatCountable } from '../../domain/countable';
import { useCountUp, useTileVisible } from '../../composables/useMotion';

const props = defineProps<{ text: string }>();
const visible = useTileVisible();
const c = computed(() => countable(props.text));
const { value, done } = useCountUp(
  computed(() => c.value?.value ?? 0),
  computed(() => visible.value && !!c.value),
);
const shown = computed(() => (!c.value || done.value ? props.text : formatCountable(c.value, value.value)));
</script>

<template>
  <span class="cu">{{ shown }}</span>
</template>

<style scoped>
.cu {
  font-variant-numeric: tabular-nums;
}
</style>
