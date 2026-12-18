<script setup lang="ts">
import { computed } from 'vue';
import { useI18n } from 'vue-i18n';
import type { AasPickOption } from '../../domain/headerModel';

/** Fundstelle in der AAS: aus dem Beispielprodukt wählen oder frei eintragen. */
const props = defineProps<{ id: string; options: AasPickOption[] }>();
const model = defineModel<{ submodel: string; property: string }>({ required: true });
const { t } = useI18n();

const picked = computed({
  get: () => props.options.find((o) => o.submodel === model.value.submodel && o.property === model.value.property) ?? null,
  set: (o: AasPickOption | null) => {
    if (!o) return;
    model.value.submodel = o.submodel;
    model.value.property = o.property;
  },
});
const filter = (_v: string, query: string, item?: { raw: AasPickOption }) => {
  const q = query.toLowerCase();
  const o = item?.raw;
  return !!o && [o.path, o.submodelTitle, o.property, o.value ?? ''].some((x) => x.toLowerCase().includes(q));
};
</script>

<template>
  <div class="arp">
    <v-autocomplete
      v-if="options.length"
      :id="`${id}-pick`"
      v-model="picked"
      :items="options"
      :item-title="(o: AasPickOption) => `${o.submodelTitle} › ${o.path}`"
      return-object
      :custom-filter="filter"
      :label="t('backoffice.content.pick')"
      variant="outlined"
      density="compact"
      rounded="0"
      hide-details
    >
      <template #item="{ props: itemProps, item }">
        <v-list-item v-bind="itemProps" :title="undefined">
          <div class="arp__opt">
            <span class="arp__path">{{ item.submodelTitle }} › {{ item.path }}</span>
            <span class="arp__val">{{ item.value ?? '–' }}</span>
          </div>
        </v-list-item>
      </template>
    </v-autocomplete>
    <div class="arp__manual">
      <label class="arp__field">
        <span>{{ t('backoffice.content.submodel') }}</span>
        <input :id="`${id}-sm`" v-model="model.submodel" class="av-input mono" maxlength="500" :placeholder="t('backoffice.content.submodelHint')" />
      </label>
      <label class="arp__field">
        <span>{{ t('backoffice.content.property') }}</span>
        <input :id="`${id}-prop`" v-model="model.property" class="av-input mono" maxlength="500" :placeholder="t('backoffice.content.propertyHint')" />
      </label>
    </div>
    <span v-if="picked?.value" class="arp__now">{{ t('backoffice.content.exampleValue', { value: picked.value }) }}</span>
  </div>
</template>

<style scoped>
.arp {
  display: flex;
  flex-direction: column;
  gap: 8px;
}
.arp__opt {
  display: flex;
  justify-content: space-between;
  gap: 16px;
  font-size: 14px;
}
.arp__path {
  font-family: var(--av-mono);
  font-size: 13px;
  overflow-wrap: anywhere;
}
.arp__val {
  color: #43454f;
  text-align: right;
  max-width: 40%;
  overflow: hidden;
  text-overflow: ellipsis;
  white-space: nowrap;
}
.arp__manual {
  display: grid;
  grid-template-columns: repeat(2, minmax(0, 1fr));
  gap: 8px;
}
.arp__field {
  display: flex;
  flex-direction: column;
  gap: 4px;
  font-size: 12px;
  font-weight: 600;
  color: #43454f;
}
.arp__field .av-input {
  padding: 8px 10px;
  font-size: 13px;
}
.arp__now {
  font-size: 13px;
  color: #00846d;
}
@media (max-width: 759px) {
  .arp__manual {
    grid-template-columns: 1fr;
  }
}
</style>
