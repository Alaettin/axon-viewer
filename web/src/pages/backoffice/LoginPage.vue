<script setup lang="ts">
import { ref } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import axonLogo from '../../assets/ds/axon-logo.svg';
import AvInput from '../../components/ds/AvInput.vue';
import AvButton from '../../components/ds/AvButton.vue';
import AvField from '../../components/ds/AvField.vue';
import { useAuthStore } from '../../di/inject';
import { HttpError } from '../../api/httpClient';
import { ROUTES } from '../../router';

const { t } = useI18n();
const auth = useAuthStore();
const router = useRouter();
const route = useRoute();

const username = ref('');
const password = ref('');
const busy = ref(false);
const error = ref<string | null>(null);

async function submit() {
  busy.value = true;
  error.value = null;
  try {
    await auth.login(username.value, password.value);
    const next = typeof route.query.next === 'string' && route.query.next.startsWith('/backoffice') ? route.query.next : null;
    await router.replace(next ?? { name: ROUTES.server });
  } catch (e) {
    error.value = e instanceof HttpError && e.status === 401 ? t('backoffice.login.failed') : (e as Error).message;
  } finally {
    busy.value = false;
  }
}
</script>

<template>
  <div class="login">
    <form class="login__card" @submit.prevent="submit">
      <div class="login__brand">
        <img :src="axonLogo" alt="AXON Neoception" class="login__logo" />
        <span class="login__tag">{{ t('backoffice.title') }}</span>
      </div>
      <div class="login__head">
        <span class="eyebrow">{{ t('backoffice.title') }}</span>
        <h1 class="login__title">{{ t('backoffice.login.title') }}</h1>
        <span class="login__lead">{{ t('backoffice.login.lead') }}</span>
      </div>
      <AvField :label="t('backoffice.login.user')" for="login-user">
        <AvInput id="login-user" v-model="username" autocomplete="username" />
      </AvField>
      <AvField :label="t('backoffice.login.password')" for="login-password" :error="error">
        <AvInput id="login-password" v-model="password" type="password" autocomplete="current-password" :invalid="!!error" />
      </AvField>
      <AvButton type="submit" :loading="busy" :disabled="!username || !password" full-width>{{ t('backoffice.login.submit') }}</AvButton>
    </form>
  </div>
</template>

<style scoped>
.login {
  /* füllt die Höhe unter der Hinweisleiste; v-application__wrap ist eine Spalte mit 100dvh */
  flex: 1 0 auto;
  background: #efefef;
  display: flex;
  align-items: center;
  justify-content: center;
  padding: 24px;
}
.login__card {
  width: 100%;
  max-width: 420px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.07);
  padding: 32px;
  display: flex;
  flex-direction: column;
  gap: 20px;
}
.login__brand {
  display: flex;
  align-items: center;
  gap: 16px;
}
.login__logo {
  height: 18px;
  width: auto;
}
.login__tag {
  font-size: 13px;
  font-weight: 700;
  letter-spacing: 0.14em;
  text-transform: uppercase;
  color: #ffffff;
  background: #1b1d26;
  padding: 5px 10px;
}
.login__head {
  display: flex;
  flex-direction: column;
  gap: 6px;
}
.login__title {
  font-size: 36px;
  line-height: 1.15;
  letter-spacing: -0.02em;
  font-weight: 700;
}
.login__lead {
  font-size: 15px;
  color: #43454f;
}
</style>
