<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SimulationSummary } from "../../domain/types";

defineProps<{ summary: SimulationSummary }>();
const { t } = useI18n();
</script>

<template>
  <div v-if="summary.landAssumptions" class="alert alert-info mb-4">
    <div>{{ t("simulation.opponentCount", { count: summary.landAssumptions.opponents }) }}</div>
    <div>{{ t(summary.landAssumptions.payLife ? "simulation.lifeAllowed" : "simulation.lifeDisabled") }}</div>
    <details v-if="summary.landDiagnostics?.length">
      <summary>{{ t("simulation.skipped") }}</summary>
      <ul class="list-disc pl-5">
        <li v-for="item in summary.landDiagnostics" :key="`${item.card}:${item.reason}`">
          {{ item.card }} · {{ t(`simulation.skippedReason.${item.reason}`) }}
        </li>
      </ul>
    </details>
  </div>
</template>
