import { useMemo, useState } from 'react';
import {
  Check,
  Lock,
  Plus,
  RotateCcw,
  Search,
  Shield,
  Sparkles,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { OperatorAccount, ROLE_ORDER, RoleId, RolePolicy } from '../types/rbac';
import {
  ACCESS_MODULE_GROUPS,
  ACCESS_MODULES,
  AccessModuleId,
  AllRolesMatrix,
  countEnabledActions,
  crud,
  CRUD_ACTIONS,
  CrudAction,
  CrudPermissions,
  normalizeUserKey,
  ROLE_MATRIX_PRESETS,
  RoleModuleMatrix,
  TOTAL_POSSIBLE_ACTIONS,
  UserAccessOverride,
} from '../constants/privileges';

interface AccessPrivilegeMatrixProps {
  rolesMatrix: AllRolesMatrix;
  userOverrides: Record<string, UserAccessOverride>;
  rolePolicies: Record<RoleId, RolePolicy>;
  operators: OperatorAccount[];
  canManage: boolean;
  saving: boolean;
  statusMessage: string | null;
  onToggleRoleAction: (roleId: RoleId, moduleId: AccessModuleId, action: CrudAction) => void;
  onSetRoleRow: (roleId: RoleId, moduleId: AccessModuleId, perm: CrudPermissions) => void;
  onApplyRolePreset: (roleId: RoleId, next: RoleModuleMatrix) => void;
  onSaveUserOverride: (override: UserAccessOverride) => void;
  onRemoveUserOverride: (userKey: string) => void;
  onResetAll: () => void;
}

export function AccessPrivilegeMatrix({
  rolesMatrix,
  userOverrides,
  rolePolicies,
  operators,
  canManage,
  saving,
  statusMessage,
  onToggleRoleAction,
  onSetRoleRow,
  onApplyRolePreset,
  onSaveUserOverride,
  onRemoveUserOverride,
  onResetAll,
}: AccessPrivilegeMatrixProps) {
  const [mode, setMode] = useState<'roles' | 'users'>('roles');
  const [selectedRole, setSelectedRole] = useState<RoleId>('network_engineer');
  const [search, setSearch] = useState('');
  const [groupFilter, setGroupFilter] = useState<string>('ALL');

  // Per-user custom override editor state
  const [newUserKey, setNewUserKey] = useState('');
  const [newUserName, setNewUserName] = useState('');
  const [newUserRole, setNewUserRole] = useState<RoleId>('field_technician');
  const [editingUserKey, setEditingUserKey] = useState<string | null>(null);

  const filteredModules = useMemo(() => {
    const q = search.trim().toLowerCase();
    return ACCESS_MODULES.filter((m) => {
      if (groupFilter !== 'ALL' && m.group !== groupFilter) return false;
      if (!q) return true;
      return (
        m.label.toLowerCase().includes(q) ||
        m.labelNe.toLowerCase().includes(q) ||
        m.description.toLowerCase().includes(q) ||
        m.group.toLowerCase().includes(q)
      );
    });
  }, [search, groupFilter]);

  const overrideList = Object.values(userOverrides);
  const activeOverride = editingUserKey ? userOverrides[editingUserKey] ?? null : null;

  function handleCreateOverride(e: React.FormEvent) {
    e.preventDefault();
    if (!canManage) return;
    const key = normalizeUserKey(newUserKey);
    if (!key) return;
    const baseRoleMatrix = rolesMatrix[newUserRole];
    const cloned: Partial<Record<AccessModuleId, Partial<CrudPermissions>>> = {};
    for (const m of ACCESS_MODULES) {
      cloned[m.id] = { ...baseRoleMatrix[m.id] };
    }
    onSaveUserOverride({
      userKey: key,
      displayName: newUserName.trim() || key,
      role: newUserRole,
      modules: cloned,
      updatedAt: new Date().toISOString(),
    });
    setEditingUserKey(key);
    setNewUserKey('');
    setNewUserName('');
  }

  function handleToggleUserAction(
    override: UserAccessOverride,
    moduleId: AccessModuleId,
    action: CrudAction
  ) {
    if (!canManage) return;
    const fallback = rolesMatrix[override.role][moduleId];
    const existing = override.modules[moduleId] ?? fallback;
    const nextVal = !Boolean(existing[action]);
    const nextPerm: CrudPermissions = {
      view: Boolean(existing.view),
      add: Boolean(existing.add),
      edit: Boolean(existing.edit),
      delete: Boolean(existing.delete),
      [action]: nextVal,
    };
    if (action === 'view' && !nextVal) {
      nextPerm.add = false;
      nextPerm.edit = false;
      nextPerm.delete = false;
    } else if (action !== 'view' && nextVal) {
      nextPerm.view = true;
    }
    onSaveUserOverride({
      ...override,
      modules: { ...override.modules, [moduleId]: nextPerm },
    });
  }

  function handleSetUserRow(
    override: UserAccessOverride,
    moduleId: AccessModuleId,
    perm: CrudPermissions
  ) {
    if (!canManage) return;
    onSaveUserOverride({
      ...override,
      modules: { ...override.modules, [moduleId]: { ...perm } },
    });
  }

  const currentRoleMatrix = rolesMatrix[selectedRole];
  const currentEnabledCount = countEnabledActions(currentRoleMatrix);

  return (
    <section className="border border-slate-200 bg-white rounded-xl overflow-hidden">
      {/* Header */}
      <div className="p-5 sm:p-6 border-b border-slate-200 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1 max-w-2xl">
            <div className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-red-700">
              <Shield className="w-3.5 h-3.5" />
              Custom View / Add / Edit / Delete Privileges
            </div>
            <h2 className="text-lg font-bold text-slate-900">
              कस्टमाइज अधिकार म्याट्रिक्स (हेर्ने / थप्ने / सच्याउने / मेटाउने)
            </h2>
            <p className="text-xs text-slate-600">
              Every single permission across all {ACCESS_MODULES.length} ISP modules is optional and customizable. Choose exactly what each Role or Individual User can View (V), Add (A), Edit (E), or Delete (D).
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2 shrink-0">
            <div className="inline-flex rounded-lg border border-slate-200 bg-slate-100 p-1">
              <button
                type="button"
                onClick={() => setMode('roles')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'roles' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                By Role
              </button>
              <button
                type="button"
                onClick={() => setMode('users')}
                className={`px-3 py-1.5 text-xs font-semibold rounded-md cursor-pointer ${
                  mode === 'users' ? 'bg-white text-slate-900 shadow-xs' : 'text-slate-600'
                }`}
              >
                By User ({overrideList.length})
              </button>
            </div>

            {canManage && (
              <button
                type="button"
                disabled={saving}
                onClick={onResetAll}
                className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-lg cursor-pointer"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                Reset Defaults
              </button>
            )}
          </div>
        </div>

        {statusMessage && (
          <div className="px-3.5 py-2 rounded-lg border border-emerald-200 bg-emerald-50 text-xs font-medium text-emerald-900">
            {statusMessage}
          </div>
        )}

        {!canManage && (
          <div className="px-3.5 py-2 rounded-lg border border-amber-200 bg-amber-50 text-xs text-amber-900 flex items-center gap-2">
            <Lock className="w-3.5 h-3.5 shrink-0" />
            Read-only mode: Sign in as Super Admin to customize View / Add / Edit / Delete privileges.
          </div>
        )}

        {/* Role Selector OR Per-User Form */}
        {mode === 'roles' ? (
          <div className="space-y-3 pt-2 border-t border-slate-100">
            <div className="flex flex-wrap items-center justify-between gap-3">
              <div className="flex flex-wrap gap-1.5">
                {ROLE_ORDER.map((rId) => {
                  const active = selectedRole === rId;
                  const count = countEnabledActions(rolesMatrix[rId]);
                  return (
                    <button
                      key={rId}
                      type="button"
                      onClick={() => setSelectedRole(rId)}
                      className={`inline-flex items-center gap-2 px-3 py-2 text-xs font-semibold rounded-lg border cursor-pointer transition-colors ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-white text-slate-700 border-slate-200 hover:bg-slate-50'
                      }`}
                    >
                      <span>{rolePolicies[rId].label}</span>
                      <span
                        className={`text-[10px] font-mono ${
                          active ? 'text-slate-300' : 'text-slate-400'
                        }`}
                      >
                        {count}/{TOTAL_POSSIBLE_ACTIONS}
                      </span>
                    </button>
                  );
                })}
              </div>

              <span className="text-xs font-medium text-slate-500">
                Enabled: <strong className="text-slate-900">{currentEnabledCount}</strong> / {TOTAL_POSSIBLE_ACTIONS} permissions
              </span>
            </div>

            {canManage && (
              <div className="flex flex-wrap items-center gap-1.5">
                <span className="inline-flex items-center gap-1 text-[11px] font-semibold text-slate-500 mr-1">
                  <Sparkles className="w-3 h-3 text-amber-600" />
                  Quick Preset:
                </span>
                {ROLE_MATRIX_PRESETS.map((preset) => (
                  <button
                    key={preset.id}
                    type="button"
                    disabled={saving}
                    onClick={() => onApplyRolePreset(selectedRole, preset.build())}
                    className="px-2.5 py-1 text-[11px] font-medium rounded-md border border-slate-200 bg-slate-50 hover:bg-slate-100 text-slate-700 cursor-pointer"
                  >
                    {preset.label}
                  </button>
                ))}
              </div>
            )}
          </div>
        ) : (
          <div className="space-y-4 pt-2 border-t border-slate-100">
            {canManage && (
              <form
                onSubmit={handleCreateOverride}
                className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-2.5 items-end"
              >
                <div className="lg:col-span-4">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    User Email or Username
                  </label>
                  <input
                    type="text"
                    required
                    value={newUserKey}
                    onChange={(e) => setNewUserKey(e.target.value)}
                    placeholder="e.g. ram@isp.com or tech1"
                    list="optiroute-operator-keys"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                  <datalist id="optiroute-operator-keys">
                    {operators.map((op) => (
                      <option key={op.id} value={op.email}>
                        {op.displayName}
                      </option>
                    ))}
                  </datalist>
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Display Name
                  </label>
                  <input
                    type="text"
                    value={newUserName}
                    onChange={(e) => setNewUserName(e.target.value)}
                    placeholder="e.g. Ram Sharma"
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg"
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-[11px] font-semibold text-slate-600 mb-1">
                    Start From Role Template
                  </label>
                  <select
                    value={newUserRole}
                    onChange={(e) => setNewUserRole(e.target.value as RoleId)}
                    className="w-full px-3 py-2 text-xs border border-slate-300 rounded-lg bg-white"
                  >
                    {ROLE_ORDER.map((rId) => (
                      <option key={rId} value={rId}>
                        {rolePolicies[rId].label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="lg:col-span-2">
                  <button
                    type="submit"
                    className="w-full inline-flex items-center justify-center gap-1 px-3 py-2 text-xs font-semibold text-white bg-red-700 hover:bg-red-800 rounded-lg cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Custom User
                  </button>
                </div>
              </form>
            )}

            {overrideList.length === 0 ? (
              <div className="text-xs text-slate-500 py-3">
                No per-user custom overrides yet. Add a user email or username above to give them custom View/Add/Edit/Delete rights independent of their role.
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                {overrideList.map((ov) => {
                  const active = ov.userKey === editingUserKey;
                  return (
                    <div
                      key={ov.userKey}
                      className={`inline-flex items-center gap-2 rounded-lg border px-2.5 py-1.5 text-xs ${
                        active
                          ? 'bg-slate-900 text-white border-slate-900'
                          : 'bg-slate-50 text-slate-800 border-slate-200'
                      }`}
                    >
                      <button
                        type="button"
                        onClick={() => setEditingUserKey(ov.userKey)}
                        className="inline-flex items-center gap-1.5 font-semibold cursor-pointer"
                      >
                        <UserCheck className="w-3.5 h-3.5" />
                        <span>{ov.displayName}</span>
                        <span className={`font-mono text-[10px] ${active ? 'text-slate-300' : 'text-slate-500'}`}>
                          ({ov.userKey})
                        </span>
                      </button>
                      {canManage && (
                        <button
                          type="button"
                          onClick={() => {
                            onRemoveUserOverride(ov.userKey);
                            if (active) setEditingUserKey(null);
                          }}
                          title="Remove custom user override"
                          className={`hover:text-red-500 cursor-pointer ${active ? 'text-slate-300' : 'text-slate-400'}`}
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* Filter & Search Bar */}
        <div className="flex flex-wrap items-center gap-2 pt-2 border-t border-slate-100">
          <div className="relative flex-1 min-w-[200px]">
            <Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Search module or field (e.g. billing, cctv, onts, portal)..."
              className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-slate-50 focus:bg-white focus:outline-none focus:border-slate-400"
            />
          </div>
          <select
            value={groupFilter}
            onChange={(e) => setGroupFilter(e.target.value)}
            className="px-3 py-1.5 text-xs border border-slate-200 rounded-lg bg-white"
          >
            <option value="ALL">All Groups ({ACCESS_MODULES.length})</option>
            {ACCESS_MODULE_GROUPS.map((g) => (
              <option key={g} value={g}>
                {g}
              </option>
            ))}
          </select>
        </div>
      </div>

      {/* Matrix Table */}
      {(mode === 'roles' || activeOverride) && (
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 bg-slate-50 text-slate-600 font-semibold">
                <th className="py-3 px-5 min-w-[240px]">
                  Module / Field {mode === 'users' && activeOverride ? `(${activeOverride.displayName})` : `(${rolePolicies[selectedRole].label})`}
                </th>
                {CRUD_ACTIONS.map((act) => (
                  <th key={act.key} className="py-3 px-3 text-center whitespace-nowrap w-24">
                    <div>{act.label}</div>
                    <div className="text-[10px] font-normal text-slate-400">{act.labelNe}</div>
                  </th>
                ))}
                <th className="py-3 px-4 text-right whitespace-nowrap min-w-[210px]">
                  Quick Row Action
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredModules.map((mod) => {
                const perm: CrudPermissions =
                  mode === 'roles'
                    ? currentRoleMatrix[mod.id]
                    : {
                        view: Boolean(activeOverride!.modules[mod.id]?.view ?? rolesMatrix[activeOverride!.role][mod.id].view),
                        add: Boolean(activeOverride!.modules[mod.id]?.add ?? rolesMatrix[activeOverride!.role][mod.id].add),
                        edit: Boolean(activeOverride!.modules[mod.id]?.edit ?? rolesMatrix[activeOverride!.role][mod.id].edit),
                        delete: Boolean(activeOverride!.modules[mod.id]?.delete ?? rolesMatrix[activeOverride!.role][mod.id].delete),
                      };
                const isProtectedAdminRow =
                  mode === 'roles' && selectedRole === 'super_admin' && mod.id === 'admin';

                return (
                  <tr key={mod.id} className="hover:bg-slate-50/70">
                    <td className="py-3 px-5">
                      <div className="font-semibold text-slate-900 flex flex-wrap items-center gap-1.5">
                        <span>{mod.label}</span>
                        <span className="text-[10px] font-normal text-slate-400">
                          {mod.group}
                        </span>
                      </div>
                      <div className="text-[11px] text-slate-500 mt-0.5">
                        {mod.labelNe} · {mod.description}
                      </div>
                    </td>
                    {CRUD_ACTIONS.map((act) => {
                      const checked = perm[act.key];
                      const locked =
                        !canManage ||
                        (isProtectedAdminRow && (act.key === 'view' || act.key === 'edit'));
                      return (
                        <td key={act.key} className="py-3 px-3 text-center">
                          <button
                            type="button"
                            disabled={locked || saving}
                            onClick={() =>
                              mode === 'roles'
                                ? onToggleRoleAction(selectedRole, mod.id, act.key)
                                : handleToggleUserAction(activeOverride!, mod.id, act.key)
                            }
                            aria-label={`Toggle ${act.label} on ${mod.label}`}
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-lg border transition-colors cursor-pointer disabled:opacity-55 disabled:cursor-not-allowed ${
                              checked
                                ? act.key === 'delete'
                                  ? 'bg-red-50 border-red-300 text-red-700 hover:bg-red-100'
                                  : 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-white border-slate-200 text-slate-300 hover:border-slate-300'
                            }`}
                          >
                            {checked ? <Check className="w-4 h-4" /> : <span>—</span>}
                          </button>
                        </td>
                      );
                    })}
                    <td className="py-3 px-4 text-right whitespace-nowrap">
                      {canManage ? (
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              mode === 'roles'
                                ? onSetRoleRow(selectedRole, mod.id, crud(true, true, true, true))
                                : handleSetUserRow(activeOverride!, mod.id, crud(true, true, true, true))
                            }
                            className="px-2 py-1 text-[10px] font-semibold rounded border border-slate-200 hover:bg-emerald-50 hover:text-emerald-800 cursor-pointer"
                          >
                            All
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              mode === 'roles'
                                ? onSetRoleRow(selectedRole, mod.id, crud(true, true, true, false))
                                : handleSetUserRow(activeOverride!, mod.id, crud(true, true, true, false))
                            }
                            className="px-2 py-1 text-[10px] font-semibold rounded border border-slate-200 hover:bg-blue-50 hover:text-blue-800 cursor-pointer"
                          >
                            No Del
                          </button>
                          <button
                            type="button"
                            disabled={saving}
                            onClick={() =>
                              mode === 'roles'
                                ? onSetRoleRow(selectedRole, mod.id, crud(true, false, false, false))
                                : handleSetUserRow(activeOverride!, mod.id, crud(true, false, false, false))
                            }
                            className="px-2 py-1 text-[10px] font-semibold rounded border border-slate-200 hover:bg-amber-50 hover:text-amber-800 cursor-pointer"
                          >
                            View
                          </button>
                          <button
                            type="button"
                            disabled={saving || isProtectedAdminRow}
                            onClick={() =>
                              mode === 'roles'
                                ? onSetRoleRow(selectedRole, mod.id, crud(false, false, false, false))
                                : handleSetUserRow(activeOverride!, mod.id, crud(false, false, false, false))
                            }
                            className="px-2 py-1 text-[10px] font-semibold rounded border border-slate-200 hover:bg-red-50 hover:text-red-800 disabled:opacity-40 cursor-pointer"
                          >
                            Off
                          </button>
                        </div>
                      ) : (
                        <span className="text-[11px] text-slate-400">Locked</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
