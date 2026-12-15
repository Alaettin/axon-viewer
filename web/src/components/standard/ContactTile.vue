<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import AvButton from '../ds/AvButton.vue';
import AllData from './AllData.vue';
import type { StandardModel } from '../../domain/standardModel';

const props = defineProps<{ contact: NonNullable<StandardModel['contact']>; serial?: string }>();
const { t } = useI18n();

const mailto = computed(() =>
  props.contact.email ? `mailto:${props.contact.email}?subject=${encodeURIComponent(t('standard.contact.mailSubject', { serial: props.serial }))}` : null,
);
const tel = computed(() => (props.contact.phone ? `tel:${props.contact.phone.replace(/[^\d+]/g, '')}` : null));
</script>

<template>
  <article class="tile ct">
    <div class="ct__intro">
      <span class="eyebrow ct__eyebrow">{{ t('standard.contact.eyebrow') }}</span>
      <h3 class="ct__title">{{ t('standard.contact.title') }}</h3>
      <span v-if="mailto" class="ct__hint">{{ t('standard.contact.serialHint') }}</span>
      <span v-if="contact.company" class="ct__hint">{{ contact.company }}</span>
    </div>
    <dl class="ct__list">
      <div v-if="contact.phone">
        <dt>{{ t('standard.contact.phone') }}</dt>
        <dd><a :href="tel!">{{ contact.phone }}</a></dd>
      </div>
      <div v-if="contact.email">
        <dt>{{ t('standard.contact.email') }}</dt>
        <dd><a :href="`mailto:${contact.email}`">{{ contact.email }}</a></dd>
      </div>
      <div v-if="contact.address">
        <dt>{{ t('standard.contact.address') }}</dt>
        <dd>{{ contact.address }}</dd>
      </div>
    </dl>
    <div v-if="mailto" class="ct__actions">
      <AvButton :href="mailto" size="md" class="ct__btn">{{ t('standard.contact.request') }}</AvButton>
    </div>
    <AllData class="ct__all" :nodes="contact.tree" />
  </article>
</template>

<style scoped>
.ct {
  /* dunkle Fläche: Baum und Umschalter hell */
  --av-muted: rgba(255, 255, 255, 0.74);
  --av-line: rgba(255, 255, 255, 0.2);
  --av-link: var(--av-accent-on-dark);
  --av-link-hover: #ffffff;
  background: var(--av-text);
  color: #ffffff;
  padding: 32px;
  display: flex;
  flex-wrap: wrap;
  gap: 32px;
  align-items: center;
  justify-content: space-between;
}
.ct__intro {
  flex: 1 1 320px;
  display: flex;
  flex-direction: column;
  gap: 10px;
}
.ct__eyebrow {
  color: var(--av-accent-on-dark);
}
.ct__title {
  font-size: 28px;
  line-height: 1.2;
  font-weight: var(--av-heading-weight);
}
.ct__hint {
  font-size: 15px;
  color: #c4c6cf;
}
.ct__list {
  flex: 1 1 240px;
  margin: 0;
  display: flex;
  flex-direction: column;
  gap: 12px;
  font-size: 15px;
}
.ct__list dt {
  color: #c4c6cf;
  font-size: 13px;
}
.ct__list dd {
  margin: 2px 0 0;
  font-weight: 700;
  overflow-wrap: anywhere;
}
.ct__list a {
  color: #ffffff;
  text-decoration: none;
}
.ct__list a:hover {
  text-decoration: underline;
  text-underline-offset: 3px;
}
.ct__actions {
  display: flex;
  flex-direction: column;
  gap: 10px;
}
@media (max-width: 759px) {
  .ct {
    padding: 22px 20px;
    gap: 12px;
    flex-direction: column;
    align-items: stretch;
  }
  .ct__intro {
    flex: none;
    gap: 12px;
  }
  .ct__title {
    font-size: 20px;
    line-height: 1.25;
  }
  .ct__hint {
    font-size: 14px;
  }
  .ct__list {
    flex: none;
    font-size: 14px;
  }
  .ct__actions {
    flex-direction: row;
  }
  .ct__btn.v-btn {
    font-size: 14px;
    padding: 9px 20px;
    min-height: 38px;
  }
}
.ct__all {
  flex: 1 1 100%;
  --av-text: #ffffff;
}
</style>
