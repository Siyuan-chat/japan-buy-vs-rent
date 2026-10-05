export function mortgageAnnualToMonthlyRate(rate) {
    if (!Number.isFinite(rate) || rate < 0 || rate > 1)
        throw new RangeError('Invalid mortgage rate');
    return rate / 12;
}
export function effectiveAnnualToMonthlyRate(rate) {
    if (!Number.isFinite(rate) || rate <= -1 || rate > 1)
        throw new RangeError('Invalid effective annual rate');
    return Math.exp(Math.log1p(rate) / 12) - 1;
}
