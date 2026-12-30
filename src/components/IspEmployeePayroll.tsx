import { useEffect, useMemo, useState } from 'react';
import {
  Calculator,
  CheckCircle2,
  Download,
  Edit3,
  FileText,
  Plus,
  Printer,
  Trash2,
  UserCheck,
  X,
} from 'lucide-react';
import { formatMoney, IspBillingSettings } from '../types/isp';
import { ResellerBranchRecord } from '../types/ispHub';
import {
  calculateNepalSalary,
  EmployeeRecord,
  EmployeeStatus,
  EmploymentType,
  MaritalStatus,
  PayrollRecord,
  RetirementScheme,
} from '../types/ispOps';
import {
  downloadTextFile,
  escapeCsvCell,
  nowTimestampString,
} from '../data/initialIspData';
import {
  getNepalFiscalYearFromBs,
  toBsDate,
  toBsMonthLabel,
} from '../utils/nepaliDate';

const EMP_STORAGE_KEY = 'optiroute_isp_employees_v1';
const PAYROLL_STORAGE_KEY = 'optiroute_isp_payroll_v1';

interface IspEmployeePayrollProps {
  settings: IspBillingSettings;
  branches: ResellerBranchRecord[];
}

const INITIAL_EMPLOYEES: EmployeeRecord[] = [
  {
    id: 'emp-1',
    employeeCode: 'EMP-001',
    fullName: 'Sujan Adhikari',
    designation: 'Senior NOC Engineer',
    department: 'NOC',
    branchName: 'HQ Kathmandu',
    phone: '9841002211',
    email: 'sujan@optiroute.com.np',
    panNumber: '123456789',
    bankName: 'Nabil Bank',
    bankAccount: '00100175001234',
    joinDate: '2024-03-15',
    employmentType: 'Permanent',
    maritalStatus: 'Married',
    isFemaleTaxRebate: false,
    retirementScheme: 'SSF',
    status: 'Active',
    basicSalary: 55000,
    dearnessAllowance: 5000,
    otherAllowances: 15000,
    extraCitMonthly: 0,
    annualLifeInsurance: 25000,
    annualHealthInsurance: 15000,
    unpaidLeaveDays: 0,
    overtimeAmount: 0,
    includeDashainAllowance: false,
    advanceDeduction: 0,
    notes: 'Core OLT & BGP operations lead',
  },
  {
    id: 'emp-2',
    employeeCode: 'EMP-002',
    fullName: 'Ramesh Tamang',
    designation: 'FTTH Field Technician',
    department: 'Field Tech',
    branchName: 'HQ Kathmandu',
    phone: '9851123456',
    email: 'ramesh@optiroute.com.np',
    panNumber: '223456780',
    bankName: 'NIC Asia Bank',
    bankAccount: '09457500991122',
    joinDate: '2025-01-10',
    employmentType: 'Permanent',
    maritalStatus: 'Single',
    isFemaleTaxRebate: false,
    retirementScheme: 'SSF',
    status: 'Active',
    basicSalary: 26000,
    dearnessAllowance: 3000,
    otherAllowances: 7000,
    extraCitMonthly: 0,
    annualLifeInsurance: 0,
    annualHealthInsurance: 0,
    unpaidLeaveDays: 0,
    overtimeAmount: 1800,
    includeDashainAllowance: false,
    advanceDeduction: 0,
    notes: 'Fusion splicing & client drop team',
  },
  {
    id: 'emp-3',
    employeeCode: 'EMP-003',
    fullName: 'Prativa Gurung',
    designation: 'Billing & Accounts Officer',
    department: 'Billing',
    branchName: 'Pokhara Branch',
    phone: '9801199887',
    email: 'prativa@optiroute.com.np',
    panNumber: '323456781',
    bankName: 'Global IME Bank',
    bankAccount: '02107010044556',
    joinDate: '2024-09-01',
    employmentType: 'Permanent',
    maritalStatus: 'Single',
    isFemaleTaxRebate: true,
    retirementScheme: 'EPF',
    status: 'Active',
    basicSalary: 40000,
    dearnessAllowance: 4000,
    otherAllowances: 10000,
    extraCitMonthly: 2000,
    annualLifeInsurance: 30000,
    annualHealthInsurance: 10000,
    unpaidLeaveDays: 0,
    overtimeAmount: 0,
    includeDashainAllowance: false,
    advanceDeduction: 0,
    notes: 'eSewa/Khalti reconciliation & IRD VAT filing',
  },
];

function loadJson<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) return fallback;
    const parsed = JSON.parse(raw);
    return parsed as T;
  } catch {
    return fallback;
  }
}

function createEmptyEmployee(defaultBranch: string): EmployeeRecord {
  return {
    id: '',
    employeeCode: '',
    fullName: '',
    designation: '',
    department: 'NOC',
    branchName: defaultBranch,
    phone: '',
    email: '',
    panNumber: '',
    bankName: '',
    bankAccount: '',
    joinDate: new Date().toISOString().slice(0, 10),
    employmentType: 'Permanent',
    maritalStatus: 'Single',
    isFemaleTaxRebate: false,
    retirementScheme: 'SSF',
    status: 'Active',
    basicSalary: 30000,
    dearnessAllowance: 3000,
    otherAllowances: 5000,
    extraCitMonthly: 0,
    annualLifeInsurance: 0,
    annualHealthInsurance: 0,
    unpaidLeaveDays: 0,
    overtimeAmount: 0,
    includeDashainAllowance: false,
    advanceDeduction: 0,
    notes: '',
  };
}

export function IspEmployeePayroll({ settings, branches }: IspEmployeePayrollProps) {
  const [subTab, setSubTab] = useState<'roster' | 'payroll' | 'rules'>('roster');
  const [employees, setEmployees] = useState<EmployeeRecord[]>(() =>
    loadJson<EmployeeRecord[]>(EMP_STORAGE_KEY, INITIAL_EMPLOYEES)
  );
  const [payrollRuns, setPayrollRuns] = useState<PayrollRecord[]>(() =>
    loadJson<PayrollRecord[]>(PAYROLL_STORAGE_KEY, [])
  );
  const [periodMonth, setPeriodMonth] = useState(() => new Date().toISOString().slice(0, 7));

  const [editingEmp, setEditingEmp] = useState<EmployeeRecord | null>(null);
  const [payslipEmp, setPayslipEmp] = useState<EmployeeRecord | null>(null);
  const [payslipPeriod, setPayslipPeriod] = useState<string>(new Date().toISOString().slice(0, 7));
  const [toast, setToast] = useState<string | null>(null);

  // Quick interactive tax calculator state
  const [calcSample, setCalcSample] = useState<EmployeeRecord>({
    ...createEmptyEmployee('HQ'),
    id: 'calc',
    fullName: 'Calculator Preview',
    basicSalary: 50000,
    dearnessAllowance: 5000,
    otherAllowances: 15000,
    maritalStatus: 'Single',
    retirementScheme: 'SSF',
    isFemaleTaxRebate: false,
  });

  const defaultBranch = branches[0]?.name ?? 'HQ Kathmandu';

  useEffect(() => {
    try {
      localStorage.setItem(EMP_STORAGE_KEY, JSON.stringify(employees));
    } catch {
      // Ignore quota errors
    }
  }, [employees]);

  useEffect(() => {
    try {
      localStorage.setItem(PAYROLL_STORAGE_KEY, JSON.stringify(payrollRuns));
    } catch {
      // Ignore quota errors
    }
  }, [payrollRuns]);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 3000);
  }

  const activeEmployees = useMemo(
    () => employees.filter((e) => e.status !== 'Resigned'),
    [employees]
  );

  const monthlyTotals = useMemo(() => {
    return activeEmployees.reduce(
      (acc, emp) => {
        const b = calculateNepalSalary(emp);
        acc.gross += b.grossMonthly;
        acc.ssfEmp += b.ssfEmployeeMonthly;
        acc.ssfEmpr += b.ssfEmployerMonthly;
        acc.tds += b.monthlyTdsTax;
        acc.net += b.netMonthlyPayable;
        return acc;
      },
      { gross: 0, ssfEmp: 0, ssfEmpr: 0, tds: 0, net: 0 }
    );
  }, [activeEmployees]);

  const currentPeriodRecords = useMemo(
    () => payrollRuns.filter((r) => r.periodMonth === periodMonth),
    [payrollRuns, periodMonth]
  );

  const calcBreakdown = useMemo(() => calculateNepalSalary(calcSample), [calcSample]);

  function handleSaveEmployee() {
    if (!editingEmp) return;
    if (!editingEmp.fullName.trim()) {
      notify('Employee full name is required.');
      return;
    }
    const code =
      editingEmp.employeeCode.trim() ||
      `EMP-${String(employees.length + 1).padStart(3, '0')}`;
    const record: EmployeeRecord = {
      ...editingEmp,
      id: editingEmp.id || `emp-${Date.now()}`,
      employeeCode: code.toUpperCase(),
      fullName: editingEmp.fullName.trim(),
    };
    setEmployees((prev) => {
      const exists = prev.some((e) => e.id === record.id);
      return exists ? prev.map((e) => (e.id === record.id ? record : e)) : [record, ...prev];
    });
    setEditingEmp(null);
    notify(`Saved employee "${record.fullName}".`);
  }

  function handleDeleteEmployee(id: string, name: string) {
    setEmployees((prev) => prev.filter((e) => e.id !== id));
    notify(`Removed "${name}" from staff roster.`);
  }

  function handleGeneratePayroll() {
    if (activeEmployees.length === 0) {
      notify('No active employees to generate payroll.');
      return;
    }
    const existingByEmp = new Map(
      payrollRuns
        .filter((r) => r.periodMonth === periodMonth)
        .map((r) => [r.employeeId, r])
    );

    const generated: PayrollRecord[] = activeEmployees.map((emp) => {
      const b = calculateNepalSalary(emp);
      const prev = existingByEmp.get(emp.id);
      return {
        id: prev?.id ?? `pay-${periodMonth}-${emp.id}`,
        periodMonth,
        employeeId: emp.id,
        employeeCode: emp.employeeCode,
        employeeName: emp.fullName,
        designation: emp.designation,
        department: emp.department,
        panNumber: emp.panNumber,
        bankName: emp.bankName,
        bankAccount: emp.bankAccount,
        grossEarnings: b.grossMonthly,
        basicSalary: emp.basicSalary,
        ssfEmployee: b.ssfEmployeeMonthly,
        ssfEmployer: b.ssfEmployerMonthly,
        epfEmployee: b.epfEmployeeMonthly,
        epfEmployer: b.epfEmployerMonthly,
        extraCit: b.extraCitMonthly,
        leaveDeduction: b.leaveDeduction,
        monthlyTdsTax: b.monthlyTdsTax,
        advanceDeduction: emp.advanceDeduction,
        totalDeductions: b.totalMonthlyDeductions,
        netPayable: b.netMonthlyPayable,
        paymentMethod: prev?.paymentMethod ?? 'Bank Transfer',
        status: prev?.status ?? 'Pending',
        paidAt: prev?.paidAt ?? '',
        reference: prev?.reference ?? '',
      };
    });

    setPayrollRuns((prev) => [
      ...generated,
      ...prev.filter((r) => r.periodMonth !== periodMonth),
    ]);
    notify(`Generated payroll for ${generated.length} employees (${periodMonth}).`);
  }

  function handleMarkPaid(id: string, method: PayrollRecord['paymentMethod']) {
    setPayrollRuns((prev) =>
      prev.map((r) =>
        r.id === id
          ? {
              ...r,
              status: 'Paid',
              paymentMethod: method,
              paidAt: nowTimestampString(),
              reference: r.reference || `${method.slice(0, 3).toUpperCase()}-${Date.now().toString().slice(-6)}`,
            }
          : r
      )
    );
    notify(`Marked payroll entry paid via ${method}.`);
  }

  function handleExportBankCsv() {
    if (currentPeriodRecords.length === 0) {
      notify('Generate a payroll run first before exporting.');
      return;
    }
    const headers = [
      'Period',
      'Employee Code',
      'Employee Name',
      'PAN',
      'Bank Name',
      'Bank Account',
      'Gross (NPR)',
      'SSF Emp 11%',
      'SSF Empr 20%',
      'EPF Emp 10%',
      'CIT',
      'IRD TDS Tax',
      'Leave Ded',
      'Advance Ded',
      'Net Payable (NPR)',
      'Status',
      'Payment Method',
    ];
    const rows = currentPeriodRecords.map((r) =>
      [
        r.periodMonth,
        r.employeeCode,
        r.employeeName,
        r.panNumber,
        r.bankName,
        r.bankAccount,
        r.grossEarnings,
        r.ssfEmployee,
        r.ssfEmployer,
        r.epfEmployee,
        r.extraCit,
        r.monthlyTdsTax,
        r.leaveDeduction,
        r.advanceDeduction,
        r.netPayable,
        r.status,
        r.paymentMethod,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadTextFile(
      `nepal-payroll-bank-${periodMonth}.csv`,
      [headers.map(escapeCsvCell).join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
    notify(`Exported ${currentPeriodRecords.length} payroll rows for ${periodMonth}.`);
  }

  const payslipBreakdown = payslipEmp ? calculateNepalSalary(payslipEmp) : null;

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <UserCheck className="w-5 h-5 text-indigo-600" />
            Employees &amp; Nepal Government Payroll
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Staff roster, SSF (11% / 20%), EPF (10% / 10%), CIT, Single/Married IRD progressive TDS slabs, Dashain allowance, and printable payslips.
          </p>
        </div>
        <button
          type="button"
          onClick={() => setEditingEmp(createEmptyEmployee(defaultBranch))}
          className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer self-start sm:self-auto"
        >
          <Plus className="w-3.5 h-3.5" />
          Add Employee
        </button>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Active Staff</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{activeEmployees.length}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Monthly Gross</p>
          <p className="mt-1 text-lg font-semibold text-slate-900">{formatMoney(monthlyTotals.gross, 'NPR')}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">SSF (Emp 11% + Empr 20%)</p>
          <p className="mt-1 text-lg font-semibold text-indigo-700">
            {formatMoney(monthlyTotals.ssfEmp + monthlyTotals.ssfEmpr, 'NPR')}
          </p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Est. IRD Monthly TDS</p>
          <p className="mt-1 text-lg font-semibold text-amber-700">{formatMoney(monthlyTotals.tds, 'NPR')}</p>
        </div>
        <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3.5 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-emerald-700">Total Net Payable</p>
          <p className="mt-1 text-lg font-semibold text-emerald-900">{formatMoney(monthlyTotals.net, 'NPR')}</p>
        </div>
      </div>

      {/* Sub-tabs */}
      <div className="flex flex-wrap gap-2 border-b border-slate-200 pb-2">
        {[
          { id: 'roster', label: 'Employees Roster' },
          { id: 'payroll', label: 'Monthly Payroll Run' },
          { id: 'rules', label: 'Nepal Gov. Tax & SSF Rules' },
        ].map((t) => (
          <button
            key={t.id}
            type="button"
            onClick={() => setSubTab(t.id as typeof subTab)}
            className={`px-3.5 py-2 rounded-lg text-xs font-medium cursor-pointer transition-colors ${
              subTab === t.id
                ? 'bg-indigo-600 text-white'
                : 'bg-white border border-slate-200 text-slate-600 hover:bg-slate-50'
            }`}
          >
            {t.label}
          </button>
        ))}
      </div>

      {/* Sub-tab 1: Roster */}
      {subTab === 'roster' && (
        <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
          <div className="overflow-x-auto">
            <table className="w-full text-left text-xs">
              <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
                <tr>
                  <th className="py-3 px-4 font-medium">Employee</th>
                  <th className="py-3 px-3 font-medium">Dept / Branch</th>
                  <th className="py-3 px-3 font-medium">PAN / Scheme</th>
                  <th className="py-3 px-3 font-medium">Basic + Allow</th>
                  <th className="py-3 px-3 font-medium">SSF / EPF (Emp)</th>
                  <th className="py-3 px-3 font-medium">Monthly TDS</th>
                  <th className="py-3 px-3 font-medium">Net Pay</th>
                  <th className="py-3 px-4 font-medium text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {employees.map((emp) => {
                  const b = calculateNepalSalary(emp);
                  return (
                    <tr key={emp.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">
                          {emp.fullName}{' '}
                          <span className="text-[10px] font-mono text-slate-400">({emp.employeeCode})</span>
                        </div>
                        <div className="text-[11px] text-slate-500">
                          {emp.designation} · {emp.maritalStatus}
                          {emp.isFemaleTaxRebate ? ' · 10% Female Rebate' : ''}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">
                        <div>{emp.department}</div>
                        <div className="text-[11px] text-slate-400">{emp.branchName}</div>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-mono text-[11px] text-slate-700">{emp.panNumber || 'No PAN'}</div>
                        <div className="text-[11px] text-indigo-700 font-medium">{emp.retirementScheme}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-800">
                        <div>{formatMoney(b.grossMonthly, 'NPR')}</div>
                        <div className="text-[10px] text-slate-400">Basic {formatMoney(emp.basicSalary, 'NPR')}</div>
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-slate-700">
                        {emp.retirementScheme === 'SSF'
                          ? `${formatMoney(b.ssfEmployeeMonthly, 'NPR')} (11%)`
                          : emp.retirementScheme === 'EPF'
                          ? `${formatMoney(b.epfEmployeeMonthly, 'NPR')} (10%)`
                          : 'Rs. 0'}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-amber-700 font-medium">
                        {formatMoney(b.monthlyTdsTax, 'NPR')}
                      </td>
                      <td className="py-3 px-3 whitespace-nowrap text-emerald-700 font-semibold">
                        {formatMoney(b.netMonthlyPayable, 'NPR')}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => {
                              setPayslipEmp(emp);
                              setPayslipPeriod(periodMonth);
                            }}
                            className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-white px-2 py-1 text-[11px] font-medium text-slate-700 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                          >
                            <FileText className="w-3 h-3" />
                            Payslip
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingEmp({ ...emp })}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title="Edit employee"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteEmployee(emp.id, emp.fullName)}
                            className="p-1.5 rounded-md border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete employee"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}

      {/* Sub-tab 2: Monthly Payroll Run */}
      {subTab === 'payroll' && (
        <div className="space-y-4">
          <div className="rounded-xl border border-slate-200 bg-white p-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-3">
              <label className="text-xs font-medium text-slate-600 flex flex-wrap items-center gap-2">
                Payroll Month
                <input
                  type="month"
                  value={periodMonth}
                  onChange={(e) => setPeriodMonth(e.target.value)}
                  className="rounded-lg border border-slate-200 px-3 py-1.5 text-sm text-slate-900"
                />
                {toBsMonthLabel(periodMonth) && (
                  <span className="rounded-md bg-indigo-50 border border-indigo-200 px-2 py-1 text-[11px] font-mono text-indigo-700">
                    {toBsMonthLabel(periodMonth)} BS · FY {getNepalFiscalYearFromBs(toBsDate(`${periodMonth}-15`))}
                  </span>
                )}
              </label>
              <button
                type="button"
                onClick={handleGeneratePayroll}
                className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                <CheckCircle2 className="w-3.5 h-3.5" />
                Generate Payroll Run
              </button>
            </div>
            <button
              type="button"
              onClick={handleExportBankCsv}
              className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer self-start sm:self-auto"
            >
              <Download className="w-3.5 h-3.5" />
              Export Bank CSV
            </button>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left text-xs">
                <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
                  <tr>
                    <th className="py-3 px-4 font-medium">Employee</th>
                    <th className="py-3 px-3 font-medium">Bank Account</th>
                    <th className="py-3 px-3 font-medium">Gross</th>
                    <th className="py-3 px-3 font-medium">SSF / EPF / CIT</th>
                    <th className="py-3 px-3 font-medium">IRD TDS</th>
                    <th className="py-3 px-3 font-medium">Net Payable</th>
                    <th className="py-3 px-3 font-medium">Status</th>
                    <th className="py-3 px-4 font-medium text-right">Disburse / Print</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {currentPeriodRecords.length === 0 ? (
                    <tr>
                      <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                        No payroll generated for {periodMonth}. Click &ldquo;Generate Payroll Run&rdquo; above.
                      </td>
                    </tr>
                  ) : (
                    currentPeriodRecords.map((r) => {
                      const empRef = employees.find((e) => e.id === r.employeeId);
                      return (
                        <tr key={r.id} className="hover:bg-slate-50/70">
                          <td className="py-3 px-4">
                            <div className="font-semibold text-slate-900">{r.employeeName}</div>
                            <div className="text-[11px] text-slate-500">{r.designation} · PAN {r.panNumber || '—'}</div>
                          </td>
                          <td className="py-3 px-3 font-mono text-[11px] text-slate-700">
                            <div>{r.bankName || '—'}</div>
                            <div className="text-slate-400">{r.bankAccount || '—'}</div>
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap">{formatMoney(r.grossEarnings, 'NPR')}</td>
                          <td className="py-3 px-3 whitespace-nowrap text-slate-600">
                            {formatMoney(r.ssfEmployee + r.epfEmployee + r.extraCit, 'NPR')}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap text-amber-700">
                            {formatMoney(r.monthlyTdsTax, 'NPR')}
                          </td>
                          <td className="py-3 px-3 whitespace-nowrap font-semibold text-emerald-700">
                            {formatMoney(r.netPayable, 'NPR')}
                          </td>
                          <td className="py-3 px-3">
                            <span
                              className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                                r.status === 'Paid'
                                  ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                                  : 'bg-amber-50 text-amber-700 border border-amber-200'
                              }`}
                            >
                              {r.status}
                            </span>
                            {r.paidAt && <div className="text-[10px] text-slate-400 mt-0.5">{r.paymentMethod}</div>}
                          </td>
                          <td className="py-3 px-4 text-right whitespace-nowrap">
                            <div className="inline-flex items-center gap-1.5">
                              {r.status !== 'Paid' && (
                                <select
                                  defaultValue=""
                                  onChange={(e) => {
                                    if (!e.target.value) return;
                                    handleMarkPaid(r.id, e.target.value as PayrollRecord['paymentMethod']);
                                  }}
                                  className="rounded border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-medium text-emerald-800 cursor-pointer"
                                >
                                  <option value="">Mark Paid…</option>
                                  <option value="Bank Transfer">Bank Transfer</option>
                                  <option value="ConnectIPS">ConnectIPS</option>
                                  <option value="eSewa">eSewa</option>
                                  <option value="Cash">Cash</option>
                                </select>
                              )}
                              {empRef && (
                                <button
                                  type="button"
                                  onClick={() => {
                                    setPayslipEmp(empRef);
                                    setPayslipPeriod(r.periodMonth);
                                  }}
                                  className="p-1.5 rounded border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                                  title="View Printable Payslip"
                                >
                                  <Printer className="w-3.5 h-3.5" />
                                </button>
                              )}
                            </div>
                          </td>
                        </tr>
                      );
                    })
                  )}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      )}

      {/* Sub-tab 3: Nepal Gov Tax & SSF Rules + Quick Calculator */}
      {subTab === 'rules' && (
        <div className="grid grid-cols-1 lg:grid-cols-2 gap-4">
          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <div>
              <h3 className="text-sm font-semibold text-slate-900">Nepal IRD Income Tax Slabs (FY 2081/82 – 2082/83)</h3>
              <p className="text-xs text-slate-500 mt-0.5">
                Verify rates annually against the latest Nepal Finance Act before filing statutory returns.
              </p>
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold text-slate-900">Single Individual</p>
                <div className="flex justify-between"><span>First 500,000</span><span className="font-mono">1% (0% SSF)</span></div>
                <div className="flex justify-between"><span>Next 200,000</span><span className="font-mono">10%</span></div>
                <div className="flex justify-between"><span>Next 300,000</span><span className="font-mono">20%</span></div>
                <div className="flex justify-between"><span>Next 1,000,000</span><span className="font-mono">30%</span></div>
                <div className="flex justify-between"><span>Next 3,000,000</span><span className="font-mono">36%</span></div>
                <div className="flex justify-between"><span>Above 5,000,000</span><span className="font-mono">39%</span></div>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                <p className="font-semibold text-slate-900">Married Couple</p>
                <div className="flex justify-between"><span>First 600,000</span><span className="font-mono">1% (0% SSF)</span></div>
                <div className="flex justify-between"><span>Next 200,000</span><span className="font-mono">10%</span></div>
                <div className="flex justify-between"><span>Next 300,000</span><span className="font-mono">20%</span></div>
                <div className="flex justify-between"><span>Next 900,000</span><span className="font-mono">30%</span></div>
                <div className="flex justify-between"><span>Next 3,000,000</span><span className="font-mono">36%</span></div>
                <div className="flex justify-between"><span>Above 5,000,000</span><span className="font-mono">39%</span></div>
              </div>
            </div>
            <ul className="text-xs text-slate-600 space-y-1.5 list-disc pl-4">
              <li><strong>SSF Contribution:</strong> 11% employee + 20% employer on basic salary (1% SST exempt on first slab).</li>
              <li><strong>EPF Contribution:</strong> 10% employee + 10% employer on basic salary.</li>
              <li><strong>Retirement Deduction Cap:</strong> Lower of 1/3rd gross annual income or NPR 500,000 (SSF) / NPR 300,000 (EPF/CIT).</li>
              <li><strong>Insurance Relief:</strong> Life insurance up to NPR 40,000/yr + Health insurance up to NPR 20,000/yr.</li>
              <li><strong>Female Tax Rebate:</strong> 10% rebate on annual income tax for eligible salaried female employees.</li>
            </ul>
          </div>

          <div className="rounded-xl border border-slate-200 bg-white p-5 space-y-4">
            <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
              <Calculator className="w-4 h-4 text-indigo-600" />
              Interactive Nepal Salary Calculator
            </h3>
            <div className="grid grid-cols-2 gap-3 text-xs">
              <label className="space-y-1">
                <span className="text-slate-600">Basic Salary (NPR)</span>
                <input
                  type="number"
                  value={calcSample.basicSalary}
                  onChange={(e) => setCalcSample({ ...calcSample, basicSalary: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600">Dearness Allow (NPR)</span>
                <input
                  type="number"
                  value={calcSample.dearnessAllowance}
                  onChange={(e) => setCalcSample({ ...calcSample, dearnessAllowance: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600">Other Allowances (NPR)</span>
                <input
                  type="number"
                  value={calcSample.otherAllowances}
                  onChange={(e) => setCalcSample({ ...calcSample, otherAllowances: Number(e.target.value) })}
                  className="w-full rounded-lg border border-slate-200 px-2.5 py-1.5 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-slate-600">Marital Status</span>
                <select
                  value={calcSample.maritalStatus}
                  onChange={(e) => setCalcSample({ ...calcSample, maritalStatus: e.target.value as MaritalStatus })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                >
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-slate-600">Scheme</span>
                <select
                  value={calcSample.retirementScheme}
                  onChange={(e) => setCalcSample({ ...calcSample, retirementScheme: e.target.value as RetirementScheme })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-1.5 text-sm"
                >
                  <option value="SSF">SSF (11% / 20%)</option>
                  <option value="EPF">EPF (10% / 10%)</option>
                  <option value="None">None</option>
                </select>
              </label>
              <label className="flex items-end pb-1.5 gap-2 cursor-pointer">
                <input
                  type="checkbox"
                  checked={calcSample.isFemaleTaxRebate}
                  onChange={(e) => setCalcSample({ ...calcSample, isFemaleTaxRebate: e.target.checked })}
                  className="rounded border-slate-300 text-indigo-600"
                />
                <span className="text-slate-700">10% Female Rebate</span>
              </label>
            </div>
            <div className="rounded-lg bg-slate-50 border border-slate-200 p-3.5 text-xs space-y-1.5">
              <div className="flex justify-between"><span>Monthly Gross</span><span className="font-semibold">{formatMoney(calcBreakdown.grossMonthly, 'NPR')}</span></div>
              <div className="flex justify-between"><span>SSF/EPF (Employee)</span><span>{formatMoney(calcBreakdown.ssfEmployeeMonthly + calcBreakdown.epfEmployeeMonthly, 'NPR')}</span></div>
              <div className="flex justify-between"><span>Annual Taxable Income</span><span>{formatMoney(calcBreakdown.annualTaxableIncome, 'NPR')}</span></div>
              <div className="flex justify-between"><span>Monthly IRD TDS Tax</span><span className="text-amber-700 font-semibold">{formatMoney(calcBreakdown.monthlyTdsTax, 'NPR')}</span></div>
              <div className="flex justify-between pt-2 border-t border-slate-200 text-sm">
                <span className="font-semibold text-slate-900">Net Take-Home / Month</span>
                <span className="font-bold text-emerald-700">{formatMoney(calcBreakdown.netMonthlyPayable, 'NPR')}</span>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Add / Edit Employee Modal */}
      {editingEmp && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-3xl rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingEmp.id ? 'Edit Employee' : 'Add New Employee'}
              </h3>
              <button type="button" onClick={() => setEditingEmp(null)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Employee Code</span>
                <input type="text" value={editingEmp.employeeCode} onChange={(e) => setEditingEmp({ ...editingEmp, employeeCode: e.target.value })} placeholder="EMP-004" className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="font-medium text-slate-600">Full Name *</span>
                <input type="text" value={editingEmp.fullName} onChange={(e) => setEditingEmp({ ...editingEmp, fullName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Designation</span>
                <input type="text" value={editingEmp.designation} onChange={(e) => setEditingEmp({ ...editingEmp, designation: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Department</span>
                <select value={editingEmp.department} onChange={(e) => setEditingEmp({ ...editingEmp, department: e.target.value as EmployeeRecord['department'] })} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm">
                  {(['NOC', 'Field Tech', 'Billing', 'Admin', 'Sales', 'Support'] as const).map((d) => (
                    <option key={d} value={d}>{d}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Branch</span>
                <input type="text" value={editingEmp.branchName} onChange={(e) => setEditingEmp({ ...editingEmp, branchName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">PAN Number</span>
                <input type="text" value={editingEmp.panNumber} onChange={(e) => setEditingEmp({ ...editingEmp, panNumber: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Bank Name</span>
                <input type="text" value={editingEmp.bankName} onChange={(e) => setEditingEmp({ ...editingEmp, bankName: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Bank Account</span>
                <input type="text" value={editingEmp.bankAccount} onChange={(e) => setEditingEmp({ ...editingEmp, bankAccount: e.target.value })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm font-mono" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Marital Status</span>
                <select value={editingEmp.maritalStatus} onChange={(e) => setEditingEmp({ ...editingEmp, maritalStatus: e.target.value as MaritalStatus })} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm">
                  <option value="Single">Single</option>
                  <option value="Married">Married</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Retirement Scheme</span>
                <select value={editingEmp.retirementScheme} onChange={(e) => setEditingEmp({ ...editingEmp, retirementScheme: e.target.value as RetirementScheme })} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm">
                  <option value="SSF">SSF (11% / 20%)</option>
                  <option value="EPF">EPF (10% / 10%)</option>
                  <option value="None">None</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Status</span>
                <select value={editingEmp.status} onChange={(e) => setEditingEmp({ ...editingEmp, status: e.target.value as EmployeeStatus })} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm">
                  <option value="Active">Active</option>
                  <option value="On Leave">On Leave</option>
                  <option value="Resigned">Resigned</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Basic Salary (NPR)</span>
                <input type="number" min={0} value={editingEmp.basicSalary} onChange={(e) => setEditingEmp({ ...editingEmp, basicSalary: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Dearness Allowance</span>
                <input type="number" min={0} value={editingEmp.dearnessAllowance} onChange={(e) => setEditingEmp({ ...editingEmp, dearnessAllowance: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Other Allowances</span>
                <input type="number" min={0} value={editingEmp.otherAllowances} onChange={(e) => setEditingEmp({ ...editingEmp, otherAllowances: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Extra CIT / Month</span>
                <input type="number" min={0} value={editingEmp.extraCitMonthly} onChange={(e) => setEditingEmp({ ...editingEmp, extraCitMonthly: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Annual Life Ins. (max 40k)</span>
                <input type="number" min={0} value={editingEmp.annualLifeInsurance} onChange={(e) => setEditingEmp({ ...editingEmp, annualLifeInsurance: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Annual Health Ins. (max 20k)</span>
                <input type="number" min={0} value={editingEmp.annualHealthInsurance} onChange={(e) => setEditingEmp({ ...editingEmp, annualHealthInsurance: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Unpaid Leave Days</span>
                <input type="number" min={0} max={30} value={editingEmp.unpaidLeaveDays} onChange={(e) => setEditingEmp({ ...editingEmp, unpaidLeaveDays: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Overtime (NPR)</span>
                <input type="number" min={0} value={editingEmp.overtimeAmount} onChange={(e) => setEditingEmp({ ...editingEmp, overtimeAmount: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Advance Deduction</span>
                <input type="number" min={0} value={editingEmp.advanceDeduction} onChange={(e) => setEditingEmp({ ...editingEmp, advanceDeduction: Number(e.target.value) })} className="w-full rounded-lg border border-slate-200 px-2.5 py-2 text-sm" />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-600">Employment Type</span>
                <select value={editingEmp.employmentType} onChange={(e) => setEditingEmp({ ...editingEmp, employmentType: e.target.value as EmploymentType })} className="w-full rounded-lg border border-slate-200 bg-white px-2.5 py-2 text-sm">
                  <option value="Permanent">Permanent</option>
                  <option value="Contract">Contract</option>
                  <option value="Probation">Probation</option>
                </select>
              </label>
              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input type="checkbox" checked={editingEmp.isFemaleTaxRebate} onChange={(e) => setEditingEmp({ ...editingEmp, isFemaleTaxRebate: e.target.checked })} className="rounded border-slate-300 text-indigo-600" />
                <span className="font-medium text-slate-700">10% Female Tax Rebate</span>
              </label>
              <label className="flex items-center gap-2 pt-5 cursor-pointer">
                <input type="checkbox" checked={editingEmp.includeDashainAllowance} onChange={(e) => setEditingEmp({ ...editingEmp, includeDashainAllowance: e.target.checked })} className="rounded border-slate-300 text-indigo-600" />
                <span className="font-medium text-slate-700">Include Dashain Bonus (1 mo)</span>
              </label>
            </div>
            <div className="flex items-center justify-between border-t border-slate-200 px-5 py-3.5 bg-slate-50">
              <div className="text-xs text-slate-600">
                Est. Net Monthly:{' '}
                <strong className="text-emerald-700">
                  {formatMoney(calculateNepalSalary(editingEmp).netMonthlyPayable, 'NPR')}
                </strong>
              </div>
              <div className="flex gap-2">
                <button type="button" onClick={() => setEditingEmp(null)} className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer">
                  Cancel
                </button>
                <button type="button" onClick={handleSaveEmployee} className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer">
                  Save Employee
                </button>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Printable Official Payslip Modal */}
      {payslipEmp && payslipBreakdown && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-3.5 print:hidden">
              <h3 className="text-sm font-semibold text-slate-900">Employee Payslip — {payslipPeriod}</h3>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={() => window.print()}
                  className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3 py-1.5 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
                >
                  <Printer className="w-3.5 h-3.5" />
                  Print Payslip
                </button>
                <button type="button" onClick={() => setPayslipEmp(null)} className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer">
                  <X className="w-4 h-4" />
                </button>
              </div>
            </div>
            <div className="p-6 overflow-y-auto space-y-4 text-xs text-slate-800">
              <div className="flex justify-between border-b border-slate-200 pb-3">
                <div>
                  <h4 className="text-lg font-bold text-slate-900">{settings.ispName}</h4>
                  <p className="text-slate-500">{settings.address}</p>
                  <p className="text-slate-500">PAN/VAT: {settings.panVatNumber || 'N/A'}</p>
                </div>
                <div className="text-right">
                  <p className="font-semibold text-indigo-700 uppercase tracking-wide">Salary Slip</p>
                  <p className="font-mono mt-0.5">{payslipPeriod}</p>
                  {toBsMonthLabel(payslipPeriod) && (
                    <p className="text-[11px] font-mono text-indigo-700">
                      {toBsMonthLabel(payslipPeriod)} BS · FY {getNepalFiscalYearFromBs(toBsDate(`${payslipPeriod}-15`))}
                    </p>
                  )}
                </div>
              </div>
              <div className="grid grid-cols-2 gap-2 bg-slate-50 rounded-lg p-3 border border-slate-200">
                <div><strong>Name:</strong> {payslipEmp.fullName} ({payslipEmp.employeeCode})</div>
                <div><strong>PAN:</strong> {payslipEmp.panNumber || '—'}</div>
                <div><strong>Designation:</strong> {payslipEmp.designation}</div>
                <div><strong>Scheme:</strong> {payslipEmp.retirementScheme} ({payslipEmp.maritalStatus})</div>
                <div><strong>Bank:</strong> {payslipEmp.bankName || '—'}</div>
                <div><strong>Account:</strong> {payslipEmp.bankAccount || '—'}</div>
              </div>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                  <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">Earnings</p>
                  <div className="flex justify-between"><span>Basic Salary</span><span>{formatMoney(payslipEmp.basicSalary, 'NPR')}</span></div>
                  <div className="flex justify-between"><span>Dearness Allowance</span><span>{formatMoney(payslipEmp.dearnessAllowance, 'NPR')}</span></div>
                  <div className="flex justify-between"><span>Other Allowances</span><span>{formatMoney(payslipEmp.otherAllowances, 'NPR')}</span></div>
                  {payslipEmp.overtimeAmount > 0 && (
                    <div className="flex justify-between"><span>Overtime</span><span>{formatMoney(payslipEmp.overtimeAmount, 'NPR')}</span></div>
                  )}
                  {payslipEmp.includeDashainAllowance && (
                    <div className="flex justify-between"><span>Dashain Allowance</span><span>{formatMoney(payslipEmp.basicSalary, 'NPR')}</span></div>
                  )}
                  {payslipBreakdown.leaveDeduction > 0 && (
                    <div className="flex justify-between text-rose-600"><span>Unpaid Leave ({payslipEmp.unpaidLeaveDays}d)</span><span>-{formatMoney(payslipBreakdown.leaveDeduction, 'NPR')}</span></div>
                  )}
                  <div className="flex justify-between font-semibold border-t border-slate-200 pt-1.5">
                    <span>Gross Earnings</span><span>{formatMoney(payslipBreakdown.grossMonthly, 'NPR')}</span>
                  </div>
                </div>
                <div className="rounded-lg border border-slate-200 p-3 space-y-1.5">
                  <p className="font-semibold text-slate-900 border-b border-slate-100 pb-1">Deductions</p>
                  {payslipBreakdown.ssfEmployeeMonthly > 0 && (
                    <div className="flex justify-between"><span>SSF Employee (11%)</span><span>{formatMoney(payslipBreakdown.ssfEmployeeMonthly, 'NPR')}</span></div>
                  )}
                  {payslipBreakdown.epfEmployeeMonthly > 0 && (
                    <div className="flex justify-between"><span>EPF Employee (10%)</span><span>{formatMoney(payslipBreakdown.epfEmployeeMonthly, 'NPR')}</span></div>
                  )}
                  {payslipBreakdown.extraCitMonthly > 0 && (
                    <div className="flex justify-between"><span>Voluntary CIT</span><span>{formatMoney(payslipBreakdown.extraCitMonthly, 'NPR')}</span></div>
                  )}
                  <div className="flex justify-between"><span>IRD Income Tax (TDS)</span><span>{formatMoney(payslipBreakdown.monthlyTdsTax, 'NPR')}</span></div>
                  {payslipEmp.advanceDeduction > 0 && (
                    <div className="flex justify-between"><span>Advance Recovery</span><span>{formatMoney(payslipEmp.advanceDeduction, 'NPR')}</span></div>
                  )}
                  <div className="flex justify-between font-semibold border-t border-slate-200 pt-1.5">
                    <span>Total Deductions</span><span>{formatMoney(payslipBreakdown.totalMonthlyDeductions, 'NPR')}</span>
                  </div>
                </div>
              </div>
              <div className="rounded-lg bg-emerald-50 border border-emerald-200 p-3.5 flex items-center justify-between">
                <div>
                  <p className="text-[11px] uppercase tracking-wide text-emerald-700 font-medium">Net Payable Salary</p>
                  <p className="text-[10px] text-emerald-700/80">
                    Employer contribution: SSF {formatMoney(payslipBreakdown.ssfEmployerMonthly, 'NPR')} · EPF {formatMoney(payslipBreakdown.epfEmployerMonthly, 'NPR')}
                  </p>
                </div>
                <p className="text-xl font-bold text-emerald-900">{formatMoney(payslipBreakdown.netMonthlyPayable, 'NPR')}</p>
              </div>
              <div className="rounded-lg border border-slate-200 p-3 space-y-1">
                <p className="font-semibold text-slate-800">Annual IRD Tax Slab Breakdown (Est.)</p>
                {payslipBreakdown.slabDetails.map((s) => (
                  <div key={s.label} className="flex justify-between text-[11px] text-slate-600">
                    <span>{s.label} ({s.ratePct}%)</span>
                    <span>{formatMoney(s.amount, 'NPR')} → Tax {formatMoney(s.tax, 'NPR')}</span>
                  </div>
                ))}
                {payslipBreakdown.femaleRebateAnnual > 0 && (
                  <div className="flex justify-between text-[11px] text-emerald-700">
                    <span>10% Female Tax Rebate (Annual)</span>
                    <span>-{formatMoney(payslipBreakdown.femaleRebateAnnual, 'NPR')}</span>
                  </div>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
