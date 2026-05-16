import { clsx, type ClassValue } from 'clsx';
import { twMerge } from 'tailwind-merge';

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export const formatCurrency = (value: number) => {
  if (isNaN(value) || value === null) return '$0';
  const formatter = new Intl.NumberFormat('en-NZ', {
    style: 'currency',
    currency: 'NZD',
    maximumFractionDigits: 0,
  });
  // Force just $ if the locale returns NZ$ or other variations
  return formatter.format(value).replace(/NZ\$/g, '$');
};

export const formatPercent = (value: number) => {
  if (isNaN(value) || value === null) return '0%';
  return new Intl.NumberFormat('en-NZ', {
    style: 'percent',
    minimumFractionDigits: 1,
    maximumFractionDigits: 1,
  }).format(value);
};

export interface Person {
  name: string;
  age: number;
  superStartAge: number;
  superAmount: number;
}

export interface YearOverrides {
  spending?: number;
  income?: number;
  investments?: number;
  contributions?: number;
}

export interface FinancialInputs {
  person1: Person;
  person2: Person;
  homeValue: number;
  mortgage: number;
  debt: number;
  investments: number;
  cash: number;
  cashTarget: number;
  emergencyFundMin: number;
  annualSpending: number;
  blogIncomeWeek: number;
  blogIncomeDurationYears: number;
  sharesiesAffiliateMonth: number;
  monthlyInvestmentContribution: number;
  annualReturn: number;
  safeWithdrawalRate: number;
  blogDeclineRate: number;
  inflationRate: number;
  isInflationEnabled: boolean;
  isMonteCarloEnabled: boolean;
  isRealModeling: boolean;
  mcVolatility: number;
  mcSimulations: number;
  includeHomeInNetWorth: boolean;
  isSuperInflationEnabled: boolean;
  isSuperEnabled: boolean;
  isCashEnabled: boolean;
  isContributionsEnabled: boolean;
  lifeExpectancy: number;
  overrides?: Record<number, YearOverrides>;
}

export interface YearProjection {
  year: number;
  p1Age: number;
  p2Age: number;
  startingPortfolio: number;
  contributions: number;
  investmentGrowth: number;
  endingPortfolio: number;
  blogIncome: number;
  extraIncome: number;
  superIncome: number;
  otherIncome: number;
  baseIncome: number;
  withdrawalRequired: number;
  cashDrawdown: number;
  contributionsUsed: number;
  withdrawalRate: number;
  endingCash: number;
  totalIncome: number;
  spending: number;
  surplus: number;
}

export const INITIAL_INPUTS: FinancialInputs = {
  person1: { name: 'Person 1', age: 52, superStartAge: 65, superAmount: 22205 },
  person2: { name: 'Person 2', age: 53, superStartAge: 65, superAmount: 22205 },
  homeValue: 1000000,
  mortgage: 0,
  debt: 0,
  investments: 740000,
  cash: 15000,
  cashTarget: 25000,
  emergencyFundMin: 10000,
  annualSpending: 80000,
  blogIncomeWeek: 1500,
  blogIncomeDurationYears: 13,
  sharesiesAffiliateMonth: 500,
  monthlyInvestmentContribution: 400,
  annualReturn: 0.10,
  safeWithdrawalRate: 0.05,
  blogDeclineRate: 0.15,
  inflationRate: 0.02,
  isInflationEnabled: false,
  isMonteCarloEnabled: false,
  isRealModeling: true,
  mcVolatility: 0.15,
  mcSimulations: 500,
  includeHomeInNetWorth: false,
  isSuperInflationEnabled: false,
  isSuperEnabled: false,
  isCashEnabled: true,
  isContributionsEnabled: true,
  lifeExpectancy: 90,
};

export function runProjection(inputs: FinancialInputs, randomReturns?: number[]): YearProjection[] {
  const years = inputs.lifeExpectancy - Math.min(inputs.person1.age, inputs.person2.age);
  const projections: YearProjection[] = [];

  let currentInvestments = inputs.investments;
  let currentCash = inputs.isCashEnabled ? inputs.cash : 0;
  let currentBlogIncomeYear = inputs.blogIncomeWeek * 52;
  let currentSpending = inputs.annualSpending;

  for (let y = 0; y <= years; y++) {
    const p1Age = inputs.person1.age + y;
    const p2Age = inputs.person2.age + y;

    // 1. Calculate non-portfolio income for the year
    let blogIncome = y < inputs.blogIncomeDurationYears ? currentBlogIncomeYear : 0;
    
    let superIncome = 0;
    if (inputs.isSuperEnabled) {
      if (p1Age >= inputs.person1.superStartAge) superIncome += inputs.person1.superAmount;
      if (p2Age >= inputs.person2.superStartAge) superIncome += inputs.person2.superAmount;

      if (inputs.isSuperInflationEnabled) {
        const superInflationFactor = Math.pow(1 + inputs.inflationRate, y);
        superIncome *= superInflationFactor;
      }
    }

    const calculatedBase = blogIncome + superIncome;
    let baseIncome = calculatedBase;
    let extraIncome = 0;
    
    // Apply Income Override
    const yearOverride = inputs.overrides?.[y];
    if (yearOverride?.income !== undefined) {
      baseIncome = yearOverride.income;
      extraIncome = Math.max(0, baseIncome - calculatedBase);
    }

    // 2. Contributions
    const affiliateInvested = inputs.sharesiesAffiliateMonth * 12;
    const regularInvested = inputs.monthlyInvestmentContribution * 12;
    let totalContributions = inputs.isContributionsEnabled ? (affiliateInvested + regularInvested) : 0;

    // Apply Contributions Override
    if (yearOverride?.contributions !== undefined) {
      totalContributions = yearOverride.contributions;
    }

    // 3. Spending
    const inflationFactor = inputs.isInflationEnabled ? Math.pow(1 + inputs.inflationRate, y) : 1;
    let yearSpending = currentSpending * inflationFactor;
    
    // Apply Spend Override
    if (yearOverride?.spending !== undefined) {
      yearSpending = yearOverride.spending;
    }

    // 4. Withdrawal / Surplus logic
    let withdrawalRequired = 0;
    let cashDrawdown = 0;
    let contributionsUsed = 0;
    let netFlowToInvest = totalContributions;

    const netCashFlow = baseIncome - yearSpending;

    if (netCashFlow < 0) {
      // Shortfall: We use regular contributions to cover shortfall first
      let shortfall = Math.abs(netCashFlow);
      
      if (netFlowToInvest >= shortfall) {
        contributionsUsed = shortfall;
        netFlowToInvest -= shortfall;
        shortfall = 0;
      } else {
        contributionsUsed = netFlowToInvest;
        shortfall -= netFlowToInvest;
        netFlowToInvest = 0;
      }

      // If still shortfall, use cash (only if enabled)
      if (inputs.isCashEnabled && shortfall > 0) {
        if (currentCash >= shortfall) {
          cashDrawdown = shortfall;
          currentCash -= shortfall;
          shortfall = 0;
        } else {
          cashDrawdown = currentCash;
          shortfall -= currentCash;
          currentCash = 0;
        }
      }

      // If still shortfall, withdrawal from investments is required
      if (shortfall > 0) {
        withdrawalRequired = shortfall;
      }
    } else {
      // Surplus: Regular contributions happen, then we check for extra surplus
      netFlowToInvest += netCashFlow;
    }

    // 5. Portfolio Growth
    let startingPortfolio = currentInvestments;

    // Apply Portfolio (Investments) Override
    if (yearOverride?.investments !== undefined) {
      startingPortfolio = yearOverride.investments;
    }

    const growthRate = randomReturns ? randomReturns[y] : (inputs.isRealModeling ? (inputs.annualReturn - (inputs.isInflationEnabled ? 0 : inputs.inflationRate)) : inputs.annualReturn);
    
    // Manage Cash Target before investing surplus (only if enabled)
    if (inputs.isCashEnabled && netFlowToInvest > 0 && currentCash < inputs.cashTarget) {
      const topUpNeeded = inputs.cashTarget - currentCash;
      const toCash = Math.min(topUpNeeded, netFlowToInvest);
      currentCash += toCash;
      netFlowToInvest -= toCash;
    }

    // Growth calculation: Apply full growth to starting portfolio, and half-year growth to net flows
    // This assumes contributions/withdrawals happen evenly throughout the year
    const growthFromStart = startingPortfolio * growthRate;
    const growthFromFlows = (netFlowToInvest - withdrawalRequired) * (growthRate / 2);
    const investmentGrowth = growthFromStart + growthFromFlows;
    
    currentInvestments = startingPortfolio + netFlowToInvest - withdrawalRequired + investmentGrowth;
    
    if (currentInvestments < 0) {
      // If investments are exhausted, try to take any remaining balance from cash
      currentCash = Math.max(0, currentCash + currentInvestments);
      currentInvestments = 0;
    }

    projections.push({
      year: y,
      p1Age,
      p2Age,
      startingPortfolio,
      contributions: totalContributions,
      investmentGrowth: Math.max(0, investmentGrowth),
      endingPortfolio: currentInvestments,
      blogIncome,
      extraIncome,
      superIncome,
      otherIncome: 0,
      baseIncome,
      withdrawalRequired,
      cashDrawdown,
      contributionsUsed,
      withdrawalRate: startingPortfolio > 0 ? (withdrawalRequired / startingPortfolio) : 0,
      endingCash: currentCash,
      totalIncome: baseIncome + withdrawalRequired + cashDrawdown + contributionsUsed,
      spending: yearSpending,
      surplus: netFlowToInvest,
    });

    // Update for next year
    currentBlogIncomeYear *= (1 - inputs.blogDeclineRate);
  }

  return projections;
}

export function runMonteCarlo(inputs: FinancialInputs) {
  const sims = inputs.mcSimulations;
  const years = inputs.lifeExpectancy - Math.min(inputs.person1.age, inputs.person2.age);
  const allResults: number[][] = []; // endingPortfolio per year per sim

  for (let i = 0; i < sims; i++) {
    const randomReturns = Array.from({ length: years + 1 }, () => {
      // Normal distribution approx using Box-Muller
      const u1 = Math.random();
      const u2 = Math.random();
      const z = Math.sqrt(-2.0 * Math.log(u1)) * Math.cos(2.0 * Math.PI * u2);
      return inputs.annualReturn + z * inputs.mcVolatility;
    });

    const projection = runProjection(inputs, randomReturns);
    allResults.push(projection.map(p => p.endingPortfolio + p.endingCash));
  }

  // Calculate percentiles
  const percentiles: { year: number; p10: number; p50: number; p90: number }[] = [];
  for (let y = 0; y <= years; y++) {
    const yearValues = allResults.map(sim => sim[y]).sort((a, b) => a - b);
    percentiles.push({
      year: y,
      p10: yearValues[Math.floor(sims * 0.1)],
      p50: yearValues[Math.floor(sims * 0.5)],
      p90: yearValues[Math.floor(sims * 0.9)],
    });
  }

  const successCount = allResults.filter(sim => sim[sim.length - 1] > 0).length;
  const successProbability = successCount / sims;

  return { percentiles, successProbability };
}
