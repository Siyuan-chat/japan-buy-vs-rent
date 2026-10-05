export function calculateDifferentialContributions(buy: number, rent: number) {
  if (![buy,rent].every(v => Number.isFinite(v) && v >= 0)) throw new RangeError('Invalid housing outflow');
  return {differenceBuyMinusRentYen: buy-rent, buyerContributionYen: Math.max(rent-buy,0), renterContributionYen: Math.max(buy-rent,0)};
}
export function advancePortfolio(opening: number, monthlyReturn: number, contribution: number) {
  if (![opening,monthlyReturn,contribution].every(Number.isFinite) || opening < 0 || contribution < 0 || monthlyReturn <= -1) throw new RangeError('Invalid portfolio input');
  return {openingBalanceYen: opening, investmentGainYen: opening * monthlyReturn, contributionYen: contribution, closingBalanceYen: opening * (1 + monthlyReturn) + contribution};
}
