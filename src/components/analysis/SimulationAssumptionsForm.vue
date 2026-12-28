<script setup lang="ts">
import { useI18n } from "vue-i18n";
import { useSettingsStore } from "../../stores/settings";

const { t } = useI18n();
const store = useSettingsStore();
</script>

<template>
  <label class="flex flex-col gap-1">
    <span class="field-label">{{ t("simulation.opponents") }}</span>
    <select v-model.number="store.settings.simulationOpponents" class="field">
      <option v-for="count in 5" :key="count" :value="count">{{ count }}</option>
    </select>
  </label>
  <label class="flex items-center gap-2">
    <input v-model="store.settings.simulationPayLife" type="checkbox" />
    {{ t("simulation.payLife") }}
  </label>
</template>
