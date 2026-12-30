import { useState } from 'react';
import { NetworkDevice, OltBoard, SwitchPort } from '../types/network';

interface ChassisViewProps {
  device: NetworkDevice;
  onSelectSwitchPort?: (portName: string) => void;
  onNavigateTab: (tab: string) => void;
}

export function ChassisView({
  device,
  onSelectSwitchPort,
  onNavigateTab,
}: ChassisViewProps) {
  const [selectedBoard, setSelectedBoard] = useState<OltBoard | null>(
    device.boards.find((b) => b.role === 'GPON') ?? device.boards[0] ?? null
  );
  const [selectedPort, setSelectedPort] = useState<SwitchPort | null>(
    device.switchPorts[0] ?? null
  );

  if (device.type === 'bng') {
    const bngServices = device.bngServices ?? [];
    const natRules = device.natRules ?? [];
    const totalSubs = bngServices.reduce(
      (sum, s) => sum + (s.enabled ? s.activeSubscribers : 0),
      0
    );
    const activeNat = natRules.filter((n) => n.enabled).length;

    return (
      <div className="space-y-8">
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">BNG Subscriber Services</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {bngServices.length}
              </span>
              <span className="text-xs text-emerald-700 font-medium">Profiles</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {totalSubs.toLocaleString()} Active Subscribers
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">NAT & CGNAT Rules</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {activeNat}/{natRules.length}
              </span>
              <span className="text-xs text-slate-500">Active</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {natRules.filter((n) => n.natType === 'cgnat').length} CGNAT Pools
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Subscriber VLANs</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {device.vlans.length}
              </span>
              <span className="text-xs text-slate-500">S-VLAN / Transit</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {device.cliDialect}
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">System Uptime</div>
            <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {device.uptime}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono truncate">
              {device.ipAddress} · {device.protocol}:{device.port}
            </div>
          </div>
        </div>

        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                BNG Router & Service Engine Chassis
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {device.model} · {device.softwareVersion}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('bng')}
                className="px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configure BNG Services ({bngServices.length})
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('nat')}
                className="px-3.5 py-2 text-xs font-medium text-slate-800 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configure NAT & CGNAT ({natRules.length})
              </button>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 xl:grid-cols-2 gap-6">
            <div className="bg-slate-900 rounded-md p-4 border border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-3">
                <span>{device.vendor.toUpperCase()} BNG CHASSIS · {device.hostname}</span>
                <span>{device.boards.length} Modules</span>
              </div>
              <div className="space-y-2">
                {device.boards.map((board) => (
                  <div
                    key={board.slot}
                    className="px-3 py-2.5 rounded border border-slate-700/80 bg-slate-800/70 text-slate-200 flex items-center justify-between gap-4"
                  >
                    <div className="flex items-center gap-3 min-w-0">
                      <span className="font-mono text-xs text-slate-400 w-14 shrink-0 tabular-nums">
                        FPC {board.slot}
                      </span>
                      <span className="font-mono text-xs font-semibold text-white truncate">
                        {board.boardName}
                      </span>
                    </div>
                    <div className="flex items-center gap-4 text-xs font-mono shrink-0 tabular-nums">
                      <span className="text-slate-300">{board.cpuPercent ?? 15}% CPU</span>
                      <span className="text-slate-300">{board.tempC ?? 42}°C</span>
                      <span className="text-emerald-400">{board.status}</span>
                    </div>
                  </div>
                ))}
              </div>
            </div>

            <div className="space-y-4">
              <div className="border border-slate-200 rounded-md p-4 bg-slate-50/70">
                <div className="text-xs font-semibold text-slate-900 mb-2">
                  Active BNG Subscriber Pools
                </div>
                {bngServices.length === 0 ? (
                  <p className="text-xs text-slate-500">No BNG subscriber profiles configured.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {bngServices.map((s) => (
                      <li key={s.id} className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-slate-900 truncate">
                          {s.name} ({s.accessType.toUpperCase()})
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {s.ipPoolCidr} · {s.activeSubscribers} subs
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>

              <div className="border border-slate-200 rounded-md p-4 bg-slate-50/70">
                <div className="text-xs font-semibold text-slate-900 mb-2">
                  Active NAT / CGNAT Translations
                </div>
                {natRules.length === 0 ? (
                  <p className="text-xs text-slate-500">No NAT rules configured.</p>
                ) : (
                  <ul className="space-y-2 text-xs">
                    {natRules.map((n) => (
                      <li key={n.id} className="flex items-center justify-between gap-2">
                        <span className="font-mono font-medium text-slate-900 truncate">
                          {n.name}
                        </span>
                        <span className="font-mono tabular-nums text-slate-600 shrink-0">
                          {n.sourceCidr} → {n.translatedPool}
                        </span>
                      </li>
                    ))}
                  </ul>
                )}
              </div>
            </div>
          </div>
        </section>
      </div>
    );
  }

  if (device.type === 'olt') {
    const onlineOnts = device.onts.filter((o) => o.status === 'Online').length;
    const losOnts = device.onts.filter((o) => o.status === 'LOS').length;
    const gponPorts = device.boards
      .filter((b) => b.role === 'GPON')
      .reduce((acc, b) => acc + b.ports, 0);

    return (
      <div className="space-y-8">
        {/* Flat KPI summary strip */}
        <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Registered ONTs</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {onlineOnts}/{device.onts.length}
              </span>
              <span className="text-xs text-emerald-700 font-medium">Online</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {losOnts} LOS · {device.autofindOnts.length} Autofind
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">Configured VLANs</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {device.vlans.length}
              </span>
              <span className="text-xs text-slate-500">Active</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {device.servicePorts.length} Service-Ports
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">GPON Capacity</div>
            <div className="mt-1.5 flex items-baseline gap-2">
              <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
                {gponPorts}
              </span>
              <span className="text-xs text-slate-500">PON Ports</span>
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
              {device.boards.filter((b) => b.status !== 'Empty').length} Installed Boards
            </div>
          </div>

          <div className="p-5">
            <div className="text-xs font-medium text-slate-500">System Uptime</div>
            <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {device.uptime}
            </div>
            <div className="mt-1 text-xs text-slate-500 font-mono truncate">
              {device.ipAddress} · {device.protocol}:{device.port}
            </div>
          </div>
        </div>

        {/* Interactive Huawei MA5800 Rack Chassis */}
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Frame 0 Hardware Chassis
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {device.model} · Click any slot to inspect board telemetry and jump to port configuration
              </p>
            </div>
            <div className="flex items-center gap-3">
              <button
                type="button"
                onClick={() => onNavigateTab('onts')}
                className="px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Register Autofind ONT ({device.autofindOnts.length})
              </button>
              <button
                type="button"
                onClick={() => onNavigateTab('vlans')}
                className="px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Configure VLANs
              </button>
            </div>
          </div>

          <div className="p-6 grid grid-cols-1 xl:grid-cols-3 gap-6 items-start">
            {/* Dark industrial rack bezel */}
            <div className="xl:col-span-2 bg-slate-900 rounded-md p-4 border border-slate-800">
              <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-3 px-1">
                <span>{device.vendor.toUpperCase()} OLT CHASSIS · {device.hostname}</span>
                <span>{device.softwareVersion}</span>
              </div>
              <div className="space-y-1.5">
                {device.boards.map((board) => {
                  const isSelected = selectedBoard?.slot === board.slot;
                  const isEmpty = board.status === 'Empty';
                  const slotOntCount = device.onts.filter(
                    (o) => o.slot === board.slot
                  ).length;

                  return (
                    <button
                      key={board.slot}
                      type="button"
                      onClick={() => setSelectedBoard(board)}
                      className={`w-full text-left px-3 py-2.5 rounded border transition-colors flex items-center justify-between gap-4 cursor-pointer ${
                        isSelected
                          ? 'bg-slate-800 border-red-500 text-white'
                          : isEmpty
                            ? 'bg-slate-950/60 border-slate-800/80 text-slate-500 hover:border-slate-700'
                            : 'bg-slate-800/70 border-slate-700/80 text-slate-200 hover:border-slate-500'
                      }`}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <span className="font-mono text-xs text-slate-400 w-12 shrink-0 tabular-nums">
                          Slot {String(board.slot).padStart(2, '0')}
                        </span>
                        <span className="font-mono text-xs font-semibold text-white w-24 shrink-0">
                          {board.boardName}
                        </span>
                        <span className="text-xs text-slate-400 truncate">
                          {board.role}
                        </span>
                      </div>

                      {/* Port LED array */}
                      <div className="hidden sm:flex items-center gap-1">
                        {Array.from({ length: Math.min(board.ports, 16) }).map((_, idx) => {
                          const hasOnt =
                            board.role === 'GPON' &&
                            device.onts.some(
                              (o) => o.slot === board.slot && o.port === idx && o.status === 'Online'
                            );
                          const hasLos =
                            board.role === 'GPON' &&
                            device.onts.some(
                              (o) => o.slot === board.slot && o.port === idx && o.status === 'LOS'
                            );
                          const isUplinkActive = board.role === 'Uplink' && idx < 2;
                          return (
                            <span
                              key={idx}
                              title={`Port 0/${board.slot}/${idx}`}
                              className={`w-2.5 h-3.5 rounded-[2px] border ${
                                hasLos
                                  ? 'bg-red-500 border-red-400'
                                  : hasOnt || isUplinkActive
                                    ? 'bg-emerald-500 border-emerald-400'
                                    : 'bg-slate-700 border-slate-600'
                              }`}
                            />
                          );
                        })}
                      </div>

                      <div className="flex items-center gap-4 text-xs font-mono shrink-0 tabular-nums">
                        {board.role === 'GPON' && !isEmpty && (
                          <span className="text-slate-300">{slotOntCount} ONT</span>
                        )}
                        <span
                          className={
                            board.status === 'Active' || board.status === 'Normal'
                              ? 'text-emerald-400'
                              : board.status === 'Standby'
                                ? 'text-amber-400'
                                : 'text-slate-500'
                          }
                        >
                          {board.status}
                        </span>
                      </div>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Selected Slot Inspector */}
            <div className="border border-slate-200 rounded-md p-5 bg-slate-50/70">
              {selectedBoard ? (
                <div className="space-y-4">
                  <div>
                    <div className="text-xs text-slate-500 font-mono">
                      Frame 0 · Slot {selectedBoard.slot}
                    </div>
                    <h3 className="text-lg font-semibold text-slate-900 font-mono mt-0.5">
                      {selectedBoard.boardName}
                    </h3>
                    <div className="mt-1 text-xs text-slate-600">
                      {selectedBoard.role} Board · Status: {selectedBoard.status}
                    </div>
                  </div>

                  <dl className="grid grid-cols-2 gap-y-3 gap-x-4 pt-3 border-t border-slate-200 text-xs">
                    <div>
                      <dt className="text-slate-500">Interfaces</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedBoard.ports} Ports
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">Temperature</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedBoard.tempC ? `${selectedBoard.tempC} °C` : '--'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">CPU Load</dt>
                      <dd className="font-mono font-semibold text-slate-900 mt-0.5 tabular-nums">
                        {selectedBoard.cpuPercent !== undefined
                          ? `${selectedBoard.cpuPercent}%`
                          : '--'}
                      </dd>
                    </div>
                    <div>
                      <dt className="text-slate-500">CLI Path</dt>
                      <dd className="font-mono font-medium text-slate-900 mt-0.5">
                        {selectedBoard.role === 'GPON'
                          ? `gpon 0/${selectedBoard.slot}`
                          : selectedBoard.role === 'Uplink'
                            ? `eth 0/${selectedBoard.slot}`
                            : `board 0/${selectedBoard.slot}`}
                      </dd>
                    </div>
                  </dl>

                  {selectedBoard.role === 'GPON' && selectedBoard.status !== 'Empty' && (
                    <div className="pt-3 border-t border-slate-200">
                      <button
                        type="button"
                        onClick={() => onNavigateTab('onts')}
                        className="w-full px-3.5 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-100 rounded-md transition-colors cursor-pointer"
                      >
                        Manage ONTs on Slot 0/{selectedBoard.slot}
                      </button>
                    </div>
                  )}
                </div>
              ) : (
                <p className="text-sm text-slate-500">Select a slot to view board details.</p>
              )}
            </div>
          </div>
        </section>
      </div>
    );
  }

  // Huawei Switch Overview & Front Panel
  const portsUp = device.switchPorts.filter((p) => p.linkUp).length;
  const trunkPorts = device.switchPorts.filter((p) => p.linkType === 'trunk').length;
  const poePorts = device.switchPorts.filter((p) => p.poeEnabled).length;
  const gePorts = device.switchPorts.filter((p) => p.slotGroup === 'GE');
  const xgePorts = device.switchPorts.filter((p) => p.slotGroup === 'XGE');

  return (
    <div className="space-y-8">
      <div className="grid grid-cols-2 lg:grid-cols-4 border border-slate-200 bg-white rounded-lg divide-y lg:divide-y-0 lg:divide-x divide-slate-200">
        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">Active Interfaces</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {portsUp}/{device.switchPorts.length}
            </span>
            <span className="text-xs text-emerald-700 font-medium">Link Up</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            {trunkPorts} Trunk · {device.switchPorts.length - trunkPorts} Access
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">VLAN Database</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {device.vlans.length}
            </span>
            <span className="text-xs text-slate-500">Configured</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            VLAN IDs {device.vlans.map((v) => v.id).join(', ')}
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">PoE Supply</div>
          <div className="mt-1.5 flex items-baseline gap-2">
            <span className="text-2xl font-semibold text-slate-900 font-mono tabular-nums">
              {poePorts}
            </span>
            <span className="text-xs text-slate-500">Enabled Ports</span>
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono tabular-nums">
            IEEE 802.3af/at ready
          </div>
        </div>

        <div className="p-5">
          <div className="text-xs font-medium text-slate-500">System Uptime</div>
          <div className="mt-1.5 text-2xl font-semibold text-slate-900 font-mono tabular-nums">
            {device.uptime}
          </div>
          <div className="mt-1 text-xs text-slate-500 font-mono truncate">
            {device.ipAddress} · {device.protocol}:{device.port}
          </div>
        </div>
      </div>

      {/* Interactive Switch Front Panel */}
      <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Switch Front Panel Faceplate
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              {device.model} · Click any RJ45 or 10GE SFP+ port to inspect VLAN membership or edit port settings
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('ports')}
            className="px-3.5 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
          >
            Open Port Configuration Table
          </button>
        </div>

        <div className="p-6 space-y-6">
          <div className="bg-slate-900 rounded-md p-5 border border-slate-800 overflow-x-auto">
            <div className="flex items-center justify-between text-xs text-slate-400 font-mono mb-4 min-w-[680px]">
              <span>{device.model.toUpperCase()}</span>
              <span>Green: Link Up · Slate: Down · Red: Admin Shutdown</span>
            </div>

            <div className="flex items-center gap-6 min-w-[680px]">
              {/* 24 GE Ports in 2 rows of 12 */}
              <div className="grid grid-cols-12 gap-2 flex-1">
                {gePorts.map((port, idx) => {
                  const isSelected = selectedPort?.name === port.name;
                  return (
                    <button
                      key={port.name}
                      type="button"
                      onClick={() => setSelectedPort(port)}
                      title={`${port.shortName} (${port.linkType}, PVID ${port.pvid})`}
                      className={`h-11 rounded border flex flex-col items-center justify-center font-mono text-[10px] transition-colors cursor-pointer ${
                        isSelected
                          ? 'border-white bg-slate-700 text-white ring-1 ring-white'
                          : !port.adminUp
                            ? 'border-red-800 bg-red-950/60 text-red-300'
                            : port.linkUp
                              ? 'border-emerald-700 bg-emerald-950/60 text-emerald-300 hover:border-emerald-500'
                              : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-500'
                      }`}
                    >
                      <span className="font-semibold tabular-nums">{idx + 1}</span>
                      <span className="text-[9px] opacity-80">
                        {port.linkType === 'trunk' ? 'TRK' : `V${port.pvid}`}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* 4 10GE SFP+ Ports */}
              <div className="pl-5 border-l border-slate-700">
                <div className="text-[10px] font-mono text-slate-400 mb-1.5">10GE SFP+</div>
                <div className="grid grid-cols-2 gap-2">
                  {xgePorts.map((port, idx) => {
                    const isSelected = selectedPort?.name === port.name;
                    return (
                      <button
                        key={port.name}
                        type="button"
                        onClick={() => setSelectedPort(port)}
                        className={`w-14 h-11 rounded border flex flex-col items-center justify-center font-mono text-[10px] transition-colors cursor-pointer ${
                          isSelected
                            ? 'border-white bg-slate-700 text-white ring-1 ring-white'
                            : port.linkUp
                              ? 'border-emerald-600 bg-emerald-950/70 text-emerald-300 hover:border-emerald-400'
                              : 'border-slate-700 bg-slate-800 text-slate-400 hover:border-slate-500'
                        }`}
                      >
                        <span className="font-semibold">X{idx + 1}</span>
                        <span className="text-[9px] opacity-80">10G</span>
                      </button>
                    );
                  })}
                </div>
              </div>
            </div>
          </div>

          {selectedPort && (
            <div className="flex flex-wrap items-center justify-between gap-4 border-t border-slate-200 pt-5">
              <div className="space-y-1">
                <div className="text-sm font-semibold text-slate-900 font-mono">
                  {selectedPort.name}
                </div>
                <div className="text-xs text-slate-600">
                  {selectedPort.description || 'No description'} · Mode: {selectedPort.linkType} · PVID:{' '}
                  <span className="font-mono tabular-nums">{selectedPort.pvid}</span> · Allowed VLANs:{' '}
                  <span className="font-mono tabular-nums">
                    {selectedPort.allowedVlans.join(', ')}
                  </span>
                </div>
              </div>
              <button
                type="button"
                onClick={() => {
                  onSelectSwitchPort?.(selectedPort.name);
                  onNavigateTab('ports');
                }}
                className="px-4 py-2 text-xs font-medium text-slate-900 bg-white border border-slate-300 hover:bg-slate-50 rounded-md transition-colors whitespace-nowrap shrink-0 cursor-pointer"
              >
                Edit {selectedPort.shortName} in GUI
              </button>
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
