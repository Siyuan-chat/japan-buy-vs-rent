"""Independent Decimal oracle. No production imports or fixture expected values.

Loan balances use the closed-form remaining-annuity balance. Portfolios use
discounted contribution sums instead of the production forward-balance recurrence.
"""
import json
import sys
from decimal import Decimal, getcontext

getcontext().prec = 80
D = Decimal
ZERO, ONE, TWELVE = D(0), D(1), D(12)


def cost(rule, value):
    return (rule.get('amountYen', ZERO) if rule['mode'] != 'percentage' else ZERO) + (rule.get('rate', ZERO) * value if rule['mode'] != 'fixed_amount' else ZERO)


def reference(i, horizon):
    price, down = i['purchasePriceYen'], i['downPaymentYen']
    debt, n, rate = price - down, int(i['mortgageTermMonths']), i['annualMortgageRate'] / TWELVE
    purchase = cost(i['purchaseCostRule'], price)
    if not debt:
        payment = ZERO
    elif not rate:
        payment = debt / n
    else:
        payment = debt * rate / (ONE - (ONE + rate) ** (-n))

    def remaining(m):
        if m >= n or not debt:
            return ZERO
        if not rate:
            return debt * (ONE - D(m) / n)
        power = (ONE + rate) ** n
        return debt * (power - (ONE + rate) ** m) / (power - ONE)

    growth = lambda name: (ONE + i[name]) ** (ONE / TWELVE)
    q, h, gr, go = (growth(k) for k in ['annualAlternativeReturn', 'annualHousePriceGrowth', 'annualRentGrowth', 'annualOwnershipCostGrowth'])
    owner = sum(i[k] for k in ['managementFeeMonthlyYen', 'repairReserveMonthlyYen', 'maintenanceMonthlyYen', 'propertyTaxMonthlyYen', 'insuranceMonthlyYen'])
    b0 = i['initialLiquidAssetsYen'] - down - purchase
    r0 = i['initialLiquidAssetsYen'] - i['rentalInitialCostsYen']
    discounted_b = discounted_r = discounted_signed = ZERO
    interest_sum = owner_sum = rent_sum = ZERO
    path = []
    for m in range(int(horizon) + 1):
        bflow = rflow = paid = interest = principal = ZERO
        if m:
            interest = remaining(m - 1) * rate
            paid = payment if m <= n and debt else ZERO
            principal = paid - interest
            recurring = owner * go ** (m - 1)
            bflow = paid + recurring
            rflow = i['comparableRentMonthlyYen'] * gr ** (m - 1)
            discounted_b += max(rflow - bflow, ZERO) / q ** m
            discounted_r += max(bflow - rflow, ZERO) / q ** m
            discounted_signed += (rflow - bflow) / q ** m
            interest_sum += interest
            owner_sum += recurring
            rent_sum += rflow
        value, loan = price * h ** m, remaining(m)
        if 'propertyDepreciation' in i:
            rule = i['propertyDepreciation']
            building = price * (ONE - rule['landShareRate'])
            accumulated = min(building, building * D(m) / rule['remainingMonths'])
            value = price - accumulated
        selling = cost(i['sellingCostRule'], value)
        net_sale = value - selling - loan
        buy = q ** m * (b0 + discounted_b)
        rent = q ** m * (r0 + discounted_r)
        # Independent signed cash-flow identity, including initial opportunity cost.
        difference = q ** m * (r0 * -ONE + b0 + discounted_signed) + net_sale
        path.append(dict(month=m, mortgageBalanceYen=loan, propertyValueYen=value,
                         sellingCostsYen=selling, saleProceedsYen=net_sale,
                         buyPortfolioYen=buy, rentPortfolioYen=rent,
                         buyNetWorthYen=buy + net_sale, rentNetWorthYen=rent,
                         buyMinusRentYen=difference,
                         buyEconomicCostYen=purchase + interest_sum + owner_sum + selling,
                         rentEconomicCostYen=i['rentalInitialCostsYen'] + rent_sum,
                         buyHousingOutflowYen=bflow, rentHousingOutflowYen=rflow,
                         mortgagePaymentYen=paid, interestYen=interest, principalYen=principal))
    return path


def run(payload):
    total, failures, max_error = 0, [], ZERO
    cases = []
    for scenario in payload['cases']:
        actual = scenario['result']
        expected = reference(scenario['input'], actual['horizonMonths'])
        case_max, comparisons = ZERO, 0
        for e, a in zip(expected, actual['timeSeries']):
            for field, value in e.items():
                if field == 'month':
                    continue
                error = abs(a[field] - value)
                max_error, case_max = max(max_error, error), max(case_max, error)
                comparisons += 1
                total += 1
                # Fixed 0.01 JPY threshold; no relative tolerance substitution.
                if error > D('0.01'):
                    failures.append(dict(case=scenario['name'], month=e['month'], field=field,
                                         expected=str(value), actual=str(a[field]), absoluteErrorYen=str(error)))
        assert len(expected) == len(actual['timeSeries']), 'Path length mismatch'
        ahead = [r['buyMinusRentYen'] >= D('-0.01') for r in expected]
        crossings = [m for m in range(1, len(ahead)) if not ahead[m - 1] and ahead[m]]
        sustained = None
        if ahead[-1]:
            sustained = len(ahead) - 1
            while sustained and ahead[sustained - 1]:
                sustained -= 1
        be = dict(alreadyAheadAtMonthZero=ahead[0], firstCrossingMonth=crossings[0] if crossings else None,
                  sustainedCrossingMonth=sustained, transitions=sum(a != b for a, b in zip(ahead, ahead[1:])))
        if be != actual['breakEven']:
            failures.append(dict(case=scenario['name'], field='breakEven', expected=be, actual=actual['breakEven']))
        t = int(scenario['input']['holdingPeriodMonths'])
        diff = expected[t]['buyMinusRentYen']
        leader = 'tie' if abs(diff) <= D('0.01') else 'buy' if diff > 0 else 'rent'
        if leader != actual['leader']:
            failures.append(dict(case=scenario['name'], field='leader', expected=leader, actual=actual['leader']))
        cases.append(dict(name=scenario['name'], months=len(expected), comparisons=comparisons, maxAbsoluteErrorYen=str(case_max)))
    return dict(status='PASS' if not failures else 'FAIL', oracle='Python Decimal 80 digits, closed-form debt and discounted cash flows',
                toleranceYen='0.01', cases=cases, comparisons=total, maxAbsoluteErrorYen=str(max_error), failures=failures)


if __name__ == '__main__':
    with open(sys.argv[1], encoding='utf8') as f:
        payload = json.load(f, parse_float=D, parse_int=D)
    result = run(payload)
    with open(sys.argv[2], 'w', encoding='utf8', newline='\n') as f:
        json.dump(result, f, ensure_ascii=False, indent=2)
        f.write('\n')
    print(json.dumps({k: result[k] for k in ['status', 'comparisons', 'maxAbsoluteErrorYen']}))
    sys.exit(0 if result['status'] == 'PASS' else 1)
