import type { MonthlyState } from './types.js';
export declare function analyzeBreakEven(series: readonly MonthlyState[]): {
    alreadyAheadAtMonthZero: boolean;
    firstCrossingMonth: number | null;
    sustainedCrossingMonth: number | null;
    transitions: number;
};
export declare function findFirstBreakEvenMonth(series: readonly MonthlyState[]): number | null;
