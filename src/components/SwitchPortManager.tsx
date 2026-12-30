import { useEffect, useState } from 'react';
import { Check, Search } from 'lucide-react';
import { NetworkDevice, SwitchPort } from '../types/network';
import { buildSwitchPortCli } from '../utils/cliEngine';

interface SwitchPortManagerProps {
  device: NetworkDevice;
  initialPortName?: string | null;
  onUpdatePort: (updatedPort: SwitchPort, cliCommands: string[]) => void;
}

export function SwitchPortManager({
  device,
  initialPortName,
  onUpdatePort,
}: SwitchPortManagerProps) {
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<'ALL' | 'GE' | 'XGE'>('ALL');
  const [editingPort, setEditingPort] = useState<SwitchPort | null>(() => {
    if (initialPortName) {
      return device.switchPorts.find((p) => p.name === initialPortName) ?? device.switchPorts[0] ?? null;
    }
    return device.switchPorts[0] ?? null;
  });

  useEffect(() => {
    if (initialPortName) {
      const found = device.switchPorts.find((p) => p.name === initialPortName);
      if (found) setEditingPort(found);
    }
  }, [initialPortName, device.switchPorts]);

  const filteredPorts = device.switchPorts.filter((p) => {
    if (groupFilter !== 'ALL' && p.slotGroup !== groupFilter) return false;
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      p.shortName.toLowerCase().includes(q) ||
      p.name.toLowerCase().includes(q) ||
      p.description.toLowerCase().includes(q) ||
      p.linkType.includes(q)
    );
  });

  const cliPreview = editingPort ? buildSwitchPortCli(device, editingPort) : [];

  function toggleAllowedVlan(vlanId: number) {
    if (!editingPort) return;
    const exists = editingPort.allowedVlans.includes(vlanId);
    const nextVlans = exists
      ? editingPort.allowedVlans.filter((v) => v !== vlanId)
      : [...editingPort.allowedVlans, vlanId].sort((a, b) => a - b);
    setEditingPort({ ...editingPort, allowedVlans: nextVlans });
  }

  function handleSavePort(e: React.FormEvent) {
    e.preventDefault();
    if (!editingPort) return;
    const syncedPort: SwitchPort = {
      ...editingPort,
      linkUp: editingPort.adminUp ? editingPort.linkUp : false,
      allowedVlans:
        editingPort.linkType === 'access'
          ? [editingPort.pvid]
          : editingPort.allowedVlans,
    };
    onUpdatePort(syncedPort, buildSwitchPortCli(device, syncedPort));
  }

  return (
    <div className="space-y-8">
      {/* Selected Interface Editor + Live VRP CLI Preview */}
      {editingPort && (
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-base font-semibold text-slate-900 font-mono">
                Configure {editingPort.name}
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Adjust switchport VLAN mode, PVID, admin state, and PoE; {device.vendor} CLI updates live
              </p>
            </div>
            <div className="text-xs font-mono text-slate-600">
              Current Link: {editingPort.linkUp ? 'Up' : 'Down'} · {editingPort.speed}
            </div>
          </div>

          <form onSubmit={handleSavePort} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
            <div className="lg:col-span-7 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Link Type
                  </label>
                  <select
                    value={editingPort.linkType}
                    onChange={(e) =>
                      setEditingPort({
                        ...editingPort,
                        linkType: e.target.value as SwitchPort['linkType'],
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="access">access (Untagged)</option>
                    <option value="trunk">trunk (802.1Q Tagged)</option>
                    <option value="hybrid">hybrid (Mixed)</option>
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Default / PVID VLAN
                  </label>
                  <select
                    value={editingPort.pvid}
                    onChange={(e) =>
                      setEditingPort({
                        ...editingPort,
                        pvid: Number(e.target.value),
                      })
                    }
                    className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md bg-white"
                  >
                    <option value={1}>VLAN 1 (Default)</option>
                    {device.vlans.map((v) => (
                      <option key={v.id} value={v.id}>
                        VLAN {v.id} ({v.name})
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Admin State
                  </label>
                  <select
                    value={editingPort.adminUp ? 'up' : 'down'}
                    onChange={(e) =>
                      setEditingPort({
                        ...editingPort,
                        adminUp: e.target.value === 'up',
                      })
                    }
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                  >
                    <option value="up">Enabled (undo shutdown)</option>
                    <option value="down">Shutdown</option>
                  </select>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Interface Description
                </label>
                <input
                  type="text"
                  value={editingPort.description}
                  onChange={(e) =>
                    setEditingPort({ ...editingPort, description: e.target.value })
                  }
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                />
              </div>

              {editingPort.linkType !== 'access' && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Allowed Tagged VLANs
                  </label>
                  <div className="flex flex-wrap gap-2">
                    {device.vlans.map((v) => {
                      const active = editingPort.allowedVlans.includes(v.id);
                      return (
                        <button
                          key={v.id}
                          type="button"
                          onClick={() => toggleAllowedVlan(v.id)}
                          className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors cursor-pointer ${
                            active
                              ? 'bg-slate-900 text-white border-slate-900'
                              : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                          }`}
                        >
                          VLAN {v.id}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}

              <div className="flex flex-wrap items-center gap-6 pt-1">
                <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={editingPort.stpEdge}
                    onChange={(e) =>
                      setEditingPort({ ...editingPort, stpEdge: e.target.checked })
                    }
                    className="rounded border-slate-300 text-red-700 focus:ring-red-600"
                  />
                  STP Edged-Port Enable
                </label>

                {editingPort.slotGroup === 'GE' && (
                  <label className="inline-flex items-center gap-2 text-xs font-medium text-slate-700 cursor-pointer">
                    <input
                      type="checkbox"
                      checked={editingPort.poeEnabled}
                      onChange={(e) =>
                        setEditingPort({ ...editingPort, poeEnabled: e.target.checked })
                      }
                      className="rounded border-slate-300 text-red-700 focus:ring-red-600"
                    />
                    PoE Power Delivery
                  </label>
                )}
              </div>

              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Check className="w-3.5 h-3.5" />
                Apply Port Config &amp; Push CLI
              </button>
            </div>

            <div className="lg:col-span-5 bg-slate-950 rounded-md p-4 border border-slate-800">
              <div className="text-xs font-medium text-slate-400 mb-2.5">
                Generated {device.vendor} Switch CLI ({device.cliDialect})
              </div>
              <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre-wrap">
                {cliPreview.join('\n')}
              </pre>
            </div>
          </form>
        </section>
      )}

      {/* Switch Interfaces Table */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-base font-semibold text-slate-900">
              Switch Interfaces ({filteredPorts.length})
            </h2>
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-md">
              {(['ALL', 'GE', 'XGE'] as const).map((grp) => (
                <button
                  key={grp}
                  type="button"
                  onClick={() => setGroupFilter(grp)}
                  className={`px-2.5 py-1 text-xs font-medium rounded transition-colors cursor-pointer ${
                    groupFilter === grp
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {grp === 'ALL' ? 'All Ports' : grp === 'GE' ? '1G RJ45' : '10G SFP+'}
                </button>
              ))}
            </div>
          </div>

          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Filter port or description..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-medium">
                <th className="py-3 px-6">Interface</th>
                <th className="py-3 px-4">Admin / Link</th>
                <th className="py-3 px-4">Mode</th>
                <th className="py-3 px-4 text-right">PVID</th>
                <th className="py-3 px-4">Allowed VLANs</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200">
              {filteredPorts.map((port) => {
                const isSelected = editingPort?.name === port.name;
                return (
                  <tr
                    key={port.name}
                    className={isSelected ? 'bg-red-50/50' : 'hover:bg-slate-50/70'}
                  >
                    <td className="py-3 px-6 font-mono font-semibold text-slate-900 whitespace-nowrap">
                      {port.shortName}
                    </td>
                    <td className="py-3 px-4 whitespace-nowrap">
                      <span
                        className={
                          !port.adminUp
                            ? 'text-red-700 font-medium'
                            : port.linkUp
                              ? 'text-emerald-700 font-medium'
                              : 'text-slate-500'
                        }
                      >
                        {!port.adminUp ? 'Shutdown' : port.linkUp ? `Up (${port.speed})` : 'Down'}
                      </span>
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-700">{port.linkType}</td>
                    <td className="py-3 px-4 text-right font-mono tabular-nums text-slate-900">
                      {port.pvid}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-600">
                      {port.allowedVlans.join(', ')}
                    </td>
                    <td className="py-3 px-4 text-slate-600 max-w-xs truncate">
                      {port.description || '--'}
                    </td>
                    <td className="py-3 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => setEditingPort(port)}
                        className="text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer"
                      >
                        Configure
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
