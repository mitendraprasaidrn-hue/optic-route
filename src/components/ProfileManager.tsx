import { useState } from 'react';
import { Plus } from 'lucide-react';
import { DbaProfile, NetworkDevice } from '../types/network';
import { buildDbaProfileCli } from '../utils/cliEngine';

interface ProfileManagerProps {
  device: NetworkDevice;
  onAddDbaProfile: (profile: DbaProfile, cliCommands: string[]) => void;
}

export function ProfileManager({ device, onAddDbaProfile }: ProfileManagerProps) {
  const [profileId, setProfileId] = useState('40');
  const [name, setName] = useState('DBA_RESIDENTIAL_500M');
  const [type, setType] = useState<DbaProfile['type']>(4);
  const [fixKbps, setFixKbps] = useState('0');
  const [assureKbps, setAssureKbps] = useState('102400');
  const [maxKbps, setMaxKbps] = useState('512000');
  const [error, setError] = useState('');

  const previewProfile: DbaProfile = {
    id: Number(profileId) || 40,
    name: name.trim() || `DBA_${profileId || 40}`,
    type,
    fixKbps: type === 1 || type === 5 ? Number(fixKbps) : 0,
    assureKbps: type === 2 || type === 3 || type === 5 ? Number(assureKbps) : 0,
    maxKbps: type >= 3 ? Number(maxKbps) : Number(fixKbps || assureKbps),
  };

  const cliPreview = buildDbaProfileCli(device, previewProfile);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const id = Number(profileId);
    if (!Number.isInteger(id) || id < 10 || id > 512) {
      setError('Profile ID must be between 10 and 512.');
      return;
    }
    if (device.dbaProfiles.some((d) => d.id === id)) {
      setError(`DBA Profile ID ${id} already exists.`);
      return;
    }
    setError('');
    onAddDbaProfile(
      {
        id,
        name: name.trim(),
        type,
        fixKbps: type === 1 || type === 5 ? Number(fixKbps) : 0,
        assureKbps: type === 2 || type === 3 || type === 5 ? Number(assureKbps) : 0,
        maxKbps: type >= 3 ? Number(maxKbps) : Number(fixKbps || assureKbps),
      },
      cliPreview
    );
    setProfileId(String(id + 10));
    setName(`DBA_PROFILE_${id + 10}`);
  }

  return (
    <div className="space-y-8">
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200">
          <h2 className="text-base font-semibold text-slate-900">
            Create GPON DBA Bandwidth Profile
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Define upstream T-CONT dynamic bandwidth allocation rules and compile {device.vendor} CLI syntax
          </p>
        </div>

        <form onSubmit={handleSubmit} className="p-6 grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-4">
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Profile ID
                </label>
                <input
                  type="number"
                  min={10}
                  max={512}
                  value={profileId}
                  onChange={(e) => setProfileId(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  Profile Name
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-md"
                  required
                />
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1.5">
                  T-CONT Type
                </label>
                <select
                  value={type}
                  onChange={(e) => setType(Number(e.target.value) as DbaProfile['type'])}
                  className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
                >
                  <option value={1}>Type 1 (Fixed)</option>
                  <option value={2}>Type 2 (Assured)</option>
                  <option value={3}>Type 3 (Assured + Max)</option>
                  <option value={4}>Type 4 (Best-Effort Max)</option>
                  <option value={5}>Type 5 (Hybrid)</option>
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
              {(type === 1 || type === 5) && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Fixed (Kbps)
                  </label>
                  <input
                    type="number"
                    step={1024}
                    value={fixKbps}
                    onChange={(e) => setFixKbps(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              )}
              {(type === 2 || type === 3 || type === 5) && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Assured (Kbps)
                  </label>
                  <input
                    type="number"
                    step={1024}
                    value={assureKbps}
                    onChange={(e) => setAssureKbps(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              )}
              {type >= 3 && (
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Maximum (Kbps)
                  </label>
                  <input
                    type="number"
                    step={1024}
                    value={maxKbps}
                    onChange={(e) => setMaxKbps(e.target.value)}
                    className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-md"
                  />
                </div>
              )}
            </div>

            {error && <p className="text-xs font-medium text-red-700">{error}</p>}

            <button
              type="submit"
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap cursor-pointer"
            >
              <Plus className="w-3.5 h-3.5" />
              Add DBA Profile &amp; Push CLI
            </button>
          </div>

          <div className="lg:col-span-5 bg-slate-950 rounded-md p-4 border border-slate-800">
            <div className="text-xs font-medium text-slate-400 mb-2.5">
              Generated {device.vendor} DBA CLI ({device.cliDialect})
            </div>
            <pre className="text-xs font-mono text-emerald-300 leading-relaxed whitespace-pre-wrap">
              {cliPreview.join('\n')}
            </pre>
          </div>
        </form>
      </section>

      {/* Active DBA & ONT Profiles Tables */}
      <div className="grid grid-cols-1 xl:grid-cols-2 gap-6">
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              DBA Bandwidth Profiles ({device.dbaProfiles.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-medium">
                  <th className="py-2.5 px-6">ID</th>
                  <th className="py-2.5 px-4">Name</th>
                  <th className="py-2.5 px-4">Type</th>
                  <th className="py-2.5 px-6 text-right">Max / Assured</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {device.dbaProfiles.map((d) => (
                  <tr key={d.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono font-semibold text-slate-900 tabular-nums">
                      {d.id}
                    </td>
                    <td className="py-3 px-4 font-mono text-slate-900">{d.name}</td>
                    <td className="py-3 px-4 text-slate-600">Type {d.type}</td>
                    <td className="py-3 px-6 text-right font-mono tabular-nums text-slate-700">
                      {(d.maxKbps / 1024).toFixed(0)} Mbps
                      {d.assureKbps > 0 ? ` (${(d.assureKbps / 1024).toFixed(0)}M assured)` : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>

        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h3 className="text-sm font-semibold text-slate-900">
              ONT Line &amp; Service Profiles ({device.ontProfiles.length})
            </h3>
          </div>
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-medium">
                  <th className="py-2.5 px-6">ID</th>
                  <th className="py-2.5 px-4">Kind</th>
                  <th className="py-2.5 px-4">Profile Name</th>
                  <th className="py-2.5 px-6">Mapping Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {device.ontProfiles.map((p) => (
                  <tr key={`${p.kind}-${p.id}`} className="hover:bg-slate-50/70">
                    <td className="py-3 px-6 font-mono font-semibold text-slate-900 tabular-nums">
                      {p.id}
                    </td>
                    <td className="py-3 px-4 capitalize text-slate-600">{p.kind}</td>
                    <td className="py-3 px-4 font-mono text-slate-900">{p.name}</td>
                    <td className="py-3 px-6 text-slate-600">{p.vlanMappings}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
      </div>
    </div>
  );
}
