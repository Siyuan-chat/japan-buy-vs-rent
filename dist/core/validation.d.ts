import type { ResolvedEngineInput, SimulationOptions } from './types.js';
export declare function validateEngineInput(value: unknown): asserts value is ResolvedEngineInput;
export declare function validateSimulationOptions(value: unknown, holdingPeriodMonths: number): asserts value is SimulationOptions;
