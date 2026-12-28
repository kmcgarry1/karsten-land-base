import type { WorkerMessage } from "../domain/types";
import { isSafeSimulationInput } from "../security/simulation";
import { sampleManaAvailability } from "./simulation-sampling";

self.onmessage = ({ data }: MessageEvent<WorkerMessage>) => {
  if (data?.type !== "start" || !isSafeSimulationInput(data.payload)) return;
  try {
    const result = sampleManaAvailability(data.payload, (progress) => {
      self.postMessage({ type: "progress", payload: { progress } } satisfies WorkerMessage);
    });
    self.postMessage({ type: "result", payload: result } satisfies WorkerMessage);
  } catch (error) {
    self.postMessage({
      type: "error", payload: { message: error instanceof Error ? error.message : String(error) },
    } satisfies WorkerMessage);
  }
};
