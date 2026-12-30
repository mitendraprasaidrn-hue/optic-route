import { useMemo, useState } from 'react';
import { Check, Copy, Download, Plus, Search, Trash2 } from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { IpamBlock, IpBlockRole } from '../types/isp';
import { calculateCgnatPlan, parseCidr, reverseLookupCgnat, splitSubnet } from '../utils/ispMathEngine';
import { downloadTextFile, escapeCsvCell } from '../data/initialIspData';

interface IspIpamPlannerProps {
  devices: NetworkDevice[];
  ipBlocks: IpamBlock[];
  onAddIpBlock: (block: IpamBlock) => void;
  onDeleteIpBlock: (id: string) => void;
}

export function IspIpamPlanner({ devices, ipBlocks, onAddIpBlock, onDeleteIpBlock }: IspIpamPlannerProps) {
  const [tab, setTab] = useState<'registry' | 'subnet' | 'cgnat' | 'vlans'>('registry');

  const [newCidr, setNewCidr] = useState('');
  const [newName, setNewName] = useState('');
  const [newRole, setNewRole] = useState<IpBlockRole>('Subscriber Pool');
  const [newVlan, setNewVlan] = useState('100');
  const [newDevice, setNewDevice] = useState(devices[0]?.hostname ?? '');
  const [newAllocated, setNewAllocated] = useState('0');
  const [newNotes, setNewNotes] = useState('');

  const [calcCidr, setCalcCidr] = useState('100.64.0.0/20');
  const [splitPrefix, setSplitPrefix] = useState(24);

  const [pubPool, setPubPool] = useState('203.0.113.0/28');
  const [privPool, setPrivPool] = useState('100.64.0.0/22');
  const [portsPerSub, setPortsPerSub] = useState(1024);
  const [lookupIp, setLookupIp] = useState('203.0.113.0');
  const [lookupPort, setLookupPort] = useState('1524');
  const [copiedSnippet, setCopiedSnippet] = useState(false);

  const parsedCalc = useMemo(() => parseCidr(calcCidr), [calcCidr]);
  const splitRows = useMemo(
    () => (parsedCalc && splitPrefix > parsedCalc.prefix ? splitSubnet(calcCidr, splitPrefix, 64) : []),
    [calcCidr, parsedCalc, splitPrefix]
  );
  const cgnatResult = useMemo(() => calculateCgnatPlan(pubPool, privPool, portsPerSub), [pubPool, privPool, portsPerSub]);
  const reverseResult = useMemo(
    () => reverseLookupCgnat(lookupIp, Number(lookupPort), pubPool, privPool, portsPerSub),
    [lookupIp, lookupPort, pubPool, privPool, portsPerSub]
  );

  const vlanMap = useMemo(() => {
    const map = new Map<number, { vlanId: number; entries: { deviceHostname: string; vendor: string; name: string; type: string }[] }>();
    for (const d of devices) {
      for (const v of d.vlans) {
        const list = map.get(v.id) ?? { vlanId: v.id, entries: [] };
        list.entries.push({ deviceHostname: d.hostname, vendor: d.vendor, name: v.name, type: v.type });
        map.set(v.id, list);
      }
    }
    return Array.from(map.values()).sort((a, b) => a.vlanId - b.vlanId);
  }, [devices]);

  function handleSaveBlock(e: React.FormEvent) {
    e.preventDefault();
    const parsed = parseCidr(newCidr);
    if (!parsed || !newName.trim()) return;
    onAddIpBlock({
      id: `ipb-${Date.now()}`,
      cidr: parsed.cidr,
      name: newName.trim(),
      role: newRole,
      vlanId: newVlan.trim() ? Number(newVlan) : null,
      gateway: parsed.firstUsable,
      assignedDevice: newDevice.trim() || devices[0]?.hostname || 'Core',
      allocatedHosts: Math.max(0, Number(newAllocated) || 0),
      notes: newNotes.trim(),
    });
    setNewCidr('');
    setNewName('');
    setNewNotes('');
  }

  function handleExportCsv() {
    const header = ['CIDR', 'Name', 'Role', 'VLAN', 'Gateway', 'Device', 'Allocated', 'Notes'];
    const rows = ipBlocks.map((b) => [b.cidr, b.name, b.role, b.vlanId ?? '', b.gateway, b.assignedDevice, b.allocatedHosts, b.notes]);
    downloadTextFile('optiroute-ipam-blocks.csv', [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n'), 'text/csv;charset=utf-8');
  }

  async function handleCopyCgnat() {
    try {
      await navigator.clipboard.writeText(cgnatResult.mikrotikSnippet);
      setCopiedSnippet(true);
      setTimeout(() => setCopiedSnippet(false), 1800);
    } catch {
      // Ignore clipboard failures
    }
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div>
          <h1 className="text-2xl font-semibold tracking-tight text-slate-900">IPAM, Subnet &amp; CGNAT Planner</h1>
          <p className="text-sm text-slate-600 mt-1">Track public/private prefixes, split IPv4 subnets, calculate deterministic RFC 6598 CGNAT port blocks, and audit VLAN IDs across all devices.</p>
        </div>
        <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
          {([['registry', 'IP Block Registry'], ['subnet', 'Subnet Splitter'], ['cgnat', 'CGNAT & Abuse Lookup'], ['vlans', 'Fleet VLAN Map']] as const).map(([id, label]) => (
            <button key={id} type="button" onClick={() => setTab(id)} className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${tab === id ? 'bg-white text-slate-900 shadow-sm' : 'text-slate-600 hover:text-slate-900'}`}>{label}</button>
          ))}
        </div>
      </div>

      {tab === 'registry' && (
        <div className="grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
          <div className="xl:col-span-2 bg-white border border-slate-200 rounded-lg overflow-hidden">
            <div className="px-5 py-3.5 border-b border-slate-200 flex items-center justify-between">
              <h2 className="text-sm font-semibold text-slate-900">Allocated Prefixes ({ipBlocks.length})</h2>
              <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md cursor-pointer"><Download className="w-3.5 h-3.5" />Export CSV</button>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead><tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium"><th className="py-2.5 px-4">Prefix / CIDR</th><th className="py-2.5 px-3">Role / Device</th><th className="py-2.5 px-3">Gateway / VLAN</th><th className="py-2.5 px-3 text-right">Utilization</th><th className="py-2.5 px-4 text-right">Remove</th></tr></thead>
                <tbody className="divide-y divide-slate-100">
                  {ipBlocks.map((b) => {
                    const p = parseCidr(b.cidr);
                    const total = p?.usableHosts ?? 0;
                    const pct = total > 0 ? Math.min(100, Math.round((b.allocatedHosts / total) * 100)) : 0;
                    return (
                      <tr key={b.id} className="hover:bg-slate-50">
                        <td className="py-3 px-4"><div className="font-mono font-semibold text-slate-900 tabular-nums">{b.cidr}</div><div className="text-[11px] text-slate-500 mt-0.5">{b.name}</div></td>
                        <td className="py-3 px-3"><div className="text-slate-900 font-medium">{b.role}</div><div className="text-[11px] font-mono text-slate-500 mt-0.5">{b.assignedDevice}</div></td>
                        <td className="py-3 px-3 font-mono text-slate-700 tabular-nums"><div>{b.gateway}</div><div className="text-[11px] text-slate-500 mt-0.5">{b.vlanId !== null ? `VLAN ${b.vlanId}` : 'Routed / No VLAN'}</div></td>
                        <td className="py-3 px-3 text-right font-mono tabular-nums"><div className="text-slate-900 font-medium">{pct}%</div><div className="text-[11px] text-slate-500">{b.allocatedHosts.toLocaleString()} / {total.toLocaleString()}</div></td>
                        <td className="py-3 px-4 text-right"><button type="button" onClick={() => onDeleteIpBlock(b.id)} className="text-slate-400 hover:text-red-700 cursor-pointer" aria-label={`Delete ${b.cidr}`}><Trash2 className="w-3.5 h-3.5" /></button></td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          <form onSubmit={handleSaveBlock} className="bg-white border border-slate-200 rounded-lg p-5 space-y-3 text-xs">
            <h3 className="text-sm font-semibold text-slate-900">Register IPv4 Prefix</h3>
            <label className="block space-y-1"><span className="text-slate-600 font-medium">CIDR Block *</span><input required value={newCidr} onChange={(e) => setNewCidr(e.target.value)} placeholder="e.g., 100.64.16.0/22" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            <label className="block space-y-1"><span className="text-slate-600 font-medium">Description / Name *</span><input required value={newName} onChange={(e) => setNewName(e.target.value)} placeholder="e.g., POP-South PPPoE Pool" className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1"><span className="text-slate-600 font-medium">Role</span><select value={newRole} onChange={(e) => setNewRole(e.target.value as IpBlockRole)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option>Public IPv4</option><option>CGNAT Pool</option><option>Subscriber Pool</option><option>Management</option><option>P2P Transit</option><option>Loopback</option></select></label>
              <label className="block space-y-1"><span className="text-slate-600 font-medium">VLAN ID</span><input value={newVlan} onChange={(e) => setNewVlan(e.target.value)} placeholder="Optional" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <label className="block space-y-1"><span className="text-slate-600 font-medium">Assigned Router</span><input value={newDevice} onChange={(e) => setNewDevice(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="block space-y-1"><span className="text-slate-600 font-medium">Used IPs</span><input type="number" value={newAllocated} onChange={(e) => setNewAllocated(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            </div>
            <label className="block space-y-1"><span className="text-slate-600 font-medium">Notes</span><input value={newNotes} onChange={(e) => setNewNotes(e.target.value)} placeholder="Optional routing or BGP notes" className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
            <button type="submit" className="w-full inline-flex items-center justify-center gap-1.5 py-2 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer"><Plus className="w-3.5 h-3.5" />Add Prefix to Registry</button>
          </form>
        </div>
      )}

      {tab === 'subnet' && (
        <div className="space-y-5">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 items-end text-xs">
              <label className="space-y-1 sm:col-span-2"><span className="text-slate-600 font-medium">IPv4 Block (CIDR)</span><input value={calcCidr} onChange={(e) => setCalcCidr(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono text-sm" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Split Into Subnet Size</span><select value={splitPrefix} onChange={(e) => setSplitPrefix(Number(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono text-sm">{[21, 22, 23, 24, 25, 26, 27, 28, 29, 30, 31].map((p) => <option key={p} value={p} disabled={!!parsedCalc && p <= parsedCalc.prefix}>/{p} ({p === 31 ? 2 : p === 30 ? 2 : Math.max(0, Math.pow(2, 32 - p) - 2)} usable hosts)</option>)}</select></label>
            </div>
            {parsedCalc ? (
              <div className="grid grid-cols-2 md:grid-cols-4 border border-slate-200 rounded-md divide-y md:divide-y-0 md:divide-x divide-slate-200 text-xs">
                <div className="p-3.5"><div className="text-slate-500">Network / Broadcast</div><div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">{parsedCalc.network}</div><div className="font-mono text-slate-500 tabular-nums">{parsedCalc.broadcast}</div></div>
                <div className="p-3.5"><div className="text-slate-500">Usable Range</div><div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">{parsedCalc.firstUsable}</div><div className="font-mono text-slate-500 tabular-nums">{parsedCalc.lastUsable}</div></div>
                <div className="p-3.5"><div className="text-slate-500">Mask / Wildcard</div><div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">{parsedCalc.netmask}</div><div className="font-mono text-slate-500 tabular-nums">{parsedCalc.wildcard}</div></div>
                <div className="p-3.5"><div className="text-slate-500">Usable / Classification</div><div className="font-mono font-semibold text-slate-900 mt-1 tabular-nums">{parsedCalc.usableHosts.toLocaleString()} hosts</div><div className="text-slate-600">{parsedCalc.rfcType}</div></div>
              </div>
            ) : (
              <p className="text-xs text-red-700">Enter a valid IPv4 CIDR block (example: 103.42.10.0/22).</p>
            )}
          </div>
          {splitRows.length > 0 && (
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-5 py-3 border-b border-slate-200 text-xs font-semibold text-slate-900">Child Subnets (showing up to {splitRows.length} /{splitPrefix} networks)</div>
              <div className="overflow-x-auto max-h-96 console-scroll">
                <table className="w-full text-left border-collapse text-xs font-mono tabular-nums">
                  <thead className="sticky top-0 bg-slate-50 border-b border-slate-200 text-slate-600 font-sans font-medium"><tr><th className="py-2 px-4">#</th><th className="py-2 px-3">Subnet CIDR</th><th className="py-2 px-3">First Usable</th><th className="py-2 px-3">Last Usable</th><th className="py-2 px-3">Broadcast</th><th className="py-2 px-4 text-right">Action</th></tr></thead>
                  <tbody className="divide-y divide-slate-100">
                    {splitRows.map((row, idx) => (
                      <tr key={row.cidr} className="hover:bg-slate-50">
                        <td className="py-2 px-4 text-slate-500">{idx + 1}</td>
                        <td className="py-2 px-3 font-semibold text-slate-900">{row.cidr}</td>
                        <td className="py-2 px-3 text-slate-700">{row.firstUsable}</td>
                        <td className="py-2 px-3 text-slate-700">{row.lastUsable}</td>
                        <td className="py-2 px-3 text-slate-500">{row.broadcast}</td>
                        <td className="py-2 px-4 text-right font-sans"><button type="button" onClick={() => { onAddIpBlock({ id: `ipb-${Date.now()}-${idx}`, cidr: row.cidr, name: `Split subnet from ${calcCidr}`, role: 'Subscriber Pool', vlanId: null, gateway: row.firstUsable, assignedDevice: devices[0]?.hostname ?? 'Core', allocatedHosts: 0, notes: 'Created via Subnet Splitter' }); setTab('registry'); }} className="text-[11px] font-medium text-red-700 hover:text-red-900 cursor-pointer">Save to IPAM</button></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </div>
          )}
        </div>
      )}

      {tab === 'cgnat' && (
        <div className="space-y-6">
          <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
              <label className="space-y-1"><span className="text-slate-600 font-medium">Public IPv4 Pool</span><input value={pubPool} onChange={(e) => setPubPool(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Private CGNAT Pool (RFC 6598)</span><input value={privPool} onChange={(e) => setPrivPool(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              <label className="space-y-1"><span className="text-slate-600 font-medium">Ports per Subscriber</span><select value={portsPerSub} onChange={(e) => setPortsPerSub(Number(e.target.value))} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white font-mono"><option value={512}>512 ports/sub</option><option value={1024}>1024 ports/sub (standard)</option><option value={2048}>2048 ports/sub</option><option value={4096}>4096 ports/sub</option></select></label>
            </div>
            {cgnatResult.valid && (
              <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 rounded-md divide-y lg:divide-y-0 lg:divide-x divide-slate-200 text-xs">
                <div className="p-3.5"><div className="text-slate-500">Subs per Public IP</div><div className="text-lg font-mono font-semibold text-slate-900 mt-1 tabular-nums">1:{cgnatResult.subsPerPublicIp}</div></div>
                <div className="p-3.5"><div className="text-slate-500">Public Pool Capacity</div><div className="text-lg font-mono font-semibold text-slate-900 mt-1 tabular-nums">{cgnatResult.totalPublicCapacity.toLocaleString()} subs</div></div>
                <div className="p-3.5"><div className="text-slate-500">Private Pool Subscribers</div><div className="text-lg font-mono font-semibold text-slate-900 mt-1 tabular-nums">{cgnatResult.totalPrivateAddresses.toLocaleString()}</div></div>
                <div className="p-3.5"><div className="text-slate-500">Public IPs Needed</div><div className="text-lg font-mono font-semibold text-slate-900 mt-1 tabular-nums">{cgnatResult.requiredPublicIpsForPrivate} IPs</div></div>
              </div>
            )}
          </div>
          <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-start">
            <div className="bg-white border border-slate-200 rounded-lg p-5 space-y-4">
              <div><h3 className="text-sm font-semibold text-slate-900">Abuse / Law-Enforcement Reverse Lookup</h3><p className="text-xs text-slate-500 mt-0.5">Trace a translated public IP and source port back to the exact private subscriber IP block.</p></div>
              <div className="grid grid-cols-2 gap-3 text-xs">
                <label className="space-y-1"><span className="text-slate-600 font-medium">Public IP</span><input value={lookupIp} onChange={(e) => setLookupIp(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
                <label className="space-y-1"><span className="text-slate-600 font-medium">Source Port</span><input type="number" value={lookupPort} onChange={(e) => setLookupPort(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
              </div>
              <div className="p-3.5 rounded-md border border-slate-200 bg-slate-50 text-xs">
                {reverseResult.found ? (
                  <div className="space-y-1"><div className="flex items-center gap-1.5 text-emerald-700 font-semibold"><Search className="w-3.5 h-3.5" />{reverseResult.message}</div><div className="font-mono text-slate-900 text-sm">Private IP: <strong>{reverseResult.privateIp}</strong></div><div className="font-mono text-slate-600">Allocated Port Block: {reverseResult.portRange} (Slot #{reverseResult.slot})</div></div>
                ) : (
                  <div className="text-red-700 font-medium">{reverseResult.message}</div>
                )}
              </div>
            </div>
            <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
              <div className="px-4 py-3 border-b border-slate-200 flex items-center justify-between">
                <span className="text-xs font-semibold text-slate-900">Sample Deterministic CGNAT Script</span>
                <button type="button" onClick={() => void handleCopyCgnat()} className="inline-flex items-center gap-1 text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer">{copiedSnippet ? <Check className="w-3.5 h-3.5 text-emerald-700" /> : <Copy className="w-3.5 h-3.5" />}{copiedSnippet ? 'Copied' : 'Copy'}</button>
              </div>
              <pre className="p-4 bg-slate-950 text-slate-100 font-mono text-[11px] leading-relaxed overflow-x-auto">{cgnatResult.mikrotikSnippet}</pre>
            </div>
          </div>
        </div>
      )}

      {tab === 'vlans' && (
        <div className="bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="px-5 py-4 border-b border-slate-200"><h2 className="text-sm font-semibold text-slate-900">Cross-Fleet VLAN Allocation Audit</h2><p className="text-xs text-slate-500 mt-0.5">Every VLAN configured across all connected OLTs, switches, and BNGs sorted by ID.</p></div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead><tr className="bg-slate-50 border-b border-slate-200 text-slate-600 font-medium"><th className="py-2.5 px-4">VLAN ID</th><th className="py-2.5 px-3">Configured On</th><th className="py-2.5 px-4 text-right">Audit Check</th></tr></thead>
              <tbody className="divide-y divide-slate-100">
                {vlanMap.map((row) => {
                  const uniqueNames = new Set(row.entries.map((e) => e.name.toLowerCase()));
                  return (
                    <tr key={row.vlanId} className="hover:bg-slate-50">
                      <td className="py-3 px-4 font-mono font-semibold text-slate-900 tabular-nums">VLAN {row.vlanId}</td>
                      <td className="py-3 px-3 text-slate-700"><div className="flex flex-wrap gap-x-4 gap-y-1">{row.entries.map((e, i) => <span key={`${e.deviceHostname}-${i}`} className="font-mono text-[11px]">{e.deviceHostname} ({e.name})</span>)}</div></td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">{uniqueNames.size > 1 ? <span className="text-amber-700 font-medium">Different Names</span> : <span className="text-emerald-700 font-medium">Consistent</span>}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </div>
  );
}
