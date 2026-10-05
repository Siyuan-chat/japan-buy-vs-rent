import type { ResolvedEngineInput, SimulationOptions } from './types.js';
import { buildMonthlySimulationPath } from './simulation.js';
import { calculateMortgagePayment } from './mortgage.js';
import { analyzeBreakEven } from './break-even.js';
import { validateEngineInput, validateSimulationOptions } from './validation.js';
import { EngineValidationError, type EngineIssue } from './errors.js';
export function runSimulation(input: ResolvedEngineInput, suppliedOptions?: SimulationOptions) {
  validateEngineInput(input);
  const options = suppliedOptions ?? {simulationHorizonMonths: input.holdingPeriodMonths, checkpointMonths: [input.holdingPeriodMonths]};
  validateSimulationOptions(options, input.holdingPeriodMonths);
  const series = buildMonthlySimulationPath(input,options.simulationHorizonMonths), decision = series[input.holdingPeriodMonths];
  const leader: 'tie' | 'buy' | 'rent' = Math.abs(decision.buyMinusRentYen) <= 0.01 ? 'tie' : decision.buyMinusRentYen > 0 ? 'buy' : 'rent';
  return {horizonMonths: options.simulationHorizonMonths, mortgage: {initialPrincipalYen: input.purchasePriceYen-input.downPaymentYen, scheduledMonthlyPaymentYen: calculateMortgagePayment(input.purchasePriceYen-input.downPaymentYen,input.annualMortgageRate,input.mortgageTermMonths)}, leader, decision,
    breakEven: options.calculateBreakEven === false ? null : analyzeBreakEven(series), checkpoints: [...new Set(options.checkpointMonths)].map(m => series[m]), timeSeries: options.includeMonthlyTimeSeries === false ? [] : series};
}
export type SimulationResult = ReturnType<typeof runSimulation>;

export type SimulationOutcome = {ok: true; value: SimulationResult} | {ok: false; error: EngineIssue};

/** JSON/form boundary. Does not validate provenance or frozen-input integrity. */
export function tryRunSimulation(input: unknown, options?: unknown): SimulationOutcome {
  try {
    validateEngineInput(input);
    if (options !== undefined) validateSimulationOptions(options, input.holdingPeriodMonths);
    return {ok: true, value: runSimulation(input, options as SimulationOptions | undefined)};
  } catch (error) {
    if (error instanceof EngineValidationError) return {ok: false, error: error.issue};
    if (error instanceof RangeError || (error instanceof Error && error.message === 'Non-finite simulation')) {
      return {ok: false, error: {code: 'NUMERIC_FAILURE', field: 'simulation', message: 'Calculation exceeded the supported numeric range'}};
    }
    throw error;
  }
}
