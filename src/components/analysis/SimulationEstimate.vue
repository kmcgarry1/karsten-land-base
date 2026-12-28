<script setup lang="ts">
import { useI18n } from "vue-i18n";
import type { SimulationUnavailableReason } from "../../domain/types";

defineProps<{
  probability: number | null;
  unavailable?: SimulationUnavailableReason;
  trials?: number;
}>();

const { t, n } = useI18n();
</script>

<template>
  <span v-if="unavailable" class="score-muted">{{ t(`simulation.${unavailable}`) }}</span>
  <span v-else-if="probability === null" class="score-muted">{{ t("simulation.notRun") }}</span>
  <span v-else>
    {{ n(probability, { style: "percent", minimumFractionDigits: 1, maximumFractionDigits: 1 }) }}
    <small v-if="trials !== undefined" class="score-muted">
      ({{ t("simulation.trials", { count: n(trials) }) }})
    </small>
  </span>
</template>
