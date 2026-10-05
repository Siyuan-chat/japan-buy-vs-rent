import type { ResolvedEngineInput, SimulationOptions } from './types.js';
import { type EngineIssue } from './errors.js';
export declare function runSimulation(input: ResolvedEngineInput, suppliedOptions?: SimulationOptions): {
    horizonMonths: number;
    mortgage: {
        initialPrincipalYen: number;
        scheduledMonthlyPaymentYen: number;
    };
    leader: "tie" | "buy" | "rent";
    decision: import("./types.js").MonthlyState;
    breakEven: {
        alreadyAheadAtMonthZero: boolean;
        firstCrossingMonth: number | null;
        sustainedCrossingMonth: number | null;
        transitions: number;
    } | null;
    checkpoints: import("./types.js").MonthlyState[];
    timeSeries: import("./types.js").MonthlyState[];
};
export type SimulationResult = ReturnType<typeof runSimulation>;
export type SimulationOutcome = {
    ok: true;
    value: SimulationResult;
} | {
    ok: false;
    error: EngineIssue;
};
/** JSON/form boundary. Does not validate provenance or frozen-input integrity. */
export declare function tryRunSimulation(input: unknown, options?: unknown): SimulationOutcome;
