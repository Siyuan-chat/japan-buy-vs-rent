import type { MonthlyState } from './types.js';
export function analyzeBreakEven(series: readonly MonthlyState[]) {
  if (!series.length) throw new RangeError('Empty path');
  const ahead = (r: MonthlyState) => r.buyMinusRentYen >= -0.01;
  let firstCrossingMonth: number | null = null, transitions = 0;
  for (let m = 1; m < series.length; m++) {
    if (ahead(series[m]) !== ahead(series[m-1])) transitions++;
    if (firstCrossingMonth === null && !ahead(series[m-1]) && ahead(series[m])) firstCrossingMonth = series[m].month;
  }
  let sustainedCrossingMonth: number | null = null;
  if (ahead(series[series.length-1])) {
    let i = series.length-1;
    while (i > 0 && ahead(series[i-1])) i--;
    sustainedCrossingMonth = series[i].month;
  }
  return {alreadyAheadAtMonthZero: ahead(series[0]), firstCrossingMonth, sustainedCrossingMonth, transitions};
}
export function findFirstBreakEvenMonth(series: readonly MonthlyState[]): number | null {
  const r = analyzeBreakEven(series); return r.alreadyAheadAtMonthZero ? 0 : r.firstCrossingMonth;
}
