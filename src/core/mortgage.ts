import { mortgageAnnualToMonthlyRate } from './rates.js';
export interface MortgageMonth { month: number; openingBalanceYen: number; interestYen: number; principalYen: number; paymentYen: number; closingBalanceYen: number }
export function calculateMortgagePayment(principal: number, annual: number, term: number): number {
  if (!Number.isFinite(principal) || principal < 0 || !Number.isInteger(term) || term < 1 || term > 1200) throw new RangeError('Invalid mortgage principal/term');
  const r = mortgageAnnualToMonthlyRate(annual);
  if (!principal) return 0;
  return r === 0 ? principal / term : principal * r / -Math.expm1(-term * Math.log1p(r));
}
export function buildAmortizationSchedule(principal: number, annual: number, term: number): MortgageMonth[] {
  const payment = calculateMortgagePayment(principal, annual, term), rate = annual / 12;
  if (!principal) return [];
  let balance = principal;
  const rows: MortgageMonth[] = [];
  for (let month = 1; month <= term; month++) {
    const opening = balance, interest = opening * rate;
    const paid = month === term ? balance + interest : Math.min(payment, balance + interest);
    const repaid = paid - interest;
    balance = month === term ? 0 : Math.max(0, balance - repaid);
    rows.push({month, openingBalanceYen: opening, interestYen: interest, principalYen: repaid, paymentYen: paid, closingBalanceYen: balance});
  }
  return rows;
}
