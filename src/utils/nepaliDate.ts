import * as nepaliDatePkg from 'nepali-date-library';

export const BS_MONTH_NAMES = [
  'Baisakh',
  'Jestha',
  'Ashadh',
  'Shrawan',
  'Bhadra',
  'Ashwin',
  'Kartik',
  'Mangsir',
  'Poush',
  'Magh',
  'Falgun',
  'Chaitra',
];

export const BS_MONTH_NAMES_NP = [
  'वैशाख',
  'जेठ',
  'असार',
  'साउन',
  'भदौ',
  'असोज',
  'कात्तिक',
  'मंसिर',
  'पुस',
  'माघ',
  'फागुन',
  'चैत',
];

// Handle both pure ESM named exports and Vite CJS/default interop cleanly
const pkgAny = nepaliDatePkg as unknown as {
  ADtoBS?: (d: string) => string;
  BStoAD?: (d: string) => string;
  NepaliDate?: new (input?: string | Date) => {
    format: (fmt: string) => string;
    getYear: () => number;
    getMonth: () => number;
    getDate: () => number;
    isValid: () => boolean;
  };
  default?: {
    ADtoBS?: (d: string) => string;
    BStoAD?: (d: string) => string;
    NepaliDate?: new (input?: string | Date) => {
      format: (fmt: string) => string;
      getYear: () => number;
      getMonth: () => number;
      getDate: () => number;
      isValid: () => boolean;
    };
  };
};

const adToBsFn = pkgAny.ADtoBS ?? pkgAny.default?.ADtoBS;
const bsToAdFn = pkgAny.BStoAD ?? pkgAny.default?.BStoAD;
const NepaliDateCtor = pkgAny.NepaliDate ?? pkgAny.default?.NepaliDate;

export function extractAdDatePart(input: string | Date | undefined | null): string {
  if (!input) return '';
  if (input instanceof Date) {
    if (Number.isNaN(input.getTime())) return '';
    const y = input.getFullYear();
    const m = String(input.getMonth() + 1).padStart(2, '0');
    const d = String(input.getDate()).padStart(2, '0');
    return `${y}-${m}-${d}`;
  }
  const match = String(input).trim().match(/(\d{4}-\d{2}-\d{2})/);
  return match ? match[1] : '';
}

export function toBsDate(adInput: string | Date | undefined | null): string {
  const ad = extractAdDatePart(adInput);
  if (!ad || !adToBsFn) return '';
  try {
    return adToBsFn(ad) || '';
  } catch {
    return '';
  }
}

export function toBsFormatted(adInput: string | Date | undefined | null): string {
  const bs = toBsDate(adInput);
  if (!bs) return '';
  const parts = bs.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return bs;
  const [y, m, d] = parts;
  const mName = BS_MONTH_NAMES[m - 1] ?? String(m);
  return `${String(d).padStart(2, '0')} ${mName} ${y}`;
}

export function toBsMonthLabel(yyyyMm: string): string {
  const match = yyyyMm.trim().match(/^(\d{4})-(\d{2})$/);
  if (!match) return '';
  const bs = toBsDate(`${match[1]}-${match[2]}-15`);
  if (!bs) return '';
  const [y, m] = bs.split('-').map((n) => Number(n));
  const mName = BS_MONTH_NAMES[m - 1] ?? String(m);
  return `${mName} ${y}`;
}

export function toAdDateFromBs(bsDate: string): string {
  const clean = bsDate.trim().replace(/\//g, '-');
  if (!/^\d{4}-\d{2}-\d{2}$/.test(clean) || !bsToAdFn) return '';
  try {
    return bsToAdFn(clean) || '';
  } catch {
    return '';
  }
}

export function getNepalFiscalYearFromBs(bsDate: string): string {
  const parts = bsDate.split('-').map((n) => Number(n));
  if (parts.length !== 3 || parts.some((n) => !Number.isFinite(n))) return '';
  const [y, m] = parts;
  // Nepali Fiscal Year starts on Shrawan 1 (month 4)
  const startYear = m >= 4 ? y : y - 1;
  const endShort = String(startYear + 1).slice(-2);
  return `${startYear}/${endShort}`;
}

export function formatDualDate(adInput: string | Date | undefined | null): string {
  const ad = extractAdDatePart(adInput);
  if (!ad) return '—';
  const bs = toBsDate(ad);
  return bs ? `${ad} (${bs} BS)` : ad;
}

export function getTodayAdBs(): {
  ad: string;
  bs: string;
  bsPretty: string;
  fiscalYear: string;
} {
  const ad = extractAdDatePart(new Date());
  const bs = toBsDate(ad);
  const bsPretty = toBsFormatted(ad);
  const fiscalYear = bs ? getNepalFiscalYearFromBs(bs) : '';
  return { ad, bs, bsPretty, fiscalYear };
}

export function getCurrentBsParts(): { year: number; month: number; day: number } {
  const bs = toBsDate(new Date());
  const parts = bs.split('-').map((n) => Number(n));
  if (parts.length === 3 && parts.every((n) => Number.isFinite(n))) {
    return { year: parts[0], month: parts[1], day: parts[2] };
  }
  if (NepaliDateCtor) {
    try {
      const nd = new NepaliDateCtor();
      return { year: nd.getYear(), month: nd.getMonth() + 1, day: nd.getDate() };
    } catch {
      // Fallback
    }
  }
  return { year: 2083, month: 9, day: 4 };
}
