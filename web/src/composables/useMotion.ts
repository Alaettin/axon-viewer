import { inject, onBeforeUnmount, onMounted, provide, ref, watch, type InjectionKey, type Ref } from 'vue';

/** Nutzer möchte keine Bewegung: Animationen springen sofort ans Ende. */
export function prefersReducedMotion(): boolean {
  return typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/**
 * Wird wahr, sobald das Element in den sichtbaren Bereich kommt, und bleibt es.
 * Ohne IntersectionObserver (Tests, alte Browser) sofort wahr. Spätestens nach `fallbackMs`
 * immer wahr: Inhalt hängt nie allein an der Einblendung (ganzseitige Fotos, Druck, verdeckte Fenster).
 */
export function useReveal(el: Ref<HTMLElement | null>, threshold = 0.12, fallbackMs = 600) {
  const revealed = ref(false);
  let io: IntersectionObserver | null = null;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const done = () => {
    revealed.value = true;
    io?.disconnect();
    clearTimeout(timer);
  };
  onMounted(() => {
    if (typeof IntersectionObserver !== 'function' || !el.value) {
      done();
      return;
    }
    io = new IntersectionObserver((entries) => entries.some((e) => e.isIntersecting) && done(), { threshold });
    io.observe(el.value);
    timer = setTimeout(done, fallbackMs);
  });
  onBeforeUnmount(() => {
    io?.disconnect();
    clearTimeout(timer);
  });
  return revealed;
}

/** Ob der Inhalt einer Kachel gerade zu sehen ist (eingeblendet und aufgeklappt); steuert Zähler und Balken. */
export const TILE_VISIBLE: InjectionKey<Ref<boolean>> = Symbol('tile-visible');
export const provideTileVisible = (v: Ref<boolean>) => provide(TILE_VISIBLE, v);
export const useTileVisible = () => inject(TILE_VISIBLE, ref(true));

const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * Zahl, die von 0 auf das Ziel hochläuft, sobald `active` wahr wird.
 * Läuft einmal; ändert sich das Ziel danach, springt der Wert.
 */
export function useCountUp(target: Ref<number>, active: Ref<boolean>, ms = 900) {
  const value = ref(0);
  const done = ref(false);
  let frame = 0;
  const run = () => {
    if (prefersReducedMotion() || typeof requestAnimationFrame !== 'function') {
      value.value = target.value;
      done.value = true;
      return;
    }
    const start = performance.now();
    const step = (now: number) => {
      const p = Math.min(1, (now - start) / ms);
      value.value = target.value * easeOut(p);
      if (p < 1) frame = requestAnimationFrame(step);
      else done.value = true;
    };
    frame = requestAnimationFrame(step);
  };
  watch(
    active,
    (a) => {
      if (a && !done.value && !frame) run();
    },
    { immediate: true },
  );
  watch(target, (t) => {
    if (done.value) value.value = t;
  });
  onBeforeUnmount(() => cancelAnimationFrame(frame));
  return { value, done };
}
