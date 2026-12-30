import { useMemo, useState } from 'react';
import {
  Activity,
  Check,
  Copy,
  Crosshair,
  Gauge,
  Play,
  RotateCcw,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';

interface OpticalPowerMeterWidgetProps {
  device: NetworkDevice;
  onRunGuidedDiagnostic?: (title: string, command: string) => void;
  defaultTab?: 'meter' | 'otdr';
  showSectionNumber?: boolean;
}

interface PonSfpProfile {
  id: string;
  label: string;
  standard: 'GPON' | 'EPON' | 'XGS-PON';
  txWave: string;
  rxWave: string;
  typicalTxDbm: number;
  idealMinDbm: number;
  idealMaxDbm: number;
  overloadDbm: number;
  sensitivityDbm: number;
  budgetDb: number;
  attenuationPerKm: number;
  defaultIor: number;
}

const SFP_PROFILES: PonSfpProfile[] = [
  {
    id: 'gpon-bplus',
    label: 'GPON Class B+',
    standard: 'GPON',
    txWave: '1490nm',
    rxWave: '1310nm',
    typicalTxDbm: 3.0,
    idealMinDbm: -24.0,
    idealMaxDbm: -12.0,
    overloadDbm: -8.0,
    sensitivityDbm: -27.0,
    budgetDb: 28,
    attenuationPerKm: 0.35,
    defaultIor: 1.4677,
  },
  {
    id: 'gpon-cplus',
    label: 'GPON Class C+',
    standard: 'GPON',
    txWave: '1490nm',
    rxWave: '1310nm',
    typicalTxDbm: 5.0,
    idealMinDbm: -26.0,
    idealMaxDbm: -12.0,
    overloadDbm: -8.0,
    sensitivityDbm: -29.0,
    budgetDb: 32,
    attenuationPerKm: 0.35,
    defaultIor: 1.4677,
  },
  {
    id: 'gpon-cplus2',
    label: 'GPON Class C++',
    standard: 'GPON',
    txWave: '1490nm',
    rxWave: '1310nm',
    typicalTxDbm: 7.0,
    idealMinDbm: -27.0,
    idealMaxDbm: -12.0,
    overloadDbm: -8.0,
    sensitivityDbm: -30.0,
    budgetDb: 35,
    attenuationPerKm: 0.35,
    defaultIor: 1.4677,
  },
  {
    id: 'epon-px20plus',
    label: 'EPON PX20+',
    standard: 'EPON',
    txWave: '1490nm',
    rxWave: '1310nm',
    typicalTxDbm: 4.5,
    idealMinDbm: -25.0,
    idealMaxDbm: -10.0,
    overloadDbm: -6.0,
    sensitivityDbm: -27.5,
    budgetDb: 29,
    attenuationPerKm: 0.35,
    defaultIor: 1.4677,
  },
  {
    id: 'epon-px20pp',
    label: 'EPON PX20++',
    standard: 'EPON',
    txWave: '1490nm',
    rxWave: '1310nm',
    typicalTxDbm: 7.0,
    idealMinDbm: -26.0,
    idealMaxDbm: -10.0,
    overloadDbm: -6.0,
    sensitivityDbm: -29.5,
    budgetDb: 33,
    attenuationPerKm: 0.35,
    defaultIor: 1.4677,
  },
  {
    id: 'xgs-n1',
    label: 'XGS-PON Class N1',
    standard: 'XGS-PON',
    txWave: '1577nm',
    rxWave: '1270nm',
    typicalTxDbm: 4.0,
    idealMinDbm: -24.5,
    idealMaxDbm: -12.0,
    overloadDbm: -9.0,
    sensitivityDbm: -28.0,
    budgetDb: 29,
    attenuationPerKm: 0.22,
    defaultIor: 1.4682,
  },
  {
    id: 'xgs-n2',
    label: 'XGS-PON Class N2',
    standard: 'XGS-PON',
    txWave: '1577nm',
    rxWave: '1270nm',
    typicalTxDbm: 5.5,
    idealMinDbm: -25.5,
    idealMaxDbm: -12.0,
    overloadDbm: -9.0,
    sensitivityDbm: -28.5,
    budgetDb: 31,
    attenuationPerKm: 0.22,
    defaultIor: 1.4682,
  },
];

const FIBER_IOR_PRESETS = [
  { label: 'G.652D Single-Mode (1310nm · 1.4677)', ior: 1.4677, attn: 0.35 },
  { label: 'G.652D Single-Mode (1550nm · 1.4682)', ior: 1.4682, attn: 0.22 },
  { label: 'G.657A1 Bend-Insensitive Drop (1.4670)', ior: 1.4670, attn: 0.36 },
  { label: 'G.657A2 Indoor/FTTH Drop (1.4675)', ior: 1.4675, attn: 0.38 },
];

const SPEED_OF_LIGHT_M_PER_US = 299.792458;

function getDomCommand(device: NetworkDevice, portRef: string): string {
  if (device.cliDialect === 'huawei-olt') {
    const parts = portRef.split(':');
    const fsp = parts[0] || '0/1/0';
    const ont = parts[1] || 'all';
    const fspParts = fsp.split('/');
    if (fspParts.length === 3) {
      return `interface gpon ${fspParts[0]}/${fspParts[1]} ; display ont optical-info ${fspParts[2]} ${ont}`;
    }
    return 'display ont optical-info 0 all';
  }
  if (device.cliDialect === 'zte-olt') {
    return `show pon power attenuation gpon-onu_${portRef || '1/1/1:1'}`;
  }
  if (device.cliDialect === 'huawei-vrp') {
    return 'display transceiver interface GigabitEthernet0/0/1 verbose';
  }
  if (device.cliDialect === 'mikrotik-ros') {
    return '/interface ethernet monitor sfp-sfpplus1 once';
  }
  if (device.cliDialect === 'juniper-junos') {
    return 'show interfaces diagnostics optics xe-0/0/0';
  }
  if (device.cliDialect === 'nokia-sros') {
    return 'show port 1/1/1 optical';
  }
  return 'show interfaces transceiver detail';
}

export function OpticalPowerMeterWidget({
  device,
  onRunGuidedDiagnostic,
  defaultTab = 'meter',
  showSectionNumber = true,
}: OpticalPowerMeterWidgetProps) {
  const [activeTab, setActiveTab] = useState<'meter' | 'otdr'>(defaultTab);
  const [profileId, setProfileId] = useState('gpon-cplus');
  const [selectedOntId, setSelectedOntId] = useState<string>(
    device.onts[0]?.id ?? 'manual'
  );

  const initialOnt = device.onts[0];
  const [oltTxInput, setOltTxInput] = useState('4.80');
  const [rxPowerInput, setRxPowerInput] = useState(
    initialOnt?.rxPowerDbm !== null && initialOnt?.rxPowerDbm !== undefined
      ? initialOnt.rxPowerDbm.toFixed(2)
      : '-19.80'
  );
  const [ontTxInput, setOntTxInput] = useState(
    initialOnt?.txPowerDbm !== null && initialOnt?.txPowerDbm !== undefined
      ? initialOnt.txPowerDbm.toFixed(2)
      : '2.15'
  );
  const [sfpTempInput, setSfpTempInput] = useState('42.5');
  const [voltageInput, setVoltageInput] = useState('3.31');
  const [biasMaInput, setBiasMaInput] = useState('14.2');
  const [lastMeasuredAt, setLastMeasuredAt] = useState<string | null>(null);

  // OTDR Fiber Break Finder state
  const [otdrInputMode, setOtdrInputMode] = useState<'distance' | 'time'>('distance');
  const [otdrDistanceKm, setOtdrDistanceKm] = useState('2.42');
  const [otdrTimeUs, setOtdrTimeUs] = useState('23.69');
  const [ior, setIor] = useState(1.4677);
  const [fiberAttn, setFiberAttn] = useState(0.35);
  const [slackPct, setSlackPct] = useState('3.0');
  const [fdtSplitterKm, setFdtSplitterKm] = useState('1.20');
  const [napClosureKm, setNapClosureKm] = useState('2.10');
  const [breakReflectionDb, setBreakReflectionDb] = useState('14.5');
  const [otdrEventType, setOtdrEventType] = useState<'cut' | 'macrobend' | 'dirty-connector'>('cut');
  const [copiedDispatch, setCopiedDispatch] = useState(false);

  const profile = SFP_PROFILES.find((p) => p.id === profileId) ?? SFP_PROFILES[1];
  const selectedOnt = device.onts.find((o) => o.id === selectedOntId) ?? null;

  function handleSelectOnt(id: string) {
    setSelectedOntId(id);
    if (id === 'manual') return;
    const ont = device.onts.find((o) => o.id === id);
    if (!ont) return;
    setRxPowerInput(ont.rxPowerDbm !== null ? ont.rxPowerDbm.toFixed(2) : '-40.00');
    setOntTxInput(ont.txPowerDbm !== null ? ont.txPowerDbm.toFixed(2) : '0.00');
    if (ont.distanceM && ont.distanceM > 0) {
      setOtdrDistanceKm((ont.distanceM / 1000).toFixed(2));
      setOtdrTimeUs(
        (((ont.distanceM * 2 * ior) / SPEED_OF_LIGHT_M_PER_US) / 1000).toFixed(2)
      );
    }
    setLastMeasuredAt(new Date().toLocaleTimeString());
  }

  function handleSimulateLiveTest() {
    if (selectedOnt && selectedOnt.status === 'LOS') {
      setRxPowerInput('-40.00');
      setOntTxInput('0.00');
    } else {
      const baseRx = selectedOnt?.rxPowerDbm ?? -19.8;
      const jitter = (Math.random() - 0.5) * 0.4;
      setRxPowerInput((baseRx + jitter).toFixed(2));
      const baseTx = selectedOnt?.txPowerDbm ?? 2.2;
      setOntTxInput((baseTx + (Math.random() - 0.5) * 0.14).toFixed(2));
      setSfpTempInput((40 + Math.random() * 6).toFixed(1));
      setBiasMaInput((13 + Math.random() * 3).toFixed(1));
    }
    setLastMeasuredAt(new Date().toLocaleTimeString());
  }

  const meterAnalysis = useMemo(() => {
    const oltTx = Number(oltTxInput);
    const rx = Number(rxPowerInput);
    const ontTx = Number(ontTxInput);
    const temp = Number(sfpTempInput);
    const volt = Number(voltageInput);
    const bias = Number(biasMaInput);

    const safeRx = Number.isFinite(rx) ? rx : -40;
    const safeOltTx = Number.isFinite(oltTx) ? oltTx : profile.typicalTxDbm;
    const linkLossDb = safeRx <= -38 ? null : safeOltTx - safeRx;
    const marginDb = safeRx - profile.sensitivityDbm;

    let statusLabel = 'Healthy Signal';
    let statusTone = 'text-emerald-400';
    let badgeTone = 'text-emerald-700';
    let advice = 'Optical power sits comfortably inside recommended operating range.';

    if (safeRx <= -38) {
      statusLabel = 'LOS — No Light Detected';
      statusTone = 'text-red-400';
      badgeTone = 'text-red-700';
      advice = 'No signal reaching receiver. Switch to OTDR Break Finder to locate the fiber cut.';
    } else if (safeRx > profile.overloadDbm) {
      statusLabel = 'Overload Risk';
      statusTone = 'text-red-400';
      badgeTone = 'text-red-700';
      advice = `Rx exceeds ${profile.overloadDbm.toFixed(1)} dBm overload limit. Add a 5–10 dB inline attenuator.`;
    } else if (safeRx < profile.sensitivityDbm) {
      statusLabel = 'Critical Attenuation';
      statusTone = 'text-red-400';
      badgeTone = 'text-red-700';
      advice = 'Below SFP receiver sensitivity. Inspect dirty SC/APC ferrules, macrobends, or splitter loss.';
    } else if (safeRx < profile.idealMinDbm) {
      statusLabel = 'Low Margin Warning';
      statusTone = 'text-amber-400';
      badgeTone = 'text-amber-700';
      advice = `Operational today (${marginDb.toFixed(1)} dB margin), but vulnerable to temperature drift or aging.`;
    } else if (safeRx > profile.idealMaxDbm) {
      statusLabel = 'High Power Warning';
      statusTone = 'text-amber-400';
      badgeTone = 'text-amber-700';
      advice = 'Close to receiver saturation ceiling. Verify splitter ratio on short drops.';
    }

    // Clamp bar position between -35 dBm (0%) and -5 dBm (100%)
    const minScale = -35;
    const maxScale = -5;
    const rxPct = Math.max(0, Math.min(100, ((safeRx - minScale) / (maxScale - minScale)) * 100));
    const sensPct = Math.max(0, Math.min(100, ((profile.sensitivityDbm - minScale) / (maxScale - minScale)) * 100));
    const idealMinPct = Math.max(0, Math.min(100, ((profile.idealMinDbm - minScale) / (maxScale - minScale)) * 100));
    const idealMaxPct = Math.max(0, Math.min(100, ((profile.idealMaxDbm - minScale) / (maxScale - minScale)) * 100));
    const overloadPct = Math.max(0, Math.min(100, ((profile.overloadDbm - minScale) / (maxScale - minScale)) * 100));

    return {
      safeRx,
      safeOltTx,
      safeOntTx: Number.isFinite(ontTx) ? ontTx : 0,
      temp: Number.isFinite(temp) ? temp : 0,
      volt: Number.isFinite(volt) ? volt : 3.3,
      bias: Number.isFinite(bias) ? bias : 0,
      linkLossDb,
      marginDb,
      statusLabel,
      statusTone,
      badgeTone,
      advice,
      rxPct,
      sensPct,
      idealMinPct,
      idealMaxPct,
      overloadPct,
    };
  }, [oltTxInput, rxPowerInput, ontTxInput, sfpTempInput, voltageInput, biasMaInput, profile]);

  const otdrCalc = useMemo(() => {
    const safeIor = Math.max(1.4, Math.min(1.6, Number(ior) || 1.4677));
    const safeSlack = Math.max(0, Math.min(25, Number(slackPct) || 0));
    const safeFdt = Math.max(0.05, Number(fdtSplitterKm) || 1.2);
    const safeNap = Math.max(safeFdt + 0.05, Number(napClosureKm) || 2.1);
    const safeAttn = Math.max(0.15, Math.min(1.0, Number(fiberAttn) || 0.35));
    const safePeak = Math.max(2, Math.min(22, Number(breakReflectionDb) || 14.5));

    const opticalDistanceKm =
      otdrInputMode === 'distance'
        ? Math.max(0.05, Number(otdrDistanceKm) || 0.1)
        : Math.max(0.05, (SPEED_OF_LIGHT_M_PER_US * Math.max(0.5, Number(otdrTimeUs) || 1)) / (2 * safeIor) / 1000);

    const twoWayTimeUs = (opticalDistanceKm * 1000 * 2 * safeIor) / SPEED_OF_LIGHT_M_PER_US;
    const physicalDistanceKm = opticalDistanceKm / (1 + safeSlack / 100);
    const physicalMeters = Math.round(physicalDistanceKm * 1000);
    const fiberOnlyLossDb = opticalDistanceKm * safeAttn;

    // Locate which span the fault sits in
    let faultSpan = `Feeder Span (0.00 km – ${safeFdt.toFixed(2)} km before FDT Splitter)`;
    if (opticalDistanceKm >= safeNap) {
      faultSpan = `Drop / Tail Span (+${((opticalDistanceKm - safeNap) * 1000).toFixed(0)} m past NAP Closure at ${safeNap.toFixed(2)} km)`;
    } else if (opticalDistanceKm >= safeFdt) {
      faultSpan = `Distribution Span (+${((opticalDistanceKm - safeFdt) * 1000).toFixed(0)} m past FDT Splitter at ${safeFdt.toFixed(2)} km)`;
    }

    // Build real SVG OTDR Trace (distance 0 to maxKm)
    const maxKm = Math.max(opticalDistanceKm * 1.35, safeNap * 1.35, 3.0);
    const width = 680;
    const height = 220;
    const padL = 44;
    const padR = 20;
    const padT = 20;
    const padB = 34;
    const plotW = width - padL - padR;
    const plotH = height - padT - padB;

    const dbMin = -42;
    const dbMax = 10;
    const xOf = (km: number) => padL + (Math.min(maxKm, Math.max(0, km)) / maxKm) * plotW;
    const yOf = (db: number) => padT + ((dbMax - Math.min(dbMax, Math.max(dbMin, db))) / (dbMax - dbMin)) * plotH;

    // Build piecewise trace points
    const pts: string[] = [];
    const launchLevel = -4;
    // Launch reflection spike
    pts.push(`${xOf(0).toFixed(1)},${yOf(launchLevel).toFixed(1)}`);
    pts.push(`${xOf(0.02).toFixed(1)},${yOf(launchLevel + 11).toFixed(1)}`);
    pts.push(`${xOf(0.06).toFixed(1)},${yOf(launchLevel - 0.5).toFixed(1)}`);

    const stepCount = 90;
    let level = launchLevel - 0.5;
    let fdtPassed = false;
    let napPassed = false;
    let breakPassed = false;

    for (let i = 1; i <= stepCount; i++) {
      const km = (i / stepCount) * maxKm;
      if (km <= 0.06) continue;

      if (!breakPassed) {
        const prevKm = ((i - 1) / stepCount) * maxKm;
        level -= Math.max(0, km - prevKm) * safeAttn;

        // FDT Splitter marker (non-destructive drop if before break)
        if (!fdtPassed && km >= safeFdt && safeFdt < opticalDistanceKm - 0.03) {
          fdtPassed = true;
          pts.push(`${xOf(safeFdt).toFixed(1)},${yOf(level).toFixed(1)}`);
          pts.push(`${xOf(safeFdt + 0.02).toFixed(1)},${yOf(level + 4).toFixed(1)}`);
          level -= 3.8; // reflective splice/splitter step
          pts.push(`${xOf(safeFdt + 0.05).toFixed(1)},${yOf(level).toFixed(1)}`);
          continue;
        }

        // NAP Closure marker
        if (!napPassed && km >= safeNap && safeNap < opticalDistanceKm - 0.03) {
          napPassed = true;
          pts.push(`${xOf(safeNap).toFixed(1)},${yOf(level).toFixed(1)}`);
          level -= 1.2;
          pts.push(`${xOf(safeNap + 0.03).toFixed(1)},${yOf(level).toFixed(1)}`);
          continue;
        }

        // Break / Fault Event
        if (km >= opticalDistanceKm) {
          breakPassed = true;
          pts.push(`${xOf(opticalDistanceKm).toFixed(1)},${yOf(level).toFixed(1)}`);
          if (otdrEventType === 'cut') {
            pts.push(`${xOf(opticalDistanceKm + 0.02).toFixed(1)},${yOf(Math.min(dbMax - 1, level + safePeak)).toFixed(1)}`);
            pts.push(`${xOf(opticalDistanceKm + 0.06).toFixed(1)},${yOf(-39).toFixed(1)}`);
          } else if (otdrEventType === 'dirty-connector') {
            pts.push(`${xOf(opticalDistanceKm + 0.02).toFixed(1)},${yOf(Math.min(dbMax - 1, level + safePeak * 0.85)).toFixed(1)}`);
            level -= 6.5;
            pts.push(`${xOf(opticalDistanceKm + 0.06).toFixed(1)},${yOf(level).toFixed(1)}`);
            breakPassed = false; // light continues past dirty connector!
            // mark as handled by jumping cursor only once
            pts.push(`${xOf(opticalDistanceKm + 0.065).toFixed(1)},${yOf(level).toFixed(1)}`);
            breakPassed = true; // draw tail below
            const tailSteps = 20;
            for (let t = 1; t <= tailSteps; t++) {
              const tkm = opticalDistanceKm + 0.07 + ((maxKm - opticalDistanceKm - 0.07) * t) / tailSteps;
              if (tkm > maxKm) break;
              const tlevel = Math.max(-40, level - (tkm - opticalDistanceKm) * safeAttn);
              pts.push(`${xOf(tkm).toFixed(1)},${yOf(tlevel).toFixed(1)}`);
            }
            break;
          } else {
            // Macrobend: sharp non-reflective drop
            level -= 8.0;
            pts.push(`${xOf(opticalDistanceKm + 0.03).toFixed(1)},${yOf(level).toFixed(1)}`);
            const tailSteps = 20;
            for (let t = 1; t <= tailSteps; t++) {
              const tkm = opticalDistanceKm + 0.04 + ((maxKm - opticalDistanceKm - 0.04) * t) / tailSteps;
              if (tkm > maxKm) break;
              const tlevel = Math.max(-40, level - (tkm - opticalDistanceKm) * safeAttn);
              pts.push(`${xOf(tkm).toFixed(1)},${yOf(tlevel).toFixed(1)}`);
            }
            break;
          }
          continue;
        }
        pts.push(`${xOf(km).toFixed(1)},${yOf(level).toFixed(1)}`);
      } else {
        // Noise floor jitter after fiber cut
        const noise = -39.5 + Math.sin(i * 1.9) * 1.2 + Math.cos(i * 3.7) * 0.8;
        pts.push(`${xOf(km).toFixed(1)},${yOf(noise).toFixed(1)}`);
      }
    }

    // Compare against any LOS ONTs on this device
    const losOnts = device.onts.filter((o) => o.status === 'LOS');

    const dispatchSummary = [
      `OTDR Fiber Fault Dispatch — ${device.hostname} (${device.vendor})`,
      `Fault Type: ${otdrEventType === 'cut' ? 'Complete Fiber Break / Cut' : otdrEventType === 'macrobend' ? 'Sharp Macrobend Attenuation' : 'High-Reflectance Dirty/Damaged Connector'}`,
      `OTDR Optical Distance: ${opticalDistanceKm.toFixed(3)} km (${twoWayTimeUs.toFixed(2)} µs @ n=${safeIor})`,
      `Estimated Map/Ground Distance: ${physicalDistanceKm.toFixed(3)} km (${physicalMeters} m after ${safeSlack}% cable slack)`,
      `Location Span: ${faultSpan}`,
      losOnts.length > 0 ? `Impacted LOS ONTs: ${losOnts.map((o) => `${o.frame}/${o.slot}/${o.port}:${o.ontId} (${o.sn})`).join(', ')}` : '',
    ]
      .filter(Boolean)
      .join('\n');

    return {
      opticalDistanceKm,
      physicalDistanceKm,
      physicalMeters,
      twoWayTimeUs,
      fiberOnlyLossDb,
      faultSpan,
      maxKm,
      polyline: pts.join(' '),
      breakX: xOf(opticalDistanceKm),
      fdtX: safeFdt < maxKm ? xOf(safeFdt) : null,
      napX: safeNap < maxKm ? xOf(safeNap) : null,
      width,
      height,
      padL,
      padR,
      padT,
      padB,
      plotW,
      plotH,
      losOnts,
      dispatchSummary,
    };
  }, [
    otdrInputMode,
    otdrDistanceKm,
    otdrTimeUs,
    ior,
    fiberAttn,
    slackPct,
    fdtSplitterKm,
    napClosureKm,
    breakReflectionDb,
    otdrEventType,
    device,
  ]);

  async function handleCopyDispatch() {
    try {
      await navigator.clipboard.writeText(otdrCalc.dispatchSummary);
      setCopiedDispatch(true);
      setTimeout(() => setCopiedDispatch(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  const portRef = selectedOnt
    ? `${selectedOnt.frame}/${selectedOnt.slot}/${selectedOnt.port}:${selectedOnt.ontId}`
    : '0/1/0:1';

  return (
    <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
      {/* Header + Mode Switcher */}
      <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-base font-semibold text-slate-900">
            {showSectionNumber ? '3. ' : ''}GPON / EPON Optical Power Meter &amp; OTDR Break Finder
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Verify SFP transceiver Rx/Tx optical power levels (-dBm), run DOM diagnostics, and pinpoint fiber cut distance via OTDR reflection trace.
          </p>
        </div>

        <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('meter')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'meter'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Gauge className="w-3.5 h-3.5" />
            Optical Power Meter
          </button>
          <button
            type="button"
            onClick={() => setActiveTab('otdr')}
            className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
              activeTab === 'otdr'
                ? 'bg-white text-slate-900 shadow-sm'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <Crosshair className="w-3.5 h-3.5" />
            OTDR Break Finder
          </button>
        </div>
      </div>

      {activeTab === 'meter' && (
        <div className="p-6 grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
          {/* Controls (Left) */}
          <div className="xl:col-span-3 space-y-4 text-xs">
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">PON / SFP Transceiver Standard</span>
                <select
                  value={profileId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setProfileId(nextId);
                    const p = SFP_PROFILES.find((item) => item.id === nextId);
                    if (p) setOltTxInput(p.typicalTxDbm.toFixed(2));
                  }}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
                >
                  {SFP_PROFILES.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.label} ({p.txWave}/{p.rxWave} · {p.budgetDb} dB)
                    </option>
                  ))}
                </select>
              </label>

              <label className="space-y-1">
                <span className="font-medium text-slate-700">Load Port / Customer ONT</span>
                <select
                  value={selectedOntId}
                  onChange={(e) => handleSelectOnt(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"
                >
                  <option value="manual">Manual Test Entry</option>
                  {device.onts.map((o) => (
                    <option key={o.id} value={o.id}>
                      {o.frame}/{o.slot}/{o.port}:{o.ontId} · {o.sn} ({o.status === 'LOS' ? 'LOS' : `${o.rxPowerDbm?.toFixed(1) ?? 'N/A'} dBm`})
                    </option>
                  ))}
                </select>
              </label>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
              <label className="space-y-1">
                <span className="font-medium text-slate-700">OLT SFP Tx (dBm)</span>
                <input
                  type="number"
                  step="0.05"
                  value={oltTxInput}
                  onChange={(e) => setOltTxInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Measured Rx Power (dBm)</span>
                <input
                  type="number"
                  step="0.05"
                  value={rxPowerInput}
                  onChange={(e) => setRxPowerInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono font-semibold text-slate-900"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">ONT / Peer Tx (dBm)</span>
                <input
                  type="number"
                  step="0.05"
                  value={ontTxInput}
                  onChange={(e) => setOntTxInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">SFP Temp (°C)</span>
                <input
                  type="number"
                  step="0.1"
                  value={sfpTempInput}
                  onChange={(e) => setSfpTempInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Supply Voltage (V)</span>
                <input
                  type="number"
                  step="0.01"
                  value={voltageInput}
                  onChange={(e) => setVoltageInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Laser Bias (mA)</span>
                <input
                  type="number"
                  step="0.1"
                  value={biasMaInput}
                  onChange={(e) => setBiasMaInput(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
                />
              </label>
            </div>

            <div className="flex flex-wrap items-center gap-2.5 pt-1">
              <button
                type="button"
                onClick={handleSimulateLiveTest}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md whitespace-nowrap cursor-pointer"
              >
                <Activity className="w-3.5 h-3.5" />
                Measure Rx / Tx Level
              </button>

              {onRunGuidedDiagnostic && (
                <button
                  type="button"
                  onClick={() =>
                    onRunGuidedDiagnostic(
                      `DOM Optical Power Test (${profile.label})`,
                      getDomCommand(device, portRef)
                    )
                  }
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <Play className="w-3.5 h-3.5" />
                  Run {device.vendor} DOM CLI
                </button>
              )}

              <button
                type="button"
                onClick={() => {
                  setOltTxInput(profile.typicalTxDbm.toFixed(2));
                  setRxPowerInput('-19.50');
                  setOntTxInput('2.20');
                  setSfpTempInput('41.2');
                  setVoltageInput('3.31');
                  setBiasMaInput('13.8');
                }}
                className="inline-flex items-center gap-1 px-2.5 py-2 text-xs font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset
              </button>
            </div>

            <p className="text-[11px] text-slate-500">
              CLI command: <code className="font-mono text-slate-700">{getDomCommand(device, portRef)}</code>
              {lastMeasuredAt ? ` · Last tested ${lastMeasuredAt}` : ''}
            </p>
          </div>

          {/* Digital Optical Meter Readout (Right) */}
          <div className="xl:col-span-2 bg-slate-950 text-slate-100 rounded-lg p-5 space-y-4">
            <div className="flex items-start justify-between gap-2">
              <div>
                <div className="text-[11px] text-slate-400">
                  {profile.standard} Optical Power Meter · {profile.txWave} / {profile.rxWave}
                </div>
                <div className="mt-1 text-3xl font-mono font-semibold tracking-tight tabular-nums text-white">
                  {meterAnalysis.safeRx <= -38 ? 'LOS (No Light)' : `${meterAnalysis.safeRx.toFixed(2)} dBm`}
                </div>
              </div>
              <span className={`text-xs font-semibold text-right ${meterAnalysis.statusTone}`}>
                {meterAnalysis.statusLabel}
              </span>
            </div>

            {/* Linear dBm Gauge (-35 dBm to -5 dBm) */}
            <div className="space-y-1.5">
              <div className="relative h-3 w-full rounded bg-slate-800 overflow-hidden">
                {/* Fail/Critical zone */}
                <div
                  className="absolute inset-y-0 left-0 bg-red-900/80"
                  style={{ width: `${meterAnalysis.sensPct}%` }}
                />
                {/* Warning margin zone */}
                <div
                  className="absolute inset-y-0 bg-amber-600/60"
                  style={{
                    left: `${meterAnalysis.sensPct}%`,
                    width: `${Math.max(0, meterAnalysis.idealMinPct - meterAnalysis.sensPct)}%`,
                  }}
                />
                {/* Healthy optimal zone */}
                <div
                  className="absolute inset-y-0 bg-emerald-600/80"
                  style={{
                    left: `${meterAnalysis.idealMinPct}%`,
                    width: `${Math.max(0, meterAnalysis.idealMaxPct - meterAnalysis.idealMinPct)}%`,
                  }}
                />
                {/* Overload zone */}
                <div
                  className="absolute inset-y-0 right-0 bg-red-700/85"
                  style={{ left: `${meterAnalysis.overloadPct}%` }}
                />
                {/* Pointer marker */}
                <div
                  className="absolute top-0 bottom-0 w-1 bg-white shadow"
                  style={{ left: `calc(${meterAnalysis.rxPct}% - 2px)` }}
                />
              </div>
              <div className="flex justify-between text-[10px] font-mono text-slate-400 tabular-nums">
                <span>-35</span>
                <span>{profile.sensitivityDbm} sens</span>
                <span>{profile.idealMinDbm}</span>
                <span>{profile.idealMaxDbm}</span>
                <span>-5 dBm</span>
              </div>
            </div>

            {/* DOM Metrics Grid */}
            <div className="grid grid-cols-3 gap-2 pt-2 border-t border-slate-800 text-[11px] font-mono tabular-nums">
              <div>
                <div className="text-slate-400 font-sans">Tx Power</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {meterAnalysis.safeOntTx > 0 ? `+${meterAnalysis.safeOntTx.toFixed(2)}` : meterAnalysis.safeOntTx.toFixed(2)} dBm
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">Link Loss</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {meterAnalysis.linkLossDb === null ? '∞ (LOS)' : `${meterAnalysis.linkLossDb.toFixed(2)} dB`}
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">Margin</div>
                <div className="text-slate-100 font-semibold mt-0.5">
                  {meterAnalysis.safeRx <= -38 ? '0.0 dB' : `${meterAnalysis.marginDb >= 0 ? '+' : ''}${meterAnalysis.marginDb.toFixed(1)} dB`}
                </div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">Temp</div>
                <div className="text-slate-200 mt-0.5">{meterAnalysis.temp.toFixed(1)} °C</div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">Voltage</div>
                <div className="text-slate-200 mt-0.5">{meterAnalysis.volt.toFixed(2)} V</div>
              </div>
              <div>
                <div className="text-slate-400 font-sans">Laser Bias</div>
                <div className="text-slate-200 mt-0.5">{meterAnalysis.bias.toFixed(1)} mA</div>
              </div>
            </div>

            <p className="text-[11px] text-slate-300 leading-relaxed border-t border-slate-800 pt-3">
              {meterAnalysis.advice}
            </p>
          </div>
        </div>
      )}

      {activeTab === 'otdr' && (
        <div className="p-6 space-y-5">
          {/* Controls Row */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 text-xs">
            <label className="space-y-1">
              <span className="font-medium text-slate-700">Input Measurement Mode</span>
              <select
                value={otdrInputMode}
                onChange={(e) => setOtdrInputMode(e.target.value as 'distance' | 'time')}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                <option value="distance">OTDR Distance (km)</option>
                <option value="time">Reflection Time (µs)</option>
              </select>
            </label>

            {otdrInputMode === 'distance' ? (
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Measured Break Distance (km)</span>
                <input
                  type="number"
                  step="0.01"
                  value={otdrDistanceKm}
                  onChange={(e) => setOtdrDistanceKm(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono font-semibold"
                />
              </label>
            ) : (
              <label className="space-y-1">
                <span className="font-medium text-slate-700">Two-Way Echo Time (µs)</span>
                <input
                  type="number"
                  step="0.05"
                  value={otdrTimeUs}
                  onChange={(e) => setOtdrTimeUs(e.target.value)}
                  className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono font-semibold"
                />
              </label>
            )}

            <label className="space-y-1">
              <span className="font-medium text-slate-700">Fiber Type &amp; Refractive Index</span>
              <select
                value={String(ior)}
                onChange={(e) => {
                  const found = FIBER_IOR_PRESETS.find((p) => String(p.ior) === e.target.value);
                  if (found) {
                    setIor(found.ior);
                    setFiberAttn(found.attn);
                  }
                }}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                {FIBER_IOR_PRESETS.map((p) => (
                  <option key={p.label} value={String(p.ior)}>
                    {p.label}
                  </option>
                ))}
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-700">OTDR Event Type</span>
              <select
                value={otdrEventType}
                onChange={(e) => setOtdrEventType(e.target.value as 'cut' | 'macrobend' | 'dirty-connector')}
                className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"
              >
                <option value="cut">Complete Fiber Break / Cut</option>
                <option value="macrobend">Macrobend / Sharp Bend Loss</option>
                <option value="dirty-connector">Damaged / Dirty Connector</option>
              </select>
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-700">Cable Slack / Coils (%)</span>
              <input
                type="number"
                step="0.5"
                value={slackPct}
                onChange={(e) => setSlackPct(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-700">FDT Primary Splitter (km)</span>
              <input
                type="number"
                step="0.05"
                value={fdtSplitterKm}
                onChange={(e) => setFdtSplitterKm(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-700">NAP / FAT Closure (km)</span>
              <input
                type="number"
                step="0.05"
                value={napClosureKm}
                onChange={(e) => setNapClosureKm(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>

            <label className="space-y-1">
              <span className="font-medium text-slate-700">Reflection Spike Height (dB)</span>
              <input
                type="number"
                step="0.5"
                value={breakReflectionDb}
                onChange={(e) => setBreakReflectionDb(e.target.value)}
                className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono"
              />
            </label>
          </div>

          {/* OTDR Backscatter Trace Graph + Fault Readout */}
          <div className="grid grid-cols-1 xl:grid-cols-5 gap-5 items-stretch">
            <div className="xl:col-span-3 bg-slate-950 rounded-lg p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-[11px] font-mono text-slate-400 mb-2">
                <span>OTDR Backscatter Trace ({fiberAttn.toFixed(2)} dB/km · n={ior})</span>
                <span className="text-red-400 font-semibold">
                  Fault @ {otdrCalc.opticalDistanceKm.toFixed(2)} km
                </span>
              </div>
              <svg
                viewBox={`0 0 ${otdrCalc.width} ${otdrCalc.height}`}
                className="w-full h-auto"
                role="img"
                aria-label="OTDR optical fiber backscatter trace showing fault break distance"
              >
                {/* Horizontal dB grid lines */}
                {[0, -10, -20, -30, -40].map((db) => {
                  const y = otdrCalc.padT + ((10 - db) / 52) * otdrCalc.plotH;
                  return (
                    <g key={db}>
                      <line
                        x1={otdrCalc.padL}
                        x2={otdrCalc.width - otdrCalc.padR}
                        y1={y}
                        y2={y}
                        stroke="#1e293b"
                        strokeDasharray="3 3"
                      />
                      <text
                        x={otdrCalc.padL - 6}
                        y={y + 3}
                        textAnchor="end"
                        fill="#64748b"
                        fontSize="10"
                        fontFamily="JetBrains Mono, monospace"
                      >
                        {db}
                      </text>
                    </g>
                  );
                })}

                {/* Distance ticks */}
                {[0, 0.25, 0.5, 0.75, 1].map((f) => {
                  const km = f * otdrCalc.maxKm;
                  const x = otdrCalc.padL + f * otdrCalc.plotW;
                  return (
                    <text
                      key={f}
                      x={x}
                      y={otdrCalc.height - 10}
                      textAnchor="middle"
                      fill="#64748b"
                      fontSize="10"
                      fontFamily="JetBrains Mono, monospace"
                    >
                      {km.toFixed(2)} km
                    </text>
                  );
                })}

                {/* FDT Marker */}
                {otdrCalc.fdtX !== null && (
                  <g>
                    <line x1={otdrCalc.fdtX} x2={otdrCalc.fdtX} y1={otdrCalc.padT} y2={otdrCalc.height - otdrCalc.padB} stroke="#f59e0b" strokeOpacity="0.45" strokeDasharray="3 3" />
                    <text x={otdrCalc.fdtX + 4} y={otdrCalc.padT + 10} fill="#fbbf24" fontSize="9" fontFamily="JetBrains Mono, monospace">
                      FDT
                    </text>
                  </g>
                )}

                {/* NAP Marker */}
                {otdrCalc.napX !== null && (
                  <g>
                    <line x1={otdrCalc.napX} x2={otdrCalc.napX} y1={otdrCalc.padT} y2={otdrCalc.height - otdrCalc.padB} stroke="#38bdf8" strokeOpacity="0.45" strokeDasharray="3 3" />
                    <text x={otdrCalc.napX + 4} y={otdrCalc.padT + 10} fill="#7dd3fc" fontSize="9" fontFamily="JetBrains Mono, monospace">
                      NAP
                    </text>
                  </g>
                )}

                {/* Break Marker */}
                <line
                  x1={otdrCalc.breakX}
                  x2={otdrCalc.breakX}
                  y1={otdrCalc.padT}
                  y2={otdrCalc.height - otdrCalc.padB}
                  stroke="#ef4444"
                  strokeWidth="1.5"
                />

                {/* Trace Curve */}
                <polyline
                  points={otdrCalc.polyline}
                  fill="none"
                  stroke="#34d399"
                  strokeWidth="2"
                  strokeLinejoin="round"
                />
              </svg>
            </div>

            {/* Dispatch Results Card */}
            <div className="xl:col-span-2 border border-slate-200 rounded-lg p-5 flex flex-col justify-between space-y-4">
              <div className="space-y-3">
                <div>
                  <div className="text-xs font-medium text-slate-500">Estimated Ground / Pole Distance</div>
                  <div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">
                    {otdrCalc.physicalMeters.toLocaleString()} m ({otdrCalc.physicalDistanceKm.toFixed(3)} km)
                  </div>
                </div>

                <div className="space-y-2 text-xs border-t border-slate-200 pt-3">
                  <div className="flex justify-between">
                    <span className="text-slate-600">OTDR Optical Distance</span>
                    <span className="font-mono font-semibold text-slate-900 tabular-nums">
                      {otdrCalc.opticalDistanceKm.toFixed(3)} km
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Two-Way Travel Time</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {otdrCalc.twoWayTimeUs.toFixed(2)} µs
                    </span>
                  </div>
                  <div className="flex justify-between">
                    <span className="text-slate-600">Fiber Attenuation to Fault</span>
                    <span className="font-mono text-slate-900 tabular-nums">
                      {otdrCalc.fiberOnlyLossDb.toFixed(2)} dB
                    </span>
                  </div>
                  <div className="pt-1.5 border-t border-slate-100">
                    <div className="text-slate-500 font-medium">Pinpointed Span</div>
                    <div className="text-slate-900 font-semibold mt-0.5">{otdrCalc.faultSpan}</div>
                  </div>
                </div>

                {otdrCalc.losOnts.length > 0 && (
                  <div className="pt-2 border-t border-slate-100 text-[11px]">
                    <div className="font-medium text-red-700 mb-1">
                      {otdrCalc.losOnts.length} LOS ONT{otdrCalc.losOnts.length === 1 ? '' : 's'} detected on {device.hostname}:
                    </div>
                    <div className="font-mono text-slate-600">
                      {otdrCalc.losOnts.map((o) => `${o.frame}/${o.slot}/${o.port}:${o.ontId} (${o.sn})`).join(' · ')}
                    </div>
                  </div>
                )}
              </div>

              <button
                type="button"
                onClick={() => void handleCopyDispatch()}
                className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
              >
                {copiedDispatch ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
                {copiedDispatch ? 'Copied Field Dispatch Summary' : 'Copy Splicing Crew Dispatch Info'}
              </button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
