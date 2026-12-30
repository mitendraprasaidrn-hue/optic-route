import { useMemo, useState } from 'react';
import { ArrowLeftRight, Calendar } from 'lucide-react';
import {
  BS_MONTH_NAMES,
  getNepalFiscalYearFromBs,
  getTodayAdBs,
  toAdDateFromBs,
  toBsDate,
  toBsFormatted,
} from '../utils/nepaliDate';

export function AdBsDateConverter() {
  const today = useMemo(() => getTodayAdBs(), []);
  const [adInput, setAdInput] = useState(today.ad);
  const [bsInput, setBsInput] = useState(today.bs);

  const adToBsResult = useMemo(() => toBsDate(adInput), [adInput]);
  const adToBsPretty = useMemo(() => toBsFormatted(adInput), [adInput]);
  const adFiscalYear = useMemo(
    () => (adToBsResult ? getNepalFiscalYearFromBs(adToBsResult) : ''),
    [adToBsResult]
  );

  const bsToAdResult = useMemo(() => toAdDateFromBs(bsInput), [bsInput]);
  const bsFiscalYear = useMemo(
    () => (bsToAdResult ? getNepalFiscalYearFromBs(bsInput) : ''),
    [bsToAdResult, bsInput]
  );

  return (
    <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h3 className="text-sm font-semibold text-slate-900 flex items-center gap-2">
            <Calendar className="w-4 h-4 text-red-700" />
            AD ↔ BS (Bikram Sambat) Date Converter
          </h3>
          <p className="text-xs text-slate-500 mt-0.5">
            Convert billing expiry, contract, and payroll dates between Gregorian (AD) and Nepali (BS).
          </p>
        </div>
        <div className="text-xs font-mono bg-slate-50 border border-slate-200 rounded-md px-3 py-1.5 text-slate-700">
          Today: <strong>{today.ad}</strong> · <strong>{today.bsPretty} BS</strong>
          {today.fiscalYear ? ` · FY ${today.fiscalYear}` : ''}
        </div>
      </div>

      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
          <p className="font-semibold text-slate-800 flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
            AD → BS (English to Nepali)
          </p>
          <input
            type="date"
            value={adInput}
            onChange={(e) => setAdInput(e.target.value)}
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
          />
          <div className="rounded-md bg-white border border-slate-200 p-3 space-y-1">
            <div className="text-slate-500">Converted BS Date:</div>
            <div className="text-base font-bold font-mono text-slate-900">
              {adToBsResult ? `${adToBsResult} BS` : 'Select a valid AD date'}
            </div>
            {adToBsPretty && (
              <div className="text-[11px] text-emerald-700 font-medium">
                {adToBsPretty} {adFiscalYear ? `· Nepal FY ${adFiscalYear}` : ''}
              </div>
            )}
          </div>
        </div>

        <div className="rounded-lg border border-slate-200 bg-slate-50/60 p-4 space-y-2.5">
          <p className="font-semibold text-slate-800 flex items-center gap-1.5">
            <ArrowLeftRight className="w-3.5 h-3.5 text-slate-500" />
            BS → AD (Nepali to English)
          </p>
          <input
            type="text"
            value={bsInput}
            onChange={(e) => setBsInput(e.target.value)}
            placeholder="YYYY-MM-DD (e.g. 2083-09-04)"
            className="w-full rounded-md border border-slate-300 bg-white px-3 py-2 text-sm font-mono text-slate-900"
          />
          <div className="rounded-md bg-white border border-slate-200 p-3 space-y-1">
            <div className="text-slate-500">Converted AD Date:</div>
            <div className="text-base font-bold font-mono text-slate-900">
              {bsToAdResult ? `${bsToAdResult} AD` : 'Enter valid BS (YYYY-MM-DD)'}
            </div>
            {bsToAdResult && (
              <div className="text-[11px] text-indigo-700 font-medium">
                Month: {BS_MONTH_NAMES[Number(bsInput.split('-')[1]) - 1] ?? '—'}{' '}
                {bsFiscalYear ? `· Nepal FY ${bsFiscalYear}` : ''}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
