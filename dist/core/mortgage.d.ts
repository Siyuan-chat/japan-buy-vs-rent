export interface MortgageMonth {
    month: number;
    openingBalanceYen: number;
    interestYen: number;
    principalYen: number;
    paymentYen: number;
    closingBalanceYen: number;
}
export declare function calculateMortgagePayment(principal: number, annual: number, term: number): number;
export declare function buildAmortizationSchedule(principal: number, annual: number, term: number): MortgageMonth[];
