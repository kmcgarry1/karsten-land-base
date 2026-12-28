import { defineStore } from "pinia";
import { ref, computed, shallowRef } from "vue";
import type {
  SpellTarget,
  AnalysisReport,
  CardRecord,
  WorkerMessage,
  SimulationInput,
  SimulationOutput,
  CardAnalysisRow,
  SpellAnalysisResult,
} from "../domain/types";
import { explainSourcesForTarget, runKarstenAnalysis } from "../engines/karsten";
import { cardToSpellTarget } from "../engines/karsten";
import { simulationCostText } from "../engines/simulation-cost";
import { useCardDataStore } from "./cardData";
import { useDeckStore } from "./deck";
import { useSettingsStore } from "./settings";
import { SECURITY_LIMITS, simulationLimitError } from "../security/limits";
import { isSafeSimulationInput, isSafeWorkerMessage } from "../security/simulation";
import { SecurityServiceError } from "../security/errors";

export const useAnalysisStore = defineStore("analysis", () => {
  const targets = ref<SpellTarget[]>([]);
  const report = ref<AnalysisReport | null>(null);
  const isAnalysing = ref(false);
  const simulationProgress = ref(0);
  const simulationWorker = shallowRef<Worker | null>(null);
  const analysisError = ref("");
  const cardExactProgress = ref(0);
  const cardExactRunning = ref(false);
  const cardExactError = ref("");
  const cardExactProbabilities = ref<Record<string, number>>({});
  const cardSimulation = ref<SimulationOutput | null>(null);
  const cardExactSignature = ref("");
  let simulationTimer: ReturnType<typeof setTimeout> | null = null;
  let simulationReject: ((reason: Error) => void) | null = null;
  let runId = 0;

  const cardDataStore = useCardDataStore();
  const deckStore = useDeckStore();
  const settingsStore = useSettingsStore();

  const hasReport = computed(() => report.value !== null);

  const failingTargets = computed(
    () => report.value?.spellResults.filter((r) => r.status === "fail") ?? [],
  );

  const passingTargets = computed(
    () => report.value?.spellResults.filter((r) => r.status === "pass") ?? [],
  );

  const overallHealth = computed(() => {
    if (!report.value) return null;
    const failing = failingTargets.value.length;
    if (report.value.spellResults.some((result) => result.status === "pending") && failing === 0) return "warn";
    const total = report.value.spellResults.length;
    if (total === 0) return "pass";
    if (failing === 0) return "pass";
    if (failing / total > 0.5) return "fail";
    return "warn";
  });

  const cardAnalysisSignature = computed(() =>
    JSON.stringify({
      commander: deckStore.commanderInfo,
      cards: deckStore.cards.map((card) => ({
        name: card.name,
        quantity: card.quantity,
        typeLine: card.typeLine,
        manaCost: card.manaCost,
        oracleText: card.oracleText,
        producedMana: card.producedMana,
        layout: card.layout,
        faces: card.faces,
        cmc: card.cmc,
        isCommander: card.isCommander,
      })),
      settings: settingsStore.settings,
      profiles: cardDataStore.profilesWithQuantity,
    }),
  );
  const cardSimulationSummary = computed(() =>
    cardExactSignature.value === cardAnalysisSignature.value ? cardSimulation.value : null,
  );

  const allCardRows = computed<CardAnalysisRow[]>(() => {
    const commander = deckStore.commanderInfo;
    if (!report.value || !commander) return [];
    const deckCards = deckStore.cards.filter((card) => !card.isCommander);
    const cards = deckCards.filter((card) => !isLandCard(card));
    const targets = cards
      .map((card) => cardToCardViewTarget(card))
      .filter((target): target is NonNullable<typeof target> => !!target);
    for (const target of targets) {
      target.probabilityThreshold = settingsStore.settings.targetThreshold;
    }
    const allCardReport = runKarstenAnalysis({
      deck: deckCards,
      commander,
      targets,
      settings: settingsStore.settings,
      sourceProfiles: cardDataStore.profilesWithQuantity,
    });

    return cards.map((card) => {
      const target = targets.find((target) => target.id === cardViewTargetId(card)) ?? null;
      const karstenResult = target
        ? allCardReport.spellResults.find((result) => result.target.id === target.id) ?? null
        : null;
      const selectedResult = findResultForCard(card, report.value?.spellResults ?? []);
      const current = cardSimulationSummary.value;
      const rowId = cardViewTargetId(card);
      const simulated = current && (
        Object.prototype.hasOwnProperty.call(current.probabilities, rowId) ||
        Object.prototype.hasOwnProperty.call(current.unavailable, rowId)
      );

      return {
        id: cardViewTargetId(card),
        card,
        target,
        karstenResult,
        exactProbability: simulated ? current.probabilities[rowId] ?? null : selectedResult?.exactProbability ?? null,
        simulationUnavailable: simulated ? current.unavailable[rowId] : selectedResult?.simulationUnavailable,
        simulationTrials: simulated ? current.iterations : selectedResult ? report.value?.simulation?.iterations : undefined,
        sourceBreakdown:
          target && karstenResult
            ? explainSourcesForTarget({
                target,
                commander,
                settings: settingsStore.settings,
                sourceProfiles: cardDataStore.profilesWithQuantity,
              })
            : null,
        image: fullCardImage(card),
        isSelectedTarget: !!selectedResult,
      };
    });
  });

  /** Auto-detect key spells from the deck (highest MV, commanders, etc.) */
  function autoDetectTargets(deck: CardRecord[]): SpellTarget[] {
    const commanders = deck.filter((c) => c.isCommander);
    const nonLand = deck.filter((c) => !c.isCommander && !isLandCard(c));

    const detected: SpellTarget[] = [];

    // Always add commanders as targets
    for (const cmd of commanders) {
      const target = cardToSpellTarget(cmd);
      if (Object.keys(target.requiredPips).length > 0) {
        detected.push({ ...target, priorityTier: "must" });
      }
    }

    // Add any non-land spell with complex pip requirements (2+ pips in one colour)
    const pressureSpells = nonLand
      .filter((c) => {
        const pips = cardToSpellTarget(c).requiredPips;
        return Object.values(pips).some((p) => (p ?? 0) >= 2);
      })
      .sort((a, b) => b.cmc - a.cmc)
      .slice(0, 5);

    for (const card of pressureSpells) {
      const existing = detected.find((t) => t.cardName === card.name);
      if (!existing) detected.push(cardToSpellTarget(card, "nice"));
    }

    return detected;
  }

  function setTargets(newTargets: SpellTarget[]) {
    targets.value = newTargets;
  }

  function addTarget(target: SpellTarget) {
    targets.value.push(target);
  }

  function removeTarget(id: string) {
    targets.value = targets.value.filter((t) => t.id !== id);
  }

  function updateTarget(id: string, patch: Partial<SpellTarget>) {
    const idx = targets.value.findIndex((t) => t.id === id);
    if (idx >= 0) targets.value[idx] = { ...targets.value[idx]!, ...patch } as SpellTarget;
  }

  /** Run Karsten heuristic analysis (synchronous). */
  function runKarsten() {
    const commander = deckStore.commanderInfo;
    if (!commander) return;

    const deckCards = deckStore.cards.filter((c) => !c.isCommander);
    const settings = settingsStore.settings;

    report.value = runKarstenAnalysis({
      deck: deckCards,
      commander,
      targets: targets.value,
      settings,
      sourceProfiles: cardDataStore.profilesWithQuantity,
    });
  }

  /** Run Monte Carlo simulation (Web Worker, async). */
  async function runSimulation(): Promise<void> {
    const commander = deckStore.commanderInfo;
    if (!commander) throw new Error("No commander info");
    cancelSimulation("Simulation replaced by a newer request.");
    const requestId = runId;
    simulationProgress.value = 0;
    isAnalysing.value = true;
    const input: SimulationInput = {
      deck: deckStore.cards.filter((card) => !card.isCommander),
      commander,
      targets: withSimulationCosts(targets.value),
      settings: settingsStore.settings,
      sourceProfiles: cardDataStore.profilesWithQuantity,
      iterations: settingsStore.settings.simulationIterations,
    };
    try {
      if (!input.targets.length) return;
      const output = await executeSimulation(input, (progress) => {
        simulationProgress.value = progress;
      });
      if (requestId !== runId) return;
      if (report.value) {
        for (const result of report.value.spellResults) {
          const probability = output.probabilities[result.target.id];
          result.exactProbability = probability ?? null;
          result.simulationUnavailable = output.unavailable[result.target.id];
          result.status = probability === undefined ? "pending" :
            probability >= result.target.probabilityThreshold ? "pass" : "fail";
        }
        report.value = {
          ...report.value, mode: "exact", timestamp: Date.now(),
          simulation: {
            model: output.model, iterations: output.iterations,
            landAssumptions: output.landAssumptions, landDiagnostics: output.landDiagnostics,
          },
        };
      }
      simulationProgress.value = 1;
    } finally {
      if (requestId === runId) isAnalysing.value = false;
    }
  }

  async function runExactForCardRows(rowIds: string[]): Promise<void> {
    const commander = deckStore.commanderInfo;
    if (!commander) throw new Error("No commander info");
    const rows = allCardRows.value.filter((row) => rowIds.includes(row.id));
    if (rows.length === 0) {
      cardExactProbabilities.value = {};
      cardSimulation.value = null;
      cardExactProgress.value = 1;
      return;
    }
    cancelSimulation("Simulation replaced by a newer request.");
    const requestId = runId;
    const signature = cardAnalysisSignature.value;
    cardExactRunning.value = true;
    cardExactProgress.value = 0;
    cardExactError.value = "";
    const input: SimulationInput = {
      deck: deckStore.cards.filter((card) => !card.isCommander),
      commander,
      targets: withSimulationCosts(rows.map((row) => row.target ?? {
        ...cardToSpellTarget(row.card), id: row.id,
      })),
      settings: settingsStore.settings,
      sourceProfiles: cardDataStore.profilesWithQuantity,
      iterations: settingsStore.settings.simulationIterations,
    };
    try {
      const output = await executeSimulation(input, (progress) => {
        cardExactProgress.value = progress;
      });
      if (requestId !== runId) return;
      cardExactProbabilities.value = output.probabilities;
      cardSimulation.value = output;
      cardExactSignature.value = signature;
      cardExactProgress.value = 1;
    } catch (error) {
      if (requestId === runId) cardExactError.value = error instanceof Error ? error.message : "Card exact simulation failed";
      throw error;
    } finally {
      if (requestId === runId) cardExactRunning.value = false;
    }
  }

  function withSimulationCosts(entries: SpellTarget[]): SpellTarget[] {
    return entries.map((target) => ({ ...target, manaCost: simulationCostText(target, deckStore.cards) }));
  }

  function executeSimulation(
    input: SimulationInput,
    onProgress: (progress: number) => void,
  ): Promise<SimulationOutput> {
    const limitError = simulationLimitError(input.iterations, input.targets.length,
      input.targets.reduce((turns, target) => turns + target.targetTurn, 0));
    if (limitError || !isSafeSimulationInput(input)) {
      return Promise.reject(
        new SecurityServiceError(
          "resource-limit",
          limitError ?? "Simulation input failed validation.",
        ),
      );
    }
    return new Promise((resolve, reject) => {
      const worker = new Worker(new URL("../engines/simulation.worker.ts", import.meta.url), {
        type: "module",
      });
      simulationWorker.value = worker;
      simulationReject = reject;
      const expectedIds = new Set(input.targets.map((target) => target.id));

      const cleanup = () => {
        if (simulationWorker.value !== worker) return;
        if (simulationTimer) clearTimeout(simulationTimer);
        simulationTimer = null;
        simulationReject = null;
        worker.terminate();
        if (simulationWorker.value === worker) simulationWorker.value = null;
      };
      const fail = (message: string) => {
        cleanup();
        reject(new Error(message));
      };

      simulationTimer = setTimeout(
        () => {
          cleanup();
          reject(new SecurityServiceError("timeout", "Simulation exceeded the 60 second safety limit."));
        },
        SECURITY_LIMITS.simulationTimeoutMs,
      );
      worker.onmessage = (event: MessageEvent<unknown>) => {
        if (simulationWorker.value !== worker) return;
        const message = event.data;
        if (!isSafeWorkerMessage(message, expectedIds)) {
          fail("Simulation worker returned an invalid message.");
          return;
        }
        if (message.type === "progress") onProgress(message.payload.progress);
        else if (message.type === "result") {
          if (message.payload.iterations > input.iterations ||
            (Object.keys(message.payload.probabilities).length && message.payload.iterations !== input.iterations)) {
            fail("Simulation worker returned an invalid trial count.");
            return;
          }
          cleanup();
          resolve(message.payload);
        } else fail(message.payload.message);
      };
      worker.onerror = (error) => fail(error.message || "Simulation worker failed");
      try {
        worker.postMessage(
          JSON.parse(JSON.stringify({ type: "start", payload: input } satisfies WorkerMessage)),
        );
      } catch {
        fail("Could not start the simulation worker.");
      }
    });
  }

  function cancelSimulation(message = "Simulation cancelled.") {
    runId++;
    const reject = simulationReject;
    simulationReject = null;
    if (simulationTimer) clearTimeout(simulationTimer);
    simulationTimer = null;
    simulationWorker.value?.terminate();
    simulationWorker.value = null;
    isAnalysing.value = false;
    cardExactRunning.value = false;
    reject?.(new Error(message));
  }

  /** Run analysis based on current mode setting. */
  async function analyse() {
    analysisError.value = "";
    let requestId = runId;
    try {
      runKarsten();
      if (settingsStore.settings.mode === "exact") {
        const run = runSimulation();
        requestId = runId;
        await run;
      }
    } catch (err) {
      if (requestId === runId) analysisError.value = err instanceof Error ? err.message : "Analysis failed.";
      throw err;
    }
  }

  function clearReport() {
    report.value = null;
    simulationProgress.value = 0;
    analysisError.value = "";
    cardExactProgress.value = 0;
    cardExactRunning.value = false;
    cardExactError.value = "";
    cardExactProbabilities.value = {};
    cardSimulation.value = null;
    cardExactSignature.value = "";
  }

  function clearAll() {
    cancelSimulation();
    targets.value = [];
    clearReport();
  }

  return {
    targets,
    report,
    isAnalysing,
    simulationProgress,
    simulationWorker,
    analysisError,
    cardExactProgress,
    cardExactRunning,
    cardExactError,
    cardExactProbabilities,
    cardSimulationSummary,
    allCardRows,
    hasReport,
    failingTargets,
    passingTargets,
    overallHealth,
    autoDetectTargets,
    setTargets,
    addTarget,
    removeTarget,
    updateTarget,
    runKarsten,
    runSimulation,
    runExactForCardRows,
    cancelSimulation,
    analyse,
    clearReport,
    clearAll,
  };
});

function cardViewTargetId(card: CardRecord): string {
  return `card-view-${card.name}`;
}

function cardToCardViewTarget(card: CardRecord): SpellTarget | null {
  const target = cardToSpellTarget(card, "nice");
  if (Object.keys(target.requiredPips).length === 0) return null;
  return {
    ...target,
    id: cardViewTargetId(card),
    probabilityThreshold: 0.9,
  };
}

function isLandCard(card: CardRecord): boolean {
  if (card.faces?.length) {
    return card.faces.every((face) => face.typeLine.toLowerCase().includes("land"));
  }
  return card.typeLine.toLowerCase().includes("land");
}

function findResultForCard(
  card: CardRecord,
  results: SpellAnalysisResult[],
): SpellAnalysisResult | undefined {
  const normalizedNames = new Set([
    normalizeName(card.name),
    ...(card.faces?.map((face) => normalizeName(face.name)) ?? []),
  ]);
  return results.find((result) => normalizedNames.has(normalizeName(result.target.cardName)));
}

function fullCardImage(card: CardRecord | undefined): string {
  if (!card) return "";
  const faceImage =
    card.faces?.find((face) => face.imageUris?.large)?.imageUris?.large ??
    card.faces?.find((face) => face.imageUris?.normal)?.imageUris?.normal ??
    card.faces?.find((face) => face.imageUris?.artCrop)?.imageUris?.artCrop;

  return (
    card.imageUris?.large ??
    card.imageUris?.normal ??
    faceImage ??
    card.imageUris?.artCrop ??
    ""
  );
}

function normalizeName(name: string): string {
  return name.trim().toLowerCase();
}

export function isWorkerMessage(value: unknown): value is WorkerMessage {
  return isSafeWorkerMessage(value);
}
