<script setup lang="ts">
import { computed, ref, watch } from 'vue';
import { useRoute, useRouter } from 'vue-router';
import { useI18n } from 'vue-i18n';
import ViewerHeader from '../components/viewer/ViewerHeader.vue';
import ViewerFooter from '../components/viewer/ViewerFooter.vue';
import StatePanel from '../components/viewer/StatePanel.vue';
import ShellSummary from '../components/expert/ShellSummary.vue';
import StructureTree from '../components/expert/StructureTree.vue';
import ElementDetails from '../components/expert/ElementDetails.vue';
import RawPanel from '../components/expert/RawPanel.vue';
import ElementList from '../components/expert/ElementList.vue';
import { useAsset } from '../composables/useAsset';
import { useAssetActions } from '../composables/useAssetActions';
import { useIsMobile } from '../composables/useIsMobile';
import { childrenOf, isContainer } from '../domain/aasHelpers';
import { ancestorKeys, elementAt, elementsWithoutSemanticId, nodeKey, parentPath, type TreeNode } from '../domain/expertModel';

const route = useRoute();
const router = useRouter();
const { t } = useI18n();
const mobile = useIsMobile();
const itemId = computed(() => String(route.params.itemId ?? ''));
const asset = useAsset(itemId);
const { state, shell, submodels, results, progress, api, online } = asset;
const { downloading, downloadAasx } = useAssetActions(api, itemId);

watch(
  () => shell.value?.idShort,
  (id) => (document.title = id ? `${id} · ${t('common.expert')}` : 'Axon Viewer'),
  { immediate: true },
);

/** Auswahl steht in der Adresse: ?sm=<Teilmodell-ID>&path=<idShortPath> */
const selSmId = computed(() => (typeof route.query.sm === 'string' ? route.query.sm : null));
const selPath = computed(() => (typeof route.query.path === 'string' ? route.query.path : ''));

const selSm = computed(() => (selSmId.value ? (submodels.value.find((s) => s.id === selSmId.value) ?? null) : null));
const selEl = computed(() => (selSm.value ? (selPath.value ? elementAt(selSm.value, selPath.value) : selSm.value) : undefined));
const selRaw = computed(() => results.value.find((r) => r.id === selSmId.value)?.raw);
const selectedKey = computed(() => (selSmId.value ? nodeKey(selSmId.value, selPath.value) : null));

// Ohne Auswahl: das erste geladene Teilmodell (nur Desktop; mobil beginnt bei der Schale)
watch(
  [submodels, mobile],
  () => {
    if (!mobile.value && !selSmId.value && submodels.value[0]) select(submodels.value[0].id, '', true);
  },
  { immediate: true },
);

const expanded = ref(new Set<string>());
watch(
  [selSmId, selPath],
  () => {
    if (!selSmId.value) return;
    const next = new Set(expanded.value);
    for (const k of ancestorKeys(selSmId.value, selPath.value)) next.add(k);
    expanded.value = next;
  },
  { immediate: true },
);
const filter = ref('');

function select(smId: string | null, path: string, replace = false) {
  const query = smId ? { sm: smId, ...(path ? { path } : {}) } : {};
  void (replace ? router.replace({ query }) : router.push({ query }));
}

function onSelect(node: TreeNode) {
  select(node.submodelId, node.path);
}
function onToggle(node: TreeNode) {
  const next = new Set(expanded.value);
  if (next.has(node.key)) next.delete(node.key);
  else next.add(node.key);
  expanded.value = next;
}

/** Mobil: geöffneter Container; Blätter zeigen den Inhalt ihres Elternteils */
const containerPath = computed(() => {
  const el = selEl.value;
  if (!selSm.value || !selPath.value) return '';
  return el && 'modelType' in el && isContainer(el as never) && childrenOf(el as never).length ? selPath.value : parentPath(selPath.value);
});
const hints = computed(() => elementsWithoutSemanticId(submodels.value));
const errorDetail = computed(() => (asset.shellQuery.error.value as Error | null)?.message ?? '');
const submodelsLoading = computed(() => progress.value.done < progress.value.total);
</script>

<template>
  <div class="page">
    <ViewerHeader active="expert" :item-id="itemId" :base-url="api?.baseUrl" :online="online" />

    <StatePanel v-if="state === 'config' || state === 'loading'" kind="loading" />
    <StatePanel v-else-if="state === 'not-configured'" kind="not-configured" />
    <StatePanel v-else-if="state === 'not-found'" kind="not-found" :item-id="itemId" />
    <StatePanel v-else-if="state === 'error'" kind="error" :detail="errorDetail" @retry="asset.shellQuery.refetch()" />

    <template v-else-if="shell && api">
      <ShellSummary :shell="shell" :hints="hints" :failed="progress.failed" :complete="!submodelsLoading" :mobile="mobile" :downloading="downloading" @aasx="downloadAasx" />

      <!-- Desktop -->
      <main v-if="!mobile" class="main">
        <StructureTree v-model:filter="filter" :submodels="submodels" :expanded="expanded" :selected-key="selectedKey" :loading="submodelsLoading" @select="onSelect" @toggle="onToggle" />
        <template v-if="selSm && selEl">
          <ElementDetails :sm="selSm" :path="selPath" :el="selEl" :shell-id-short="shell.idShort ?? shell.id" :base-url="api.baseUrl" />
          <RawPanel :api="api" :sm="selSm" :sm-raw="selRaw" :path="selPath" :el="selEl" />
        </template>
        <section v-else class="empty">{{ submodelsLoading ? t('state.loadingSubmodels', progress) : t('expert.selectHint') }}</section>
      </main>

      <!-- Mobil -->
      <main v-else class="mmain">
        <v-progress-linear v-if="submodelsLoading" indeterminate color="primary" height="2" />
        <ElementList
          :submodels="submodels"
          :sm="selSm"
          :container-path="containerPath"
          :selected-path="selPath || null"
          @open="(smId, path) => select(smId, path)"
          @select="(smId, path) => select(smId, path)"
        />
        <template v-if="selSm && selEl && selPath">
          <ElementDetails :sm="selSm" :path="selPath" :el="selEl" :shell-id-short="shell.idShort ?? shell.id" :base-url="api.baseUrl" compact />
          <RawPanel :api="api" :sm="selSm" :sm-raw="selRaw" :path="selPath" :el="selEl" compact />
        </template>
      </main>
    </template>

    <ViewerFooter />
  </div>
</template>

<style scoped>
.page {
  /* füllt die Höhe unter der Hinweisleiste; v-application__wrap ist eine Spalte mit 100dvh */
  flex: 1 0 auto;
  background: var(--av-bg);
  display: flex;
  flex-direction: column;
}
.main {
  flex: 1 0 auto;
  width: 100%;
  max-width: 1600px;
  margin: 0 auto;
  padding: 20px 24px 48px;
  display: flex;
  flex-wrap: wrap;
  gap: 16px;
  align-items: flex-start;
}
.empty {
  flex: 999 1 480px;
  background: #ffffff;
  box-shadow: 0 2px 6px rgba(27, 29, 38, 0.07);
  padding: 28px;
  color: #43454f;
}
.mmain {
  flex: 1 0 auto;
  padding-bottom: 32px;
}
</style>
