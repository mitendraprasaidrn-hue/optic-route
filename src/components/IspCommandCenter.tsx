import { useMemo } from 'react';
import {
  AlertTriangle,
  ArrowUpRight,
  Calculator,
  Network,
  Save,
  ShieldAlert,
  Ticket,
  Users,
} from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { IspSuiteState } from '../types/isp';

interface IspCommandCenterProps {
  devices: NetworkDevice[];
  activeDeviceId: string;
  ispState: IspSuiteState;
  onSelectDevice: (deviceId: string) => void;
  onNavigateTab: (tab: string) => void;
  onCreateTicketFromOnt: (device: NetworkDevice, ontLabel: string, detail: string) => void;
  onSaveAllUnsaved: () => void;
}

export function IspCommandCenter({
  devices,
  activeDeviceId,
  ispState,
  onSelectDevice,
  onNavigateTab,
  onCreateTicketFromOnt,
  onSaveAllUnsaved,
}: IspCommandCenterProps) {
  const fleetStats = useMemo(() => {
    let totalOnts = 0;
    let onlineOnts = 0;
    let offlineOnts = 0;
    let losOnts = 0;
    let totalVlans = 0;
    let totalUnsaved = 0;
    let totalBngSubs = 0;

    const opticalAlerts: {
      device: NetworkDevice;
      ontId: string;
      sn: string;
      fsp: string;
      customer: string;
      status: string;
      rxPowerDbm: number | null;
      severity: 'Critical' | 'Warning';
      reason: string;
    }[] = [];

    for (const dev of devices) {
      totalVlans += dev.vlans.length;
      totalUnsaved += dev.unsavedChanges;
      for (const b of dev.bngServices) {
        if (b.enabled) totalBngSubs += b.activeSubscribers;
      }
      for (const ont of dev.onts) {
        totalOnts += 1;
        const fsp = `${ont.frame}/${ont.slot}/${ont.port}:${ont.ontId}`;
        if (ont.status === 'Online') onlineOnts += 1;
        else if (ont.status === 'LOS') losOnts += 1;
        else offlineOnts += 1;

        if (ont.status === 'LOS') {
          opticalAlerts.push({
            device: dev,
            ontId: ont.id,
            sn: ont.sn,
            fsp,
            customer: ont.description || ont.clientRouter?.customerName || 'Unnamed ONT',
            status: 'LOS',
            rxPowerDbm: ont.rxPowerDbm,
            severity: 'Critical',
            reason: 'Loss of Signal — check drop fiber or splitter port',
          });
        } else if (ont.rxPowerDbm !== null && ont.rxPowerDbm <= -25) {
          opticalAlerts.push({
            device: dev,
            ontId: ont.id,
            sn: ont.sn,
            fsp,
            customer: ont.description || ont.clientRouter?.customerName || 'Unnamed ONT',
            status: ont.status,
            rxPowerDbm: ont.rxPowerDbm,
            severity: ont.rxPowerDbm <= -27 ? 'Critical' : 'Warning',
            reason: ont.rxPowerDbm <= -27 ? 'Severe optical attenuation (<= -27 dBm)' : 'Low optical margin (<= -25 dBm)',
          });
        }
      }
    }

    opticalAlerts.sort((a, b) => {
      if (a.severity !== b.severity) return a.severity === 'Critical' ? -1 : 1;
      return (a.rxPowerDbm ?? -99) - (b.rxPowerDbm ?? -99);
    });

    return {
      totalOnts,
      onlineOnts,
      offlineOnts,
      losOnts,
      totalVlans,
      totalUnsaved,
      totalBngSubs,
      opticalAlerts,
    };
  }, [devices]);

  const billingStats = useMemo(() => {
    let active = 0;
    let dueSoon = 0;
    let suspended = 0;
    let monthlyRevenue = 0;
    for (const s of ispState.subscribers) {
      if (s.status === 'Active') {
        active += 1;
        monthlyRevenue += s.monthlyFee;
      } else if (s.status === 'Due Soon') {
        dueSoon += 1;
        monthlyRevenue += s.monthlyFee;
      } else {
        suspended += 1;
      }
    }
    return { active, dueSoon, suspended, monthlyRevenue };
  }, [ispState.subscribers]);

  const ticketStats = useMemo(() => {
    const open = ispState.tickets.filter((t) => t.status !== 'Resolved');
    const critical = open.filter((t) => t.severity === 'Critical');
    return { openCount: open.length, criticalCount: critical.length };
  }, [ispState.tickets]);

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">
            ISP Operations Command Center
          </h1>
          <p className="text-sm text-slate-600 mt-1">
            {ispState.ispName} · Unified fleet health, optical watchlist, subscriber billing snapshot, and active incident tracking.
          </p>
        </div>
        <div className="flex items-center gap-2.5 shrink-0">
          {fleetStats.totalUnsaved > 0 && (
            <button
              type="button"
              onClick={onSaveAllUnsaved}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-amber-900 bg-amber-50 hover:bg-amber-100 border border-amber-200 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
            >
              <Save className="w-3.5 h-3.5" />
              Save All Unsaved ({fleetStats.totalUnsaved})
            </button>
          )}
          <button
            type="button"
            onClick={() => onNavigateTab('firewall')}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-800 bg-white hover:bg-slate-50 border border-slate-300 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <ShieldAlert className="w-3.5 h-3.5" />
            Firewall Scripts
          </button>
          <button
            type="button"
            onClick={() => onNavigateTab('subscribers')}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            <Users className="w-3.5 h-3.5" />
            Manage Subscribers
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Connected Fleet</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {devices.length} Devices
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            {devices.filter((d) => d.type === 'olt').length} OLT · {devices.filter((d) => d.type === 'bng').length} BNG · {devices.filter((d) => d.type === 'switch').length} Switch
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">FTTH ONT Fleet</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {fleetStats.onlineOnts} / {fleetStats.totalOnts} Online
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            {fleetStats.losOnts} LOS · {fleetStats.offlineOnts} Offline · {fleetStats.opticalAlerts.length} Signal Alerts
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">CRM Subscribers &amp; MRR</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {ispState.currency} {billingStats.monthlyRevenue.toLocaleString()}
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            {billingStats.active} Active · {billingStats.dueSoon} Due Soon · {billingStats.suspended} Suspended
          </div>
        </div>
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Open Fault Tickets</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {ticketStats.openCount} Open
          </div>
          <div className="mt-1 text-xs text-slate-600 tabular-nums">
            {ticketStats.criticalCount} Critical · {fleetStats.totalBngSubs.toLocaleString()} BNG Sessions
          </div>
        </div>
      </div>

      <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
        <section className="xl:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">Network Device Fleet</h2>
              <p className="text-xs text-slate-500 mt-0.5">All OLTs, BNG/NAT routers, and aggregation switches across your POPs.</p>
            </div>
            <span className="text-xs font-mono text-slate-500 tabular-nums">{fleetStats.totalVlans} total VLAN records</span>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-medium">
                  <th className="py-2.5 px-4">Device / Hostname</th>
                  <th className="py-2.5 px-3">Vendor / Role</th>
                  <th className="py-2.5 px-3">Management IP</th>
                  <th className="py-2.5 px-3 text-right">Load</th>
                  <th className="py-2.5 px-3 text-right">State</th>
                  <th className="py-2.5 px-4 text-right">Action</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {devices.map((dev) => {
                  const isActive = dev.id === activeDeviceId;
                  const loadLabel =
                    dev.type === 'olt'
                      ? `${dev.onts.length} ONTs`
                      : dev.type === 'bng'
                        ? `${dev.bngServices.reduce((acc, b) => acc + b.activeSubscribers, 0)} Subs`
                        : `${dev.switchPorts.filter((p) => p.linkUp).length}/${dev.switchPorts.length} Ports`;
                  return (
                    <tr key={dev.id} className={`hover:bg-slate-50 transition-colors ${isActive ? 'bg-slate-50/80' : ''}`}>
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{dev.name}</div>
                        <div className="text-[11px] font-mono text-slate-500 mt-0.5">{dev.hostname} · {dev.model}</div>
                      </td>
                      <td className="py-3 px-3 text-slate-700 whitespace-nowrap">{dev.vendor} · {dev.type.toUpperCase()}</td>
                      <td className="py-3 px-3 font-mono text-slate-700 whitespace-nowrap tabular-nums">{dev.ipAddress}:{dev.port}</td>
                      <td className="py-3 px-3 text-right font-mono text-slate-700 whitespace-nowrap tabular-nums">{loadLabel}</td>
                      <td className="py-3 px-3 text-right whitespace-nowrap">
                        {dev.unsavedChanges > 0 ? (
                          <span className="text-amber-700 font-medium tabular-nums">{dev.unsavedChanges} Unsaved</span>
                        ) : (
                          <span className="text-emerald-700 font-medium">Saved</span>
                        )}
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <button
                          type="button"
                          onClick={() => {
                            onSelectDevice(dev.id);
                            onNavigateTab(dev.type === 'olt' ? 'onts' : dev.type === 'bng' ? 'bng' : 'ports');
                          }}
                          className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer"
                        >
                          {isActive ? 'Manage' : 'Open'}
                          <ArrowUpRight className="w-3.5 h-3.5" />
                        </button>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </section>

        <section className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">Optical Signal Watchlist</h2>
            <p className="text-xs text-slate-500 mt-0.5">Automatic scan of LOS and weak RX power (&le; -25 dBm) across all OLTs.</p>
          </div>
          {fleetStats.opticalAlerts.length === 0 ? (
            <div className="p-6 text-center text-sm text-slate-500">All monitored ONTs are operating within healthy optical power margins.</div>
          ) : (
            <div className="divide-y divide-slate-100">
              {fleetStats.opticalAlerts.slice(0, 6).map((alert) => (
                <div key={`${alert.device.id}-${alert.ontId}`} className="p-4 space-y-1.5">
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0">
                      <div className="text-xs font-semibold text-slate-900 truncate">{alert.customer}</div>
                      <div className="text-[11px] font-mono text-slate-500 mt-0.5">{alert.device.hostname} · {alert.fsp} · {alert.sn}</div>
                    </div>
                    <span className={`text-xs font-mono font-semibold whitespace-nowrap tabular-nums ${alert.severity === 'Critical' ? 'text-red-700' : 'text-amber-700'}`}>
                      {alert.status === 'LOS' ? 'LOS' : `${alert.rxPowerDbm?.toFixed(2)} dBm`}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-600">{alert.reason}</p>
                  <div className="flex items-center gap-3 pt-1">
                    <button type="button" onClick={() => { onSelectDevice(alert.device.id); onNavigateTab('onts'); }} className="text-[11px] font-medium text-slate-800 hover:text-slate-950 underline cursor-pointer">Inspect ONT</button>
                    <button type="button" onClick={() => onCreateTicketFromOnt(alert.device, `${alert.fsp} (${alert.sn})`, `${alert.customer}: ${alert.reason}`)} className="text-[11px] font-medium text-red-700 hover:text-red-900 underline cursor-pointer">Open Fault Ticket</button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </section>
      </div>

      <section className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-lg bg-white divide-y sm:divide-y-0 sm:divide-x divide-slate-200">
        <button type="button" onClick={() => onNavigateTab('subscribers')} className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer group">
          <Users className="w-5 h-5 text-slate-700 group-hover:text-red-700 transition-colors" />
          <div className="mt-3 text-sm font-semibold text-slate-900">Subscribers &amp; Billing</div>
          <p className="mt-1 text-xs text-slate-600">Manage packages, invoices, renewals, and export RADIUS or PPPoE secrets for any brand.</p>
        </button>
        <button type="button" onClick={() => onNavigateTab('ipam')} className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer group">
          <Network className="w-5 h-5 text-slate-700 group-hover:text-red-700 transition-colors" />
          <div className="mt-3 text-sm font-semibold text-slate-900">IPAM &amp; CGNAT Planner</div>
          <p className="mt-1 text-xs text-slate-600">IPv4 CIDR splitter, VLAN conflict map, RFC 6598 port allocation, and abuse reverse lookup.</p>
        </button>
        <button type="button" onClick={() => onNavigateTab('tools')} className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer group">
          <Calculator className="w-5 h-5 text-slate-700 group-hover:text-red-700 transition-colors" />
          <div className="mt-3 text-sm font-semibold text-slate-900">Optical &amp; OTDR Calculators</div>
          <p className="mt-1 text-xs text-slate-600">GPON/XGS-PON power budget, OTDR break distance finder, and multi-vendor troubleshooting CLI.</p>
        </button>
        <button type="button" onClick={() => onNavigateTab('tickets')} className="p-5 text-left hover:bg-slate-50 transition-colors cursor-pointer group">
          {ticketStats.criticalCount > 0 ? <AlertTriangle className="w-5 h-5 text-red-700" /> : <Ticket className="w-5 h-5 text-slate-700 group-hover:text-red-700 transition-colors" />}
          <div className="mt-3 text-sm font-semibold text-slate-900">Fault Tickets &amp; Shift Log</div>
          <p className="mt-1 text-xs text-slate-600">Track fiber cuts, DDoS mitigations, field dispatches, and printable shift handover reports.</p>
        </button>
      </section>
    </div>
  );
}
