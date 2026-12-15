<script setup lang="ts">
/**
 * QR-Code scannen. Nutzt die BarcodeDetector-API des Browsers (Chrome auf Android, Safari ab 17);
 * ohne sie bleibt die Eingabe von Hand. Kamera nur im sicheren Kontext (https oder localhost).
 */
import { nextTick, onBeforeUnmount, ref, watch } from 'vue';
import { useI18n } from 'vue-i18n';
import AvButton from '../ds/AvButton.vue';
import AvInput from '../ds/AvInput.vue';

const open = defineModel<boolean>({ required: true });
const emit = defineEmits<{ found: [text: string] }>();
const { t } = useI18n();

const video = ref<HTMLVideoElement | null>(null);
const manual = ref('');
const cameraError = ref<string | null>(null);
let stream: MediaStream | null = null;
let timer: ReturnType<typeof setInterval> | undefined;

interface Detector {
  detect(source: HTMLVideoElement): Promise<{ rawValue: string }[]>;
}
const DetectorCtor = (globalThis as unknown as { BarcodeDetector?: new (o: { formats: string[] }) => Detector }).BarcodeDetector;
const canScan = !!DetectorCtor && !!navigator.mediaDevices?.getUserMedia && window.isSecureContext;

function stop() {
  clearInterval(timer);
  stream?.getTracks().forEach((tr) => tr.stop());
  stream = null;
}

async function start() {
  cameraError.value = null;
  if (!canScan) return;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: 'environment' } });
    await nextTick();
    if (!video.value) return stop();
    video.value.srcObject = stream;
    await video.value.play();
    const detector = new DetectorCtor!({ formats: ['qr_code', 'data_matrix'] });
    timer = setInterval(async () => {
      if (!video.value) return;
      const codes = await detector.detect(video.value).catch(() => []);
      const hit = codes[0]?.rawValue;
      if (hit) {
        finish(hit);
      }
    }, 300);
  } catch (e) {
    cameraError.value = (e as Error).message;
    stop();
  }
}

function finish(text: string) {
  stop();
  open.value = false;
  emit('found', text);
}

watch(open, (o) => (o ? void start() : stop()));
// Kamera überlebt den Hintergrund nicht: beim Zurückkehren neu starten
const onVisibility = () => {
  if (!open.value) return;
  if (document.hidden) stop();
  else void start();
};
document.addEventListener('visibilitychange', onVisibility);
onBeforeUnmount(() => {
  stop();
  document.removeEventListener('visibilitychange', onVisibility);
});
</script>

<template>
  <v-dialog v-model="open" max-width="420">
    <div class="scan">
      <span class="eyebrow">{{ t('common.scan') }}</span>
      <h2 class="scan__title">{{ t('scan.title') }}</h2>
      <video v-if="canScan && !cameraError" ref="video" class="scan__video" muted playsinline />
      <p v-else class="scan__hint">{{ cameraError ? t('scan.cameraFailed') : t('scan.unsupported') }}</p>
      <form class="scan__manual" @submit.prevent="manual.trim() && finish(manual)">
        <label for="scan-manual" class="scan__label">{{ t('scan.manual') }}</label>
        <AvInput id="scan-manual" v-model="manual" placeholder="VNDP77EV202504291" />
        <div class="scan__actions">
          <AvButton variant="outline" size="sm" @click="open = false">{{ t('common.cancel') }}</AvButton>
          <AvButton type="submit" size="sm" :disabled="!manual.trim()">{{ t('start.open') }}</AvButton>
        </div>
      </form>
    </div>
  </v-dialog>
</template>

<style scoped>
.scan {
  background: #fff;
  padding: 24px 20px;
  display: flex;
  flex-direction: column;
  gap: 14px;
  box-shadow: 0 18px 48px rgba(27, 29, 38, 0.13);
}
.scan__title {
  font-size: 22px;
  font-weight: var(--av-heading-weight);
}
.scan__video {
  width: 100%;
  aspect-ratio: 1 / 1;
  object-fit: cover;
  background: #1b1d26;
}
.scan__hint {
  margin: 0;
  font-size: 14px;
  color: #43454f;
}
.scan__manual {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.scan__label {
  font-size: 13px;
  font-weight: 600;
}
.scan__actions {
  display: flex;
  justify-content: flex-end;
  gap: 8px;
  margin-top: 6px;
}
</style>
