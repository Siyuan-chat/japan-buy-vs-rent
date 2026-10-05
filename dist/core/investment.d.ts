export declare function calculateDifferentialContributions(buy: number, rent: number): {
    differenceBuyMinusRentYen: number;
    buyerContributionYen: number;
    renterContributionYen: number;
};
export declare function advancePortfolio(opening: number, monthlyReturn: number, contribution: number): {
    openingBalanceYen: number;
    investmentGainYen: number;
    contributionYen: number;
    closingBalanceYen: number;
};
