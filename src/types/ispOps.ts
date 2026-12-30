export type OpticalHealth = 'Optimal' | 'Marginal' | 'Critical / High Loss' | 'Overload' | 'No Signal';

export interface PingCheckRecord {
  id: string;
  linkId: string;
  timestamp: string;
  latencyMs: number | null;
  packetLossPct: number;
  status: 'Up' | 'Degraded' | 'Down';
  source: 'Manual / CLI' | 'Browser HTTP';
  note: string;
}

export interface OpticalReadingRecord {
  id: string;
  linkId: string;
  timestamp: string;
  txDbm: number | null;
  rxDbm: number | null;
  temperatureC: number | null;
  voltageV: number | null;
  note: string;
}

export interface MonitoredLink {
  id: string;
  name: string;
  targetHost: string;
  kind: 'OLT' | 'Core Router / BNG' | 'Switch' | 'Fiber Uplink' | 'Client ONT';
  vendor: string;
  branchName: string;
  portInterface: string;
  ponClass: 'GPON B+' | 'GPON C+' | 'GPON C++' | '1G/10G SFP';
  status: 'Up' | 'Degraded' | 'Down' | 'Unknown';
  lastLatencyMs: number | null;
  lastPacketLossPct: number;
  lastTxDbm: number | null;
  lastRxDbm: number | null;
  lastTempC: number | null;
  lastCheckedAt: string;
  notes: string;
}

export function evaluateOpticalRx(
  rxDbm: number | null,
  ponClass: MonitoredLink['ponClass'] = 'GPON C+'
): OpticalHealth {
  if (rxDbm === null || !Number.isFinite(rxDbm)) return 'No Signal';
  const overloadLimit = ponClass === '1G/10G SFP' ? -1 : -8;
  const optimalFloor = ponClass === 'GPON B+' ? -23 : ponClass === 'GPON C++' ? -27 : ponClass === '1G/10G SFP' ? -14 : -24;
  const criticalFloor = ponClass === 'GPON B+' ? -26.5 : ponClass === 'GPON C++' ? -30 : ponClass === '1G/10G SFP' ? -18 : -27.5;

  if (rxDbm > overloadLimit) return 'Overload';
  if (rxDbm >= optimalFloor) return 'Optimal';
  if (rxDbm >= criticalFloor) return 'Marginal';
  return 'Critical / High Loss';
}

export type InventoryCategory =
  | 'OLT Chassis'
  | 'Core Router / BNG'
  | 'Switch'
  | 'Client ONT / ONU'
  | 'Client Wi-Fi Router'
  | 'SFP / Transceiver'
  | 'Fiber Cable Drum (m)'
  | 'Optical Splitter'
  | 'Patch Cord / Drop'
  | 'UPS / Battery'
  | 'Media Converter'
  | 'Other';

export const INVENTORY_CATEGORIES: InventoryCategory[] = [
  'OLT Chassis',
  'Core Router / BNG',
  'Switch',
  'Client ONT / ONU',
  'Client Wi-Fi Router',
  'SFP / Transceiver',
  'Fiber Cable Drum (m)',
  'Optical Splitter',
  'Patch Cord / Drop',
  'UPS / Battery',
  'Media Converter',
  'Other',
];

export type InventoryCondition = 'New' | 'Deployed' | 'In Repair' | 'Faulty' | 'Retired';

export interface InventoryItem {
  id: string;
  sku: string;
  name: string;
  category: InventoryCategory;
  brand: string;
  model: string;
  serialNumber: string;
  macAddress: string;
  quantity: number;
  unit: string;
  minStock: number;
  unitCostNpr: number;
  condition: InventoryCondition;
  branchName: string;
  assignedToType: 'Stock' | 'Subscriber' | 'POP / Site' | 'Staff';
  assignedToName: string;
  warrantyExpiry: string;
  updatedAt: string;
  notes: string;
}

export type MaritalStatus = 'Single' | 'Married';
export type RetirementScheme = 'SSF' | 'EPF' | 'None';
export type EmployeeStatus = 'Active' | 'On Leave' | 'Resigned';
export type EmploymentType = 'Permanent' | 'Contract' | 'Probation';

export interface EmployeeRecord {
  id: string;
  employeeCode: string;
  fullName: string;
  designation: string;
  department: 'NOC' | 'Field Tech' | 'Billing' | 'Admin' | 'Sales' | 'Support';
  branchName: string;
  phone: string;
  email: string;
  panNumber: string;
  bankName: string;
  bankAccount: string;
  joinDate: string;
  employmentType: EmploymentType;
  maritalStatus: MaritalStatus;
  isFemaleTaxRebate: boolean;
  retirementScheme: RetirementScheme;
  status: EmployeeStatus;
  // Monthly salary components (NPR)
  basicSalary: number;
  dearnessAllowance: number;
  otherAllowances: number;
  // Annual tax deductions / voluntary contributions (NPR)
  extraCitMonthly: number;
  annualLifeInsurance: number;
  annualHealthInsurance: number;
  // Current month adjustments
  unpaidLeaveDays: number;
  overtimeAmount: number;
  includeDashainAllowance: boolean;
  advanceDeduction: number;
  notes: string;
}

export interface PayrollRecord {
  id: string;
  periodMonth: string; // YYYY-MM
  employeeId: string;
  employeeCode: string;
  employeeName: string;
  designation: string;
  department: string;
  panNumber: string;
  bankName: string;
  bankAccount: string;
  grossEarnings: number;
  basicSalary: number;
  ssfEmployee: number;
  ssfEmployer: number;
  epfEmployee: number;
  epfEmployer: number;
  extraCit: number;
  leaveDeduction: number;
  monthlyTdsTax: number;
  advanceDeduction: number;
  totalDeductions: number;
  netPayable: number;
  paymentMethod: 'Bank Transfer' | 'ConnectIPS' | 'eSewa' | 'Cash';
  status: 'Pending' | 'Paid';
  paidAt: string;
  reference: string;
}

export interface NepalSalaryBreakdown {
  grossMonthly: number;
  basicAndDearness: number;
  leaveDeduction: number;
  ssfEmployeeMonthly: number;
  ssfEmployerMonthly: number;
  epfEmployeeMonthly: number;
  epfEmployerMonthly: number;
  extraCitMonthly: number;
  annualGrossIncome: number;
  annualRetirementDeduction: number;
  annualInsuranceDeduction: number;
  annualTaxableIncome: number;
  annualTaxBeforeRebate: number;
  femaleRebateAnnual: number;
  annualTaxFinal: number;
  monthlyTdsTax: number;
  slabDetails: { label: string; ratePct: number; amount: number; tax: number }[];
  totalMonthlyDeductions: number;
  netMonthlyPayable: number;
}

/**
 * Nepal Government Salary, SSF (11% Emp / 20% Empr), EPF (10% / 10%),
 * and Progressive Income Tax (IRD FY 2081/82 - 2082/83) Calculator.
 * 1% Social Security Tax on the first slab is waived when enrolled in SSF.
 */
export function calculateNepalSalary(emp: EmployeeRecord): NepalSalaryBreakdown {
  const basic = Math.max(0, Number(emp.basicSalary) || 0);
  const dearness = Math.max(0, Number(emp.dearnessAllowance) || 0);
  const allowances = Math.max(0, Number(emp.otherAllowances) || 0);
  const overtime = Math.max(0, Number(emp.overtimeAmount) || 0);
  const dashain = emp.includeDashainAllowance ? basic : 0;
  const advance = Math.max(0, Number(emp.advanceDeduction) || 0);
  const unpaidDays = Math.min(30, Math.max(0, Number(emp.unpaidLeaveDays) || 0));

  const basicAndDearness = basic + dearness;
  const leaveDeduction = Number(((basicAndDearness / 30) * unpaidDays).toFixed(2));
  const grossMonthly = Math.max(0, basic + dearness + allowances + overtime + dashain - leaveDeduction);

  // Statutory retirement deductions (on basic salary per Nepal SSF / Labor Act norms)
  const ssfEmployeeMonthly = emp.retirementScheme === 'SSF' ? Number((basic * 0.11).toFixed(2)) : 0;
  const ssfEmployerMonthly = emp.retirementScheme === 'SSF' ? Number((basic * 0.20).toFixed(2)) : 0;
  const epfEmployeeMonthly = emp.retirementScheme === 'EPF' ? Number((basic * 0.10).toFixed(2)) : 0;
  const epfEmployerMonthly = emp.retirementScheme === 'EPF' ? Number((basic * 0.10).toFixed(2)) : 0;
  const extraCitMonthly = Math.max(0, Number(emp.extraCitMonthly) || 0);

  // Annual income estimate: 12 months + 1 month Dashain festival allowance
  const annualGrossRegular = (basic + dearness + allowances) * 12 + basic;
  const annualEmployerContribution = (ssfEmployerMonthly + epfEmployerMonthly) * 12;
  const annualGrossIncome = annualGrossRegular + annualEmployerContribution;

  // Statutory annual retirement deduction cap: min(total contribution, NPR 300,000 for EPF/CIT or NPR 500,000 for SSF, 1/3rd of income)
  const annualRetirementRaw =
    (ssfEmployeeMonthly + ssfEmployerMonthly + epfEmployeeMonthly + epfEmployerMonthly + extraCitMonthly) * 12;
  const retirementCap = emp.retirementScheme === 'SSF' ? 500_000 : 300_000;
  const annualRetirementDeduction = Math.min(
    annualRetirementRaw,
    retirementCap,
    annualGrossIncome / 3
  );

  const lifeInsDed = Math.min(40_000, Math.max(0, Number(emp.annualLifeInsurance) || 0));
  const healthInsDed = Math.min(20_000, Math.max(0, Number(emp.annualHealthInsurance) || 0));
  const annualInsuranceDeduction = lifeInsDed + healthInsDed;

  const annualTaxableIncome = Math.max(
    0,
    annualGrossIncome - annualRetirementDeduction - annualInsuranceDeduction
  );

  const isMarried = emp.maritalStatus === 'Married';
  const firstSlabCap = isMarried ? 600_000 : 500_000;
  const firstSlabRate = emp.retirementScheme === 'SSF' ? 0 : 1;

  const slabs: { label: string; cap: number; ratePct: number }[] = isMarried
    ? [
        { label: `First NPR 600,000${emp.retirementScheme === 'SSF' ? ' (SSF exempt)' : ''}`, cap: firstSlabCap, ratePct: firstSlabRate },
        { label: 'Next NPR 200,000 (600k–800k)', cap: 200_000, ratePct: 10 },
        { label: 'Next NPR 300,000 (800k–1.1M)', cap: 300_000, ratePct: 20 },
        { label: 'Next NPR 900,000 (1.1M–2M)', cap: 900_000, ratePct: 30 },
        { label: 'Next NPR 3,000,000 (2M–5M)', cap: 3_000_000, ratePct: 36 },
        { label: 'Above NPR 5,000,000', cap: Number.POSITIVE_INFINITY, ratePct: 39 },
      ]
    : [
        { label: `First NPR 500,000${emp.retirementScheme === 'SSF' ? ' (SSF exempt)' : ''}`, cap: firstSlabCap, ratePct: firstSlabRate },
        { label: 'Next NPR 200,000 (500k–700k)', cap: 200_000, ratePct: 10 },
        { label: 'Next NPR 300,000 (700k–1M)', cap: 300_000, ratePct: 20 },
        { label: 'Next NPR 1,000,000 (1M–2M)', cap: 1_000_000, ratePct: 30 },
        { label: 'Next NPR 3,000,000 (2M–5M)', cap: 3_000_000, ratePct: 36 },
        { label: 'Above NPR 5,000,000', cap: Number.POSITIVE_INFINITY, ratePct: 39 },
      ];

  let remaining = annualTaxableIncome;
  let annualTaxBeforeRebate = 0;
  const slabDetails: NepalSalaryBreakdown['slabDetails'] = [];

  for (const s of slabs) {
    if (remaining <= 0) break;
    const portion = Math.min(remaining, s.cap);
    const tax = Number(((portion * s.ratePct) / 100).toFixed(2));
    annualTaxBeforeRebate += tax;
    slabDetails.push({
      label: s.label,
      ratePct: s.ratePct,
      amount: Number(portion.toFixed(2)),
      tax,
    });
    remaining -= portion;
  }

  const femaleRebateAnnual = emp.isFemaleTaxRebate
    ? Number((annualTaxBeforeRebate * 0.1).toFixed(2))
    : 0;
  const annualTaxFinal = Math.max(0, Number((annualTaxBeforeRebate - femaleRebateAnnual).toFixed(2)));
  const monthlyTdsTax = Number((annualTaxFinal / 12).toFixed(2));

  const totalMonthlyDeductions = Number(
    (ssfEmployeeMonthly + epfEmployeeMonthly + extraCitMonthly + monthlyTdsTax + advance).toFixed(2)
  );
  const netMonthlyPayable = Math.max(0, Number((grossMonthly - totalMonthlyDeductions).toFixed(2)));

  return {
    grossMonthly: Number(grossMonthly.toFixed(2)),
    basicAndDearness,
    leaveDeduction,
    ssfEmployeeMonthly,
    ssfEmployerMonthly,
    epfEmployeeMonthly,
    epfEmployerMonthly,
    extraCitMonthly,
    annualGrossIncome: Number(annualGrossIncome.toFixed(2)),
    annualRetirementDeduction: Number(annualRetirementDeduction.toFixed(2)),
    annualInsuranceDeduction: Number(annualInsuranceDeduction.toFixed(2)),
    annualTaxableIncome: Number(annualTaxableIncome.toFixed(2)),
    annualTaxBeforeRebate: Number(annualTaxBeforeRebate.toFixed(2)),
    femaleRebateAnnual,
    annualTaxFinal,
    monthlyTdsTax,
    slabDetails,
    totalMonthlyDeductions,
    netMonthlyPayable,
  };
}
