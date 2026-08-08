/**
 * @license
 * SPDX-License-Identifier: Apache-2.0
 */

import React, { useState, useMemo, useEffect } from 'react';
import { 
  LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer,
  AreaChart, Area, BarChart, Bar, ComposedChart
} from 'recharts';
import { 
  TrendingUp, Wallet, DollarSign, Calendar, Info, Save, Copy, Trash2, RotateCcw, 
  ChevronRight, ChevronDown, Download, FileText, AlertTriangle, Users
} from 'lucide-react';
import { motion, AnimatePresence } from 'motion/react';
import { 
  INITIAL_INPUTS, 
  FinancialInputs, 
  runProjection, 
  runMonteCarlo, 
  formatCurrency, 
  formatPercent,
  cn 
} from './utils.ts';

import jsPDF from 'jspdf';
import autoTable from 'jspdf-autotable';

// --- Sub-components ---

const InputField = ({ label, value, onChange, type = "number", step = "1", prefix, suffix, tooltip }: any) => {
  const [localValue, setLocalValue] = React.useState(value);

  React.useEffect(() => {
    setLocalValue(value);
  }, [value]);

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setLocalValue(val);
    const parsed = parseFloat(val);
    if (!isNaN(parsed)) {
      onChange(parsed);
    } else if (val === "") {
      onChange(0);
    }
  };

  return (
    <div className="mb-4">
      <div className="flex items-center gap-1 mb-1 justify-between">
        <label className="input-label mb-0">{label}</label>
        {tooltip && (
          <div className="group relative cursor-help">
            <Info className="w-3 h-3 text-cool-grey" />
            <div className="absolute left-full ml-2 top-0 w-48 p-2 bg-secondary text-white text-[10px] rounded opacity-0 group-hover:opacity-100 transition-opacity z-50 pointer-events-none">
              {tooltip}
            </div>
          </div>
        )}
      </div>
      <div className="relative">
        {prefix && <span className="absolute left-3 top-1/2 -translate-y-1/2 text-cool-grey text-sm font-bold pointer-events-none">{prefix}</span>}
        <input
          type="text"
          value={localValue}
          onChange={handleChange}
          className={cn("minimal-input-field", prefix && "!pl-7", suffix && "!pr-7")}
        />
        {suffix && <span className="absolute right-3 top-1/2 -translate-y-1/2 text-cool-grey text-sm font-bold pointer-events-none">{suffix}</span>}
      </div>
    </div>
  );
};

const ToggleBox = ({ active, onClick, label, subtext }: any) => (
  <div className="minimal-toggle-box mb-3">
    <div>
      <div className="text-[12px] font-semibold text-secondary">{label}</div>
      {subtext && <div className="text-[11px] text-cool-grey">{subtext}</div>}
    </div>
    <button 
      onClick={onClick}
      className={cn(
        "relative w-8 h-4.5 rounded-full transition-colors",
        active ? "bg-primary" : "bg-gray-300"
      )}
    >
      <div className={cn(
        "absolute top-[2px] w-3.5 h-3.5 bg-white rounded-full transition-all",
        active ? "right-[2px]" : "left-[2px]"
      )} />
    </button>
  </div>
);

const TableInputField = ({ value, onSave, prefix = "", colorClass = "" }: { value: number, onSave: (v: number) => void, prefix?: string, colorClass?: string }) => {
  const [isEditing, setIsEditing] = useState(false);
  const [localValue, setLocalValue] = useState(value.toFixed(0));

  useEffect(() => {
    setLocalValue(value.toFixed(0));
  }, [value]);

  const handleBlur = () => {
    setIsEditing(false);
    const num = parseFloat(localValue.replace(/[^0-9.]/g, ''));
    if (!isNaN(num)) onSave(num);
    else setLocalValue(value.toFixed(0));
  };

  if (isEditing) {
    return (
      <input
        autoFocus
        type="text"
        className={cn("w-full text-right bg-white border border-primary rounded px-1 outline-none font-bold", colorClass)}
        value={localValue}
        onChange={(e) => setLocalValue(e.target.value)}
        onBlur={handleBlur}
        onKeyDown={(e) => {
          if (e.key === 'Enter') handleBlur();
          if (e.key === 'Escape') {
            setIsEditing(false);
            setLocalValue(value.toFixed(0));
          }
        }}
      />
    );
  }

  return (
    <div 
      onClick={() => setIsEditing(true)}
      className={cn("cursor-pointer hover:bg-black/5 rounded transition-colors px-1 font-medium", colorClass)}
    >
      {prefix}{formatCurrency(value)}
    </div>
  );
};

const SummaryCard = ({ title, value, icon: Icon, subtext, color = "primary" }: any) => {
  return (
    <motion.div 
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      className="minimal-card flex flex-col justify-between"
    >
      <div>
        <div className="minimal-card-label">{title}</div>
        <div className="minimal-card-value">{value}</div>
      </div>
      {subtext && <p className="text-[11px] text-cool-grey mt-1">{subtext}</p>}
    </motion.div>
  );
};

// --- Main App ---

export default function App() {
  const [inputs, setInputs] = useState<FinancialInputs>(INITIAL_INPUTS);
  const [activeTab, setActiveTab] = useState<'dashboard' | 'projections' | 'insights' | 'compare'>('dashboard');

  const resetInputs = () => {
    setInputs(INITIAL_INPUTS);
  };

  // Calculations
  const projection = useMemo(() => {
    const p = runProjection(inputs);
    return p.map(year => ({
      ...year,
      combinedDrawdown: year.withdrawalRequired + year.cashDrawdown + year.contributionsUsed
    }));
  }, [inputs]);
  const mcResults = useMemo(() => {
    if (inputs.isMonteCarloEnabled) return runMonteCarlo(inputs);
    return null;
  }, [inputs]);

  const currentNetWorth = inputs.investments + inputs.cash + (inputs.includeHomeInNetWorth ? (inputs.homeValue - inputs.mortgage) : 0);
  const yearsTo65_P1 = Math.max(0, inputs.person1.superStartAge - inputs.person1.age);
  const yearsTo65_P2 = Math.max(0, inputs.person2.superStartAge - inputs.person2.age);
  
  const sustainableDrawdown = inputs.investments * inputs.safeWithdrawalRate;
  
  // Coast FI check
  // Simple check: If we stop contributing now, what is the portfolio balance when the youngest turns 65?
  const youngestAge = Math.min(inputs.person1.age, inputs.person2.age);
  const currentDiffTo65 = 65 - youngestAge;
  const projectedAt65 = inputs.investments * Math.pow(1 + (inputs.isRealModeling ? inputs.annualReturn - inputs.inflationRate : inputs.annualReturn), Math.max(0, currentDiffTo65));
  const lifestyleNeedsAt65 = Math.max(0, inputs.annualSpending - (inputs.person1.superAmount + inputs.person2.superAmount));
  const fiTargetAt65 = lifestyleNeedsAt65 / inputs.safeWithdrawalRate;
  
  const coastStatus = projectedAt65 >= fiTargetAt65 ? "Coast FI now" : projectedAt65 >= fiTargetAt65 * 0.8 ? "Coast FI soon" : "Not yet";

  const exportCSV = () => {
    const headers = ["Year", "P1 Age", "P2 Age", "Starting Portfolio", "Contributions", "Growth", "Ending Portfolio", "Income", "Extra Income", "Super Income", "Drawdown", "Withdrawal %", "Total Funds Used", "Spending"];
    const rows = projection.map(p => [
      p.year, p.p1Age, p.p2Age, p.startingPortfolio, p.contributions, p.investmentGrowth, p.endingPortfolio, p.blogIncome, p.extraIncome, p.superIncome, p.withdrawalRequired + p.cashDrawdown + p.contributionsUsed, formatPercent(p.withdrawalRate), p.totalIncome, p.spending
    ]);
    const csvContent = "data:text/csv;charset=utf-8," + [headers.join(","), ...rows.map(r => r.join(","))].join("\n");
    const encodedUri = encodeURI(csvContent);
    const link = document.createElement("a");
    link.setAttribute("href", encodedUri);
    link.setAttribute("download", `projection_p1_p2.csv`);
    document.body.appendChild(link);
    link.click();
  };

  const exportPDF = () => {
    const doc = new jsPDF();
    
    doc.setFontSize(20);
    doc.setTextColor(40);
    doc.text("Coast FI Projection Plan", 14, 22);
    
    doc.setFontSize(10);
    doc.setTextColor(100);
    doc.text(`Scenario: Current Projection`, 14, 30);
    doc.text(`Generated on: ${new Date().toLocaleDateString()}`, 14, 35);
    doc.text(`Assumptions: ${formatPercent(inputs.annualReturn)} Return, ${formatPercent(inputs.safeWithdrawalRate)} SWR`, 14, 40);

    const tableColumn = ["Year", "P1", "P2", "Portfolio", "Income", "Super", "Drawdown", "Rate %"];
    const tableRows = projection.filter((_, index) => index % 2 === 0 || index === projection.length - 1).map(p => [
      p.year,
      p.p1Age,
      p.p2Age,
      formatCurrency(p.endingPortfolio),
      formatCurrency(p.blogIncome + p.extraIncome),
      formatCurrency(p.superIncome),
      formatCurrency(p.withdrawalRequired + p.cashDrawdown + p.contributionsUsed),
      formatPercent(p.withdrawalRate)
    ]);

    autoTable(doc, {
      head: [tableColumn],
      body: tableRows,
      startY: 50,
      theme: 'grid',
      headStyles: { fillColor: [255, 158, 27], textColor: [255, 255, 255], fontStyle: 'bold' },
      styles: { fontSize: 8, cellPadding: 3 },
      alternateRowStyles: { fillColor: [250, 250, 250] }
    });

    doc.save(`coast_fi_plan.pdf`);
  };

  return (
    <div className="min-h-screen bg-soft-cream font-sans antialiased flex flex-col">
      {/* Header */}
      <header className="minimal-header">
        <div className="flex items-center gap-3">
          <div className="minimal-logo">C</div>
          <div>
            <h1 className="text-lg font-bold text-deep-indigo leading-none">Coast FI Planner NZ</h1>
            <div className="flex items-center gap-2 mt-1">
              <div className="minimal-badge">
                Coast FI Scenario Plan
              </div>
            </div>
          </div>
        </div>
        <div className="flex gap-3">
          <button 
            onClick={exportCSV}
            className="bg-white border border-gray-300 text-cool-grey px-4 py-2 rounded-lg text-[13px] font-medium hover:bg-gray-50 transition-colors"
          >
            Export CSV
          </button>
          <button 
            onClick={exportPDF}
            className="bg-primary text-white border-none px-5 py-2 rounded-lg text-[13px] font-semibold hover:bg-primary/90 transition-colors shadow-sm"
          >
            Export PDF
          </button>
        </div>
      </header>

      {/* Summary Grid */}
      <div className="minimal-summary-grid">
        <SummaryCard 
          title="Net Worth" 
          value={formatCurrency(currentNetWorth)} 
          subtext={inputs.includeHomeInNetWorth ? "Incl. $1.1M Home" : "Excl. Home Equity"}
        />
        <SummaryCard 
          title="Investable Assets" 
          value={formatCurrency(inputs.investments + (inputs.isCashEnabled ? inputs.cash : 0))} 
          subtext={inputs.isContributionsEnabled ? `+ $${inputs.monthlyInvestmentContribution}/mo Contributions` : "Strategy: Stop Contributions"}
        />
        <SummaryCard 
          title="Sustainable Income" 
          value={`${formatCurrency(sustainableDrawdown + (inputs.isSuperEnabled ? (inputs.person1.superAmount + inputs.person2.superAmount) : 0))} /yr`} 
          subtext={`@ ${formatPercent(inputs.safeWithdrawalRate)} SWR${inputs.isSuperEnabled ? " + Super" : ""}`}
        />
        <SummaryCard 
          title="Financial Status" 
          value={coastStatus.toUpperCase()} 
          subtext={inputs.isMonteCarloEnabled && mcResults ? `PROBABILITY: ${formatPercent(mcResults.successProbability)}` : "Trajectory Stable"}
        />
      </div>

      <div className="flex-1 flex flex-col md:flex-row gap-5 p-4 md:px-6 md:pb-4 overflow-hidden">
        {/* Sidebar Inputs */}
        <aside className="w-full md:w-[320px] minimal-sidebar max-h-full">
          <section>
            <h2 className="text-[14px] font-bold text-secondary mb-4 uppercase tracking-wide">Personal Assumptions</h2>
            <div className="grid grid-cols-2 gap-3">
              <InputField label="Person 1 Age" value={inputs.person1.age} onChange={(v: number) => setInputs({ ...inputs, person1: { ...inputs.person1, age: v } })} />
              <InputField label="Person 2 Age" value={inputs.person2.age} onChange={(v: number) => setInputs({ ...inputs, person2: { ...inputs.person2, age: v } })} />
            </div>
            <InputField label="Life Expectancy" value={inputs.lifeExpectancy} onChange={(v: number) => setInputs({ ...inputs, lifeExpectancy: v })} />
            <InputField label="Investments" value={inputs.investments} onChange={(v: number) => setInputs({ ...inputs, investments: v })} prefix="$" />
            <InputField label="Monthly Investment" value={inputs.monthlyInvestmentContribution} onChange={(v: number) => setInputs({ ...inputs, monthlyInvestmentContribution: v })} prefix="$" />
            <div className="flex items-center gap-2 mb-4">
              <input 
                type="checkbox" 
                id="enableContributions" 
                checked={inputs.isContributionsEnabled} 
                onChange={(e) => setInputs({ ...inputs, isContributionsEnabled: e.target.checked })}
                className="accent-primary"
              />
              <label htmlFor="enableContributions" className="text-[11px] text-muted-blue font-medium">Enable Contributions</label>
            </div>
            <div className="space-y-1">
              <InputField label="Cash" value={inputs.cash} onChange={(v: number) => setInputs({ ...inputs, cash: v })} prefix="$" />
              <div className="flex items-center gap-2 mb-2">
                <input 
                  type="checkbox" 
                  id="enableCash" 
                  checked={inputs.isCashEnabled} 
                  onChange={(e) => setInputs({ ...inputs, isCashEnabled: e.target.checked })}
                  className="accent-primary"
                />
                <label htmlFor="enableCash" className="text-[11px] text-muted-blue font-medium">Include Cash in Calculation</label>
              </div>
            </div>
            <InputField label="Home Value" value={inputs.homeValue} onChange={(v: number) => setInputs({ ...inputs, homeValue: v })} prefix="$" />
            <div className="flex items-center gap-2 mt-1">
              <input 
                type="checkbox" 
                id="incHome" 
                checked={inputs.includeHomeInNetWorth} 
                onChange={(e) => setInputs({ ...inputs, includeHomeInNetWorth: e.target.checked })}
                className="accent-primary"
              />
              <label htmlFor="incHome" className="text-[11px] text-muted-blue font-medium">Include Home in Net Worth</label>
            </div>
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-secondary mb-4 uppercase tracking-wide border-t border-gray-100 pt-4">Lifestyle</h2>
            <InputField label="Annual Spending" value={inputs.annualSpending} onChange={(v: number) => setInputs({ ...inputs, annualSpending: v })} prefix="$" />
            <ToggleBox 
              active={inputs.isInflationEnabled} 
              onClick={() => setInputs({ ...inputs, isInflationEnabled: !inputs.isInflationEnabled })} 
              label="Inflation Adjust" 
              subtext={inputs.isInflationEnabled ? `Real (${formatPercent(inputs.inflationRate)})` : "Off (Flat Spend)"}
            />
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-secondary mb-4 uppercase tracking-wide border-t border-gray-100 pt-4">Income Sources</h2>
            <InputField label="Weekly Income" value={inputs.blogIncomeWeek} onChange={(v: number) => setInputs({ ...inputs, blogIncomeWeek: v })} prefix="$" />
            <div className="grid grid-cols-2 gap-3">
              <InputField label="Decline p.a." value={inputs.blogDeclineRate ? inputs.blogDeclineRate * 100 : ""} onChange={(v: number) => setInputs({ ...inputs, blogDeclineRate: v / 100 })} suffix="%" />
              <InputField label="Duration (Yrs)" value={inputs.blogIncomeDurationYears || ""} onChange={(v: number) => setInputs({ ...inputs, blogIncomeDurationYears: v })} />
            </div>

            <div className="grid grid-cols-2 gap-3 border-t border-gray-50 pt-4">
              <InputField label="NZ Super Amount" value={inputs.person1.superAmount} onChange={(v: number) => setInputs({ ...inputs, person1: { ...inputs.person1, superAmount: v }, person2: { ...inputs.person2, superAmount: v } })} prefix="$" />
              <InputField label="Starts at Age" value={inputs.person2.superStartAge} onChange={(v: number) => setInputs({ ...inputs, person1: { ...inputs.person1, superStartAge: v }, person2: { ...inputs.person2, superStartAge: v } })} />
            </div>
            <ToggleBox 
              active={inputs.isSuperEnabled} 
              onClick={() => setInputs({ ...inputs, isSuperEnabled: !inputs.isSuperEnabled })} 
              label="Include NZ Super" 
              subtext={inputs.isSuperEnabled ? "Factored into income" : "Excluded from plan"}
            />
            <ToggleBox 
              active={inputs.isSuperInflationEnabled} 
              onClick={() => setInputs({ ...inputs, isSuperInflationEnabled: !inputs.isSuperInflationEnabled })} 
              label="NZ Super Inflation Adjust" 
              subtext={inputs.isSuperInflationEnabled ? "Grows at 2-3% p.a." : "Fixed Amount"}
            />
          </section>

          <section>
            <h2 className="text-[14px] font-bold text-secondary mb-4 uppercase tracking-wide border-t border-gray-100 pt-4">Sim Settings</h2>
            <InputField label="Safe Withdrawal Rate" value={inputs.safeWithdrawalRate * 100} onChange={(v: number) => setInputs({ ...inputs, safeWithdrawalRate: v / 100 })} suffix="%" step="0.1" />
            <ToggleBox 
              active={inputs.isMonteCarloEnabled} 
              onClick={() => setInputs({ ...inputs, isMonteCarloEnabled: !inputs.isMonteCarloEnabled })} 
              label="Monte Carlo Mode" 
              subtext={`${inputs.mcSimulations} simulations`}
            />
            {inputs.isMonteCarloEnabled && (
              <div className="mt-2 space-y-1 p-3 bg-soft-cream rounded-lg border border-primary/20">
                <InputField label="Volatility" value={inputs.mcVolatility * 100} onChange={(v: number) => setInputs({ ...inputs, mcVolatility: v / 100 })} suffix="%" />
                <InputField label="Simulations" value={inputs.mcSimulations} onChange={(v: number) => setInputs({ ...inputs, mcSimulations: v })} />
              </div>
            )}
            <InputField label="Assumed Return" value={inputs.annualReturn * 100} onChange={(v: number) => setInputs({ ...inputs, annualReturn: v / 100 })} suffix="%" step="0.1" />
            <button 
              onClick={resetInputs}
              className="w-full text-center text-[12px] font-bold text-cool-grey hover:text-secondary py-2 mt-4 transition-all"
            >
              Reset to Defaults
            </button>
          </section>
        </aside>

        {/* Main Area */}
        <div className="flex-1 flex flex-col gap-5 overflow-hidden">
          <div className="bg-white rounded-2xl border border-black/5 flex-1 p-6 flex flex-col overflow-hidden shadow-sm">
            <header className="flex items-center justify-between mb-6">
              <nav className="flex gap-4">
                {['dashboard', 'projections'].map((tab) => (
                  <button
                    key={tab}
                    onClick={() => setActiveTab(tab as any)}
                    className={cn(
                      "text-sm font-bold pb-2 transition-all border-b-2",
                      activeTab === tab 
                        ? "border-primary text-secondary" 
                        : "border-transparent text-cool-grey hover:text-secondary"
                    )}
                  >
                    {tab.toUpperCase()}
                  </button>
                ))}
              </nav>
            </header>


        {/* Summary Cards */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6 mb-8">
          <SummaryCard 
            title="Investable Assets" 
            value={formatCurrency(inputs.investments + inputs.cash)} 
            icon={Wallet} 
            color="primary"
          />
          <SummaryCard 
            title="Net Worth" 
            value={formatCurrency(currentNetWorth)} 
            icon={DollarSign} 
            color="secondary"
            subtext={inputs.includeHomeInNetWorth ? "Including home equity" : "Excluding home equity"}
          />
          <SummaryCard 
            title="Status" 
            value={coastStatus} 
            icon={TrendingUp} 
            color={coastStatus === "Coast FI now" ? "teal" : coastStatus === "Coast FI soon" ? "primary" : "coral"}
            subtext={coastStatus === "Coast FI now" ? "Trajectory robust" : "Almost there"}
          />
          <SummaryCard 
            title="Sustainable Spend" 
            value={formatCurrency(sustainableDrawdown + (inputs.isSuperEnabled ? (inputs.person1.superAmount + inputs.person2.superAmount) : 0))} 
            icon={DollarSign} 
            color="teal"
            subtext={`Using ${formatPercent(inputs.safeWithdrawalRate)} SWR${inputs.isSuperEnabled ? " + Super" : ""}`}
          />
        </div>

            <AnimatePresence mode="wait">
              {activeTab === 'dashboard' && (
                <motion.div
                  key="dashboard"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex-1 flex flex-col gap-8 overflow-y-auto pr-2"
                >
                  <div className="grid grid-cols-1 xl:grid-cols-2 gap-8">
                    <div className="h-[300px]">
                      <h3 className="text-sm font-bold text-secondary mb-4 uppercase tracking-wide">Net Worth Projection</h3>
                      <ResponsiveContainer width="100%" height="100%">
                        <AreaChart data={projection}>
                          <defs>
                            <linearGradient id="colorPortfolio" x1="0" y1="0" x2="0" y2="1">
                              <stop offset="5%" stopColor="#FF9E1B" stopOpacity={0.3}/>
                              <stop offset="95%" stopColor="#FF9E1B" stopOpacity={0}/>
                            </linearGradient>
                          </defs>
                          <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                          <XAxis dataKey="p2Age" fontSize={10} />
                          <YAxis tickFormatter={(v) => `$${(v/1000000).toFixed(1)}m`} fontSize={10} />
                          <Tooltip 
                            formatter={(v: number, name: string, entry: any) => {
                              const base = formatCurrency(v);
                              if (name === "Investments" && entry.payload.withdrawalRate > 0) {
                                return [base + " (" + formatPercent(entry.payload.withdrawalRate) + " withdrawal rate)", name];
                              }
                              return [base, name];
                            }} 
                          />
                          <Area type="monotone" dataKey="endingPortfolio" stroke="#FF9E1B" fillOpacity={1} fill="url(#colorPortfolio)" name="Investments" />
                        </AreaChart>
                      </ResponsiveContainer>
                    </div>

                    <div className="h-[300px]">
                      <h3 className="text-sm font-bold text-secondary mb-4 uppercase tracking-wide">Income & Spending</h3>
                      <ResponsiveContainer width="100%" height="100%">
                          <ComposedChart data={projection}>
                              <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#F3F4F6" />
                              <XAxis dataKey="p2Age" fontSize={10} />
                              <YAxis tickFormatter={(v) => `$${v/1000}k`} fontSize={10} />
                              <Tooltip 
                                formatter={(v: number, name: string, entry: any) => {
                                  const base = formatCurrency(v);
                                  if (name === "Portfolio Drawdown" && entry.payload.withdrawalRate > 0) {
                                    return [base + " (" + formatPercent(entry.payload.withdrawalRate) + ")", name];
                                  }
                                  return [base, name];
                                }} 
                              />
                              <Legend 
                                verticalAlign="bottom" 
                                height={36} 
                                iconType="circle" 
                                iconSize={8}
                                wrapperStyle={{ fontSize: '10px', paddingTop: '10px' }}
                              />
                              <Bar dataKey="blogIncome" stackId="a" fill="#FF9E1B" name="Income" />
                              <Bar dataKey="extraIncome" stackId="a" fill="#8A8FA3" name="Extra Income" />
                              <Bar dataKey="superIncome" stackId="a" fill="#2EC4B6" name="NZ Super" />
                              <Bar dataKey="combinedDrawdown" stackId="a" fill="#FF6B4A" name="Portfolio Drawdown" />
                              <Line type="monotone" dataKey="spending" stroke="#333" strokeWidth={2} dot={false} name="Annual Spending" />
                          </ComposedChart>
                      </ResponsiveContainer>
                    </div>
                  </div>

                  <div className="minimal-insight-box">
                    <div className="minimal-insight-title">What this scenario means</div>
                    <div className="minimal-insight-text">
                      Based on your current portfolio of <strong>{formatCurrency(inputs.investments)}</strong> and consistent income, this scenario <strong>appears</strong> {projection[projection.length-1].endingPortfolio > 0 ? "robust" : "challenging"}. 
                      The income streams {projection[20].blogIncome > 0 ? "suggest" : "are offset by"} the remaining balance. 
                      It <strong>suggests</strong> that you <strong>likely</strong> {coastStatus === "Coast FI now" ? "have already reached Coast FI," : "are within reach of Coast FI,"} meaning you do not need to contribute much more to your principal to reach a comfortable retirement by age 65.
                    </div>
                  </div>
                </motion.div>
              )}

              {activeTab === 'projections' && (
                <motion.div
                  key="projections"
                  initial={{ opacity: 0, x: 20 }}
                  animate={{ opacity: 1, x: 0 }}
                  exit={{ opacity: 0, x: -20 }}
                  className="flex-1 overflow-auto"
                >
                  <table className="w-full text-left border-collapse text-[12px]">
                    <thead>
                      <tr className="border-b border-gray-100">
                        <th className="py-2 text-cool-grey uppercase font-bold">Year</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold">Portfolio</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold whitespace-nowrap">Add. Invest</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold">Cash</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold">Income</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold w-16">Spend</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold w-16">Rate %</th>
                        <th className="py-2 text-right text-cool-grey uppercase font-bold">Total</th>
                      </tr>
                    </thead>
                    <tbody>
                      {projection.map((p, i) => (
                        <tr key={i} className="border-b border-gray-50 hover:bg-gray-50">
                          <td className="py-2 text-cool-grey">{p.year}s ({p.p1Age}/{p.p2Age})</td>
                          <td className="py-2 text-right">
                            <TableInputField 
                              value={p.startingPortfolio} 
                              onSave={(v) => {
                                if (p.year === 0) {
                                  setInputs({ ...inputs, investments: v });
                                } else {
                                  const overrides = { ...inputs.overrides };
                                  overrides[p.year] = { ...overrides[p.year], investments: v };
                                  setInputs({ ...inputs, overrides });
                                }
                              }} 
                            />
                          </td>
                          <td className="py-2 text-right">
                            <TableInputField 
                              value={p.contributions} 
                              prefix="+"
                              colorClass="text-primary"
                              onSave={(v) => {
                                const overrides = { ...inputs.overrides };
                                overrides[p.year] = { ...overrides[p.year], contributions: v };
                                setInputs({ ...inputs, overrides });
                              }}
                            />
                          </td>
                          <td className="py-2 text-right text-cool-grey">
                            {formatCurrency(p.endingCash)}
                          </td>
                          <td className="py-2 text-right text-teal">
                            <TableInputField 
                              value={p.baseIncome} 
                              prefix="+"
                              colorClass="text-teal"
                              onSave={(v) => {
                                const overrides = { ...inputs.overrides };
                                overrides[p.year] = { ...overrides[p.year], income: v };
                                setInputs({ ...inputs, overrides });
                              }}
                            />
                          </td>
                          <td className="py-2 text-right text-warm-coral">
                            <TableInputField 
                              value={p.spending} 
                              prefix="-"
                              colorClass="text-warm-coral"
                              onSave={(v) => {
                                const overrides = { ...inputs.overrides };
                                overrides[p.year] = { ...overrides[p.year], spending: v };
                                setInputs({ ...inputs, overrides });
                              }} 
                            />
                          </td>
                          <td className="py-2 text-right text-xs text-cool-grey">
                            {p.withdrawalRate > 0 ? formatPercent(p.withdrawalRate) : "—"}
                          </td>
                          <td className="py-2 text-right font-bold text-secondary">{formatCurrency(p.endingPortfolio + p.endingCash)}</td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>
      </div>

      <footer className="minimal-footer">
        <div className="flex flex-wrap gap-x-6 gap-y-1 text-[11px]">
          <span className="flex items-center gap-1.5 opacity-70">
            <div className="w-1.5 h-1.5 bg-primary rounded-full" /> 
            Home equity is excluded from retirement income projections
          </span>
          <span className="flex items-center gap-1.5 opacity-70">
            <div className="w-1.5 h-1.5 bg-primary rounded-full" /> 
            Monte Carlo results are simulations, not guarantees
          </span>
          <span className="flex items-center gap-1.5 opacity-70">
            <div className="w-1.5 h-1.5 bg-primary rounded-full" /> 
            NZ Super values based on standard rates
          </span>
        </div>
        <div className="md:ml-auto font-medium text-muted-blue">
          Kiwi Coast FI Planner NZ
        </div>
      </footer>
    </div>
  );
}
