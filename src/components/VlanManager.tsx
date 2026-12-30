import { useState } from 'react';
import { Plus, Search, Trash2 } from 'lucide-react';
import { NetworkDevice, VlanEntry } from '../types/network';
import { buildVlanCreateCli, buildVlanDeleteCli } from '../utils/cliEngine';

interface VlanManagerProps {
  device: NetworkDevice;
  onCreateVlan: (vlan: VlanEntry, cliCommands: string[]) => void;
  onDeleteVlan: (vlanId: number, cliCommands: string[]) => void;
  onTogglePortBinding: (
    vlanId: number,
    portName: string,
    mode: 'tagged' | 'untagged'
  ) => void;
}

export function VlanManager({
  device,
  onCreateVlan,
  onDeleteVlan,
  onTogglePortBinding,
}: VlanManagerProps) {
  const [search, setSearch] = useState('');
  const [vlanId, setVlanId] = useState('400');
  const [vlanName, setVlanName] = useState('VOIP_ACCESS');
  const [vlanType, setVlanType] = useState<VlanEntry['type']>(
    device.type === 'olt' ? 'smart' : 'common'
  );
  const [description, setDescription] = useState('Voice & SIP subscriber service');
  const [selectedUplinks, setSelectedUplinks] = useState<string[]>(
    device.type === 'olt' ? ['0/9/0'] : ['XGE0/0/1']
  );
  const [error, setError] = useState('');

  const availableUplinks =
    device.type === 'olt'
      ? device.cliDialect === 'zte-olt'
        ? ['1/3/1', '1/3/2', '1/3/3', '1/3/4']
        : ['0/9/0', '0/9/1', '0/9/2', '0/9/3']
      : device.switchPorts
          .filter((p) => p.slotGroup === 'XGE' || p.linkType === 'trunk')
          .map((p) => p.shortName);

  const previewVlan: VlanEntry = {
    id: Number(vlanId) || 100,
    name: vlanName.trim() || `VLAN_${vlanId || 100}`,
    type: device.type === 'olt' ? vlanType : 'common',
    description: description.trim(),
    taggedPorts: selectedUplinks,
    untaggedPorts: [],
  };

  const cliPreview = buildVlanCreateCli(device, previewVlan);

  const filteredVlans = device.vlans.filter((v) => {
    const q = search.trim().toLowerCase();
    if (!q) return true;
    return (
      String(v.id).includes(q) ||
      v.name.toLowerCase().includes(q) ||
      v.description.toLowerCase().includes(q)
    );
  });

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const numericId = Number(vlanId);
    if (!Number.isInteger(numericId) || numericId < 2 || numericId > 4094) {
      setError('VLAN ID must be an integer between 2 and 4094.');
      return;
    }
    if (device.vlans.some((v) => v.id === numericId)) {
      setError(`VLAN ${numericId} already exists on ${device.hostname}.`);
      return;
    }
    setError('');
    onCreateVlan(previewVlan, cliPreview);
    setVlanId(String(Math.min(4094, numericId + 10)));
    setVlanName(`VLAN_${numericId + 10}`);
    setDescription('');
  }

  function handleDelete(v: VlanEntry) {
    onDeleteVlan(v.id, buildVlanDeleteCli(device, v));
  }

  function toggleUplinkSelection(port: string) {
    setSelectedUplinks((prev) =>
      prev.includes(port) ? prev.filter((p) => p !== port) : [...prev, port]
    );
  }

  return (
    <div className="space-y-8">
      {/* Create VLAN Form + Live Huawei CLI Preview */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Create VLAN &amp; Uplink Tagging
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Configure VLAN parameters in the GUI. Equivalent {device.vendor} CLI commands are generated live and executed upon submission.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  VLAN ID (2–4094)
                </label>
                <input
                  type="number"
                  min={2}
                  max={4094}
                  value={vlanId}
                  onChange={(e) => setVlanId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  VLAN Name
                </label>
                <input
                  type="text"
                  value={vlanName}
                  onChange={(e) => setVlanName(e.target.value)}
                  placeholder="e.g. FTTH_DATA"
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  required
                />
              </div>

              {device.type === 'olt' ? (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    OLT VLAN Type
                  </label>
                  <select
                    value={vlanType}
                    onChange={(e) => setVlanType(e.target.value as VlanEntry['type'])}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
                  >
                    <option value="smart">smart (Subscriber)</option>
                    <option value="standard">standard (Management)</option>
                    <option value="mux">mux (Isolated)</option>
                    <option value="super">super (L3 Aggregation)</option>
                  </select>
                </div>
              ) : (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Switch VLAN Mode
                  </label>
                  <input
                    type="text"
                    value="common (IEEE 802.1Q)"
                    readOnly
                    className="w-full px-3 py-2 text-sm border border-slate-200 bg-slate-50 text-slate-600 rounded-md"
                  />
                </div>
              )}
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Description
              </label>
              <input
                type="text"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Purpose or subscriber group"
                className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-700 mb-1.5">
                Bind Tagged Uplink Ports
              </label>
              <div className="flex flex-wrap gap-2">
                {availableUplinks.map((port) => {
                  const active = selectedUplinks.includes(port);
                  return (
                    <button
                      key={port}
                      type="button"
                      onClick={() => toggleUplinkSelection(port)}
                      className={`px-3 py-1.5 text-xs font-mono rounded-md border transition-colors cursor-pointer ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                      }`}
                    >
                      {port}
                    </button>
                  );
                })}
              </div>
            </div>

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <div className="pt-1">
              <button
                type="submit"
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Create VLAN &amp; Push CLI
              </button>
            </div>
          </div>

          {/* Live Huawei CLI Preview */}
          <div className="lg:col-span-5 bg-slate-950 rounded-md p-4 border border-slate-800 flex flex-col justify-between">
            <div>
              <div className="text-xs font-medium text-slate-400 mb-2.5">
                Generated {device.vendor} CLI Preview ({device.cliDialect})
              </div>
              <pre className="text-xs font-mono text-emerald-300 leading-relaxed overflow-x-auto">
                {cliPreview.join('\n')}
              </pre>
            </div>
            <div className="mt-4 pt-3 border-t border-slate-800 text-[11px] text-slate-400">
              Target: {device.hostname} ({device.ipAddress})
            </div>
          </div>
        </form>
      </section>

      {/* VLAN Database Table */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              VLAN Database ({device.vlans.length})
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Toggle tagged or untagged uplink bindings directly from each row
            </p>
          </div>
          <div className="relative w-full sm:w-64">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search VLAN ID or name..."
              className="w-full pl-9 pr-3 py-1.5 text-xs border border-slate-300 rounded-md focus:outline-none focus:ring-2 focus:ring-red-600/20 focus:border-red-600"
            />
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                <th className="py-3 px-6">VLAN ID</th>
                <th className="py-3 px-4">Name</th>
                <th className="py-3 px-4">Type</th>
                <th className="py-3 px-4">Tagged Uplinks</th>
                <th className="py-3 px-4">Untagged Ports</th>
                <th className="py-3 px-4">Description</th>
                <th className="py-3 px-6 text-right">Action</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-200 text-sm">
              {filteredVlans.length === 0 ? (
                <tr>
                  <td colSpan={7} className="py-10 px-6 text-center text-sm text-slate-500">
                    No VLANs match your filter.
                  </td>
                </tr>
              ) : (
                filteredVlans.map((v) => (
                  <tr key={v.id} className="hover:bg-slate-50/70 transition-colors">
                    <td className="py-3.5 px-6 font-mono font-semibold text-slate-900 tabular-nums">
                      {v.id}
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-900">
                      {v.name}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 capitalize">
                      {v.type}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1.5">
                        {availableUplinks.slice(0, 4).map((port) => {
                          const isTagged = v.taggedPorts.includes(port);
                          return (
                            <button
                              key={port}
                              type="button"
                              onClick={() => onTogglePortBinding(v.id, port, 'tagged')}
                              title={`Click to ${isTagged ? 'remove' : 'tag'} ${port} on VLAN ${v.id}`}
                              className={`px-2 py-0.5 text-[11px] font-mono rounded border transition-colors cursor-pointer ${
                                isTagged
                                  ? 'bg-slate-900 text-white border-slate-900'
                                  : 'bg-white text-slate-500 border-slate-200 hover:border-slate-400'
                              }`}
                            >
                              {port}
                            </button>
                          );
                        })}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 font-mono text-xs text-slate-600">
                      {v.untaggedPorts.length > 0 ? v.untaggedPorts.join(', ') : 'None'}
                    </td>
                    <td className="py-3.5 px-4 text-xs text-slate-600 max-w-xs truncate">
                      {v.description || '--'}
                    </td>
                    <td className="py-3.5 px-6 text-right">
                      <button
                        type="button"
                        onClick={() => handleDelete(v)}
                        disabled={v.id === 10}
                        title={
                          v.id === 10
                            ? 'Management VLAN 10 is protected'
                            : `Delete VLAN ${v.id}`
                        }
                        className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 disabled:text-slate-300 disabled:cursor-not-allowed cursor-pointer"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                        Delete
                      </button>
                    </td>
                  </tr>
                ))
              )}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
