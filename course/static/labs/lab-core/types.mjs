/** @typedef {"standard" | "hacker"} DifficultyMode */
/** @typedef {{ id: string, label: string, passed: boolean }} ObjectiveStatus */
/** @typedef {{ completed: boolean, objectives: ObjectiveStatus[], feedback?: string }} MissionValidationResult */
/**
 * @template TState
 * @typedef {{
 *   id: string, chapterId: string, title: string, description: string,
 *   hints: [string, string, string], setupState: () => TState,
 *   validate: (state: TState) => MissionValidationResult
 * }} Mission
 */
/**
 * @template TState
 * @typedef {{ nextState: TState, output: string, ok: boolean }} ExecutionResult
 */
/**
 * @template TState, TInput
 * @typedef {{
 *   id: string, execute: (state: TState, input: TInput) => ExecutionResult<TState>,
 *   getPromptLabel?: (state: TState) => string
 * }} LabEngineContract
 */

export const DIFFICULTY_MODES = Object.freeze(["standard", "hacker"]);

export function isMission(mission) {
  return Boolean(
    mission
    && typeof mission.id === "string"
    && typeof mission.chapterId === "string"
    && typeof mission.setupState === "function"
    && typeof mission.validate === "function"
    && Array.isArray(mission.hints)
    && mission.hints.length === 3,
  );
}

export function validateMissionResult(result) {
  if (!result || typeof result.completed !== "boolean" || !Array.isArray(result.objectives)) {
    throw new TypeError("El validador de la misión debe devolver completed y objectives.");
  }
  return {
    ...result,
    objectives: result.objectives.map((objective) => {
      if (typeof objective.id !== "string" || typeof objective.label !== "string" || typeof objective.passed !== "boolean") {
        throw new TypeError("Cada objetivo requiere id, label y passed.");
      }
      return objective;
    }),
  };
}

export function validateExecutionResult(result) {
  if (!result || typeof result.output !== "string" || typeof result.ok !== "boolean" || !("nextState" in result)) {
    throw new TypeError("El motor debe devolver nextState, output y ok.");
  }
  return result;
}
