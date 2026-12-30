import { useState } from 'react';
import {
  Check,
  LogIn,
  LogOut,
  Plus,
  Shield,
  Trash2,
  UserCheck,
} from 'lucide-react';
import { User } from 'firebase/auth';
import {
  AuditLogRecord,
  OperatorAccount,
  PERMISSION_META,
  PermissionKey,
  ROLE_ORDER,
  RoleId,
  RolePolicy,
} from '../types/rbac';
import { ServerAdminAuthApi } from '../hooks/useServerAdminAuth';
import { AdminPasswordAuthCard } from './AdminPasswordAuthCard';
import { AccessPrivilegeMatrix } from './AccessPrivilegeMatrix';
import type {
  AccessModuleId,
  AllRolesMatrix,
  CrudAction,
  CrudPermissions,
  RoleModuleMatrix,
  UserAccessOverride,
} from '../constants/privileges';

export interface AccessMatrixPanelApi {
  rolesMatrix: AllRolesMatrix;
  userOverrides: Record<string, UserAccessOverride>;
  saving: boolean;
  statusMessage: string | null;
  toggleRoleAction: (roleId: RoleId, moduleId: AccessModuleId, action: CrudAction) => void;
  setRoleRowPermissions: (roleId: RoleId, moduleId: AccessModuleId, perm: CrudPermissions) => void;
  applyRolePreset: (roleId: RoleId, next: RoleModuleMatrix) => void;
  saveUserOverride: (override: UserAccessOverride) => void;
  removeUserOverride: (userKey: string) => void;
  resetAllDefaults: () => void;
}

interface AdminPanelProps {
  user: User | null;
  authError: string | null;
  loadingCloud: boolean;
  isCloudAdmin: boolean;
  assignedRole: RoleId;
  effectiveRole: RoleId;
  previewRole: RoleId | null;
  canManageAdminPanel: boolean;
  rolePolicies: Record<RoleId, RolePolicy>;
  operators: OperatorAccount[];
  auditLogs: AuditLogRecord[];
  onSignInGoogle: () => void;
  onSignOut: () => void;
  onSetPreviewRole: (role: RoleId | null) => void;
  onTogglePermission: (roleId: RoleId, key: PermissionKey) => void;
  onAddOperator: (input: {
    displayName: string;
    email: string;
    role: RoleId;
    department: string;
  }) => void;
  onUpdateOperator: (
    opId: string,
    patch: { role?: RoleId; status?: 'active' | 'suspended' }
  ) => void;
  onRemoveOperator: (opId: string) => void;
  serverAuth: ServerAdminAuthApi;
  accessMatrix?: AccessMatrixPanelApi;
}

export function AdminPanel({
  user,
  authError,
  loadingCloud,
  isCloudAdmin,
  assignedRole,
  effectiveRole,
  previewRole,
  canManageAdminPanel,
  rolePolicies,
  operators,
  auditLogs,
  onSignInGoogle,
  onSignOut,
  onSetPreviewRole,
  onTogglePermission,
  onAddOperator,
  onUpdateOperator,
  onRemoveOperator,
  serverAuth,
  accessMatrix,
}: AdminPanelProps) {
  const [subTab, setSubTab] = useState<'privileges' | 'operators' | 'audit'>(
    'privileges'
  );
  const [displayName, setDisplayName] = useState('');
  const [email, setEmail] = useState('');
  const [role, setRole] = useState<RoleId>('field_technician');
  const [department, setDepartment] = useState('Customer Installations');
  const [formError, setFormError] = useState('');

  function handleAddOperatorSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!canManageAdminPanel) return;
    if (displayName.trim().length < 2) {
      setFormError('Enter an operator name (at least 2 characters).');
      return;
    }
    if (!email.includes('@')) {
      setFormError('Enter a valid operator email address.');
      return;
    }
    setFormError('');
    onAddOperator({ displayName, email, role, department });
    setDisplayName('');
    setEmail('');
  }

  return (
    <div className="space-y-8">
      {/* Cloud Sync & Role Preview Header */}
      <section className="border border-slate-200 bg-white rounded-lg p-6 space-y-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="max-w-2xl">
            <h1 className="text-xl font-semibold text-slate-900">
              Admin Panel &amp; Role Privileges
            </h1>
            <p className="text-sm text-slate-600 mt-1">
              Control who can create networks, register customer fiber modems, edit switch ports, or execute CLI commands. Sign in with Google to save operator accounts, role matrices, and immutable audit logs in Firebase Firestore.
            </p>
          </div>

          <div className="flex items-center gap-3 shrink-0">
            {user ? (
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <div className="text-xs font-semibold text-slate-900">
                    {user.displayName || user.email}
                  </div>
                  <div className="text-[11px] text-slate-500">
                    Cloud Synced · {isCloudAdmin ? 'Super Admin' : rolePolicies[assignedRole].label}
                  </div>
                </div>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"
                >
                  <LogOut className="w-3.5 h-3.5" />
                  Sign Out
                </button>
              </div>
            ) : (
              <button
                type="button"
                onClick={onSignInGoogle}
                className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
              >
                <LogIn className="w-3.5 h-3.5" />
                Sign In with Google (Cloud Sync)
              </button>
            )}
          </div>
        </div>

        {authError && (
          <div className="p-3 bg-red-50 border border-red-200 rounded-md text-xs text-red-800">
            {authError}
          </div>
        )}

        {/* Instant Role Privilege Tester */}
        {canManageAdminPanel && (
          <div className="pt-4 border-t border-slate-200 flex flex-wrap items-center justify-between gap-4">
            <div>
              <div className="text-xs font-semibold text-slate-900">
                Test Role Restrictions Live (Preview Mode)
              </div>
              <p className="text-xs text-slate-500 mt-0.5">
                Switch active privilege level to verify how buttons and CLI access lock for each staff tier.
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-1 p-1 bg-slate-100 rounded-md">
              {ROLE_ORDER.map((rId) => {
                const isSelected = effectiveRole === rId;
                return (
                  <button
                    key={rId}
                    type="button"
                    onClick={() =>
                      onSetPreviewRole(rId === assignedRole ? null : rId)
                    }
                    className={`px-3 py-1.5 text-xs font-medium rounded transition-colors whitespace-nowrap cursor-pointer ${
                      isSelected
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {rolePolicies[rId].label}
                  </button>
                );
              })}
            </div>
          </div>
        )}
      </section>

      {/* Username & Password Login, Change Password & Forgot Password Card */}
      <AdminPasswordAuthCard
        serverAuth={serverAuth}
        rolePolicies={rolePolicies}
      />

      {/* Admin Sub-Navigation */}
      <div className="flex items-center gap-1 p-1 bg-slate-200/70 rounded-lg w-fit">
        <button
          type="button"
          onClick={() => setSubTab('privileges')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'privileges'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Role Privilege Matrix
        </button>
        <button
          type="button"
          onClick={() => setSubTab('operators')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'operators'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Operator Accounts ({operators.length})
        </button>
        <button
          type="button"
          onClick={() => setSubTab('audit')}
          className={`px-4 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap cursor-pointer ${
            subTab === 'audit'
              ? 'bg-white text-slate-900 shadow-xs'
              : 'text-slate-600 hover:text-slate-900'
          }`}
        >
          Activity Audit Log ({auditLogs.length})
        </button>
      </div>

      {loadingCloud && (
        <div className="text-xs text-slate-500">Syncing RBAC policies from Firebase Firestore...</div>
      )}

      {/* TAB 1: Role Privilege Matrix */}
      {subTab === 'privileges' && (
        <div className="space-y-6">
          {accessMatrix && (
            <AccessPrivilegeMatrix
              rolesMatrix={accessMatrix.rolesMatrix}
              userOverrides={accessMatrix.userOverrides}
              rolePolicies={rolePolicies}
              operators={operators}
              canManage={canManageAdminPanel}
              saving={accessMatrix.saving}
              statusMessage={accessMatrix.statusMessage}
              onToggleRoleAction={accessMatrix.toggleRoleAction}
              onSetRoleRow={accessMatrix.setRoleRowPermissions}
              onApplyRolePreset={accessMatrix.applyRolePreset}
              onSaveUserOverride={accessMatrix.saveUserOverride}
              onRemoveUserOverride={accessMatrix.removeUserOverride}
              onResetAll={accessMatrix.resetAllDefaults}
            />
          )}

          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200">
            <h2 className="text-base font-semibold text-slate-900">
              Core Device &amp; CLI Capability Flags
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Quick legacy capability switches for low-level OLT/Switch CLI actions.
            </p>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-xs font-medium text-slate-600">
                  <th className="py-3.5 px-6 min-w-[260px]">Capability</th>
                  {ROLE_ORDER.map((rId) => (
                    <th key={rId} className="py-3.5 px-4 text-center whitespace-nowrap">
                      <div className="font-semibold text-slate-900">
                        {rolePolicies[rId].label}
                      </div>
                      <div className="text-[10px] font-normal text-slate-500 mt-0.5">
                        {effectiveRole === rId ? 'Active View' : rId}
                      </div>
                    </th>
                  ))}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {PERMISSION_META.map((perm) => (
                  <tr key={perm.key} className="hover:bg-slate-50/60">
                    <td className="py-3.5 px-6">
                      <div className="font-medium text-slate-900">{perm.label}</div>
                      <div className="text-slate-500 text-[11px] mt-0.5">
                        {perm.plainDescription}
                      </div>
                    </td>
                    {ROLE_ORDER.map((rId) => {
                      const enabled = rolePolicies[rId][perm.key];
                      const locked =
                        !canManageAdminPanel ||
                        (rId === 'super_admin' && perm.key === 'canManageRoles');
                      return (
                        <td key={rId} className="py-3.5 px-4 text-center">
                          <button
                            type="button"
                            disabled={locked}
                            onClick={() => onTogglePermission(rId, perm.key)}
                            aria-label={`Toggle ${perm.label} for ${rolePolicies[rId].label}`}
                            className={`inline-flex items-center justify-center w-8 h-8 rounded-md border transition-colors cursor-pointer disabled:opacity-60 disabled:cursor-not-allowed ${
                              enabled
                                ? 'bg-emerald-50 border-emerald-300 text-emerald-700 hover:bg-emerald-100'
                                : 'bg-white border-slate-200 text-slate-400 hover:border-slate-300'
                            }`}
                          >
                            {enabled ? <Check className="w-4 h-4" /> : <span>—</span>}
                          </button>
                        </td>
                      );
                    })}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        </div>
      )}

      {/* TAB 2: Operator Accounts */}
      {subTab === 'operators' && (
        <div className="space-y-6">
          {canManageAdminPanel && (
            <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
              <div className="px-6 py-4 border-b border-slate-200">
                <h2 className="text-base font-semibold text-slate-900">
                  Add Team Operator
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Assign a role privilege tier to a network engineer, field installer, or read-only auditor
                </p>
              </div>
              <form
                onSubmit={handleAddOperatorSubmit}
                className="p-6 grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-12 gap-4 items-end"
              >
                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Full Name
                  </label>
                  <input
                    type="text"
                    value={displayName}
                    onChange={(e) => setDisplayName(e.target.value)}
                    placeholder="e.g. Rahul Verma"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    required
                  />
                </div>
                <div className="lg:col-span-3">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Work Email
                  </label>
                  <input
                    type="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="rahul@company.com"
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                    required
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Department
                  </label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md"
                  />
                </div>
                <div className="lg:col-span-2">
                  <label className="block text-xs font-medium text-slate-700 mb-1.5">
                    Assigned Role
                  </label>
                  <select
                    value={role}
                    onChange={(e) => setRole(e.target.value as RoleId)}
                    className="w-full px-3 py-2 text-sm border border-slate-300 rounded-md bg-white"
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
                    className="w-full inline-flex items-center justify-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"
                  >
                    <Plus className="w-3.5 h-3.5" />
                    Add Operator
                  </button>
                </div>
                {formError && (
                  <p className="lg:col-span-12 text-xs font-medium text-red-700">
                    {formError}
                  </p>
                )}
              </form>
            </section>
          )}

          <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
            <div className="px-6 py-4 border-b border-slate-200">
              <h2 className="text-base font-semibold text-slate-900">
                Registered Console Operators ({operators.length})
              </h2>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-medium">
                    <th className="py-3 px-6">Operator</th>
                    <th className="py-3 px-4">Department</th>
                    <th className="py-3 px-4">Role Privilege</th>
                    <th className="py-3 px-4">Account Status</th>
                    <th className="py-3 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-200">
                  {operators.map((op) => {
                    const isSelf = user?.uid === op.uid;
                    return (
                      <tr key={op.id} className="hover:bg-slate-50/70">
                        <td className="py-3.5 px-6">
                          <div className="font-semibold text-slate-900 flex items-center gap-1.5">
                            {op.role === 'super_admin' ? (
                              <Shield className="w-3.5 h-3.5 text-red-700" />
                            ) : (
                              <UserCheck className="w-3.5 h-3.5 text-slate-400" />
                            )}
                            {op.displayName}
                            {isSelf && <span className="text-slate-400 font-normal">(You)</span>}
                          </div>
                          <div className="text-slate-500 font-mono text-[11px] mt-0.5">
                            {op.email}
                          </div>
                        </td>
                        <td className="py-3.5 px-4 text-slate-600">
                          {op.department || '--'}
                        </td>
                        <td className="py-3.5 px-4">
                          {canManageAdminPanel && !isSelf ? (
                            <select
                              value={op.role}
                              onChange={(e) =>
                                onUpdateOperator(op.id, {
                                  role: e.target.value as RoleId,
                                })
                              }
                              className="px-2.5 py-1 text-xs border border-slate-300 rounded bg-white"
                            >
                              {ROLE_ORDER.map((rId) => (
                                <option key={rId} value={rId}>
                                  {rolePolicies[rId].label}
                                </option>
                              ))}
                            </select>
                          ) : (
                            <span className="font-medium text-slate-900">
                              {rolePolicies[op.role].label}
                            </span>
                          )}
                        </td>
                        <td className="py-3.5 px-4">
                          <span
                            className={
                              op.status === 'active'
                                ? 'text-emerald-700 font-medium'
                                : 'text-red-700 font-medium'
                            }
                          >
                            {op.status === 'active' ? 'Active' : 'Suspended'}
                          </span>
                        </td>
                        <td className="py-3.5 px-6 text-right whitespace-nowrap">
                          {canManageAdminPanel && !isSelf ? (
                            <div className="inline-flex items-center gap-3">
                              <button
                                type="button"
                                onClick={() =>
                                  onUpdateOperator(op.id, {
                                    status:
                                      op.status === 'active' ? 'suspended' : 'active',
                                  })
                                }
                                className="text-xs font-medium text-slate-700 hover:text-slate-950 cursor-pointer"
                              >
                                {op.status === 'active' ? 'Suspend' : 'Activate'}
                              </button>
                              <button
                                type="button"
                                onClick={() => onRemoveOperator(op.id)}
                                className="inline-flex items-center gap-1 text-xs font-medium text-red-700 hover:text-red-900 cursor-pointer"
                              >
                                <Trash2 className="w-3.5 h-3.5" />
                                Remove
                              </button>
                            </div>
                          ) : (
                            <span className="text-slate-400">Protected</span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </section>
        </div>
      )}

      {/* TAB 3: Immutable Activity Audit Log */}
      {subTab === 'audit' && (
        <section className="border border-slate-200 bg-white rounded-lg overflow-hidden">
          <div className="px-6 py-4 border-b border-slate-200 flex items-center justify-between gap-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Immutable Configuration Audit Log
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Append-only history of GUI configuration actions, CLI commands, and role updates
              </p>
            </div>
            {previewRole && (
              <span className="text-xs text-amber-700 font-medium">
                Previewing as: {rolePolicies[previewRole].label}
              </span>
            )}
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50/80 text-slate-600 font-medium">
                  <th className="py-3 px-6">Time</th>
                  <th className="py-3 px-4">Operator &amp; Role</th>
                  <th className="py-3 px-4">Target Device</th>
                  <th className="py-3 px-4">Action</th>
                  <th className="py-3 px-6">Summary</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {auditLogs.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="py-10 px-6 text-center text-sm text-slate-500">
                      No actions logged yet. Make any configuration change in Simple Setup, VLANs, ONTs, or Switch Ports to record an audit entry.
                    </td>
                  </tr>
                ) : (
                  auditLogs.map((log) => (
                    <tr key={log.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-6 font-mono text-slate-500 whitespace-nowrap tabular-nums">
                        {log.timestampText}
                      </td>
                      <td className="py-3 px-4 whitespace-nowrap">
                        <div className="font-mono text-slate-900">{log.actorEmail}</div>
                        <div className="text-[11px] text-slate-500">
                          {rolePolicies[log.actorRole]?.label ?? log.actorRole}
                        </div>
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-800 whitespace-nowrap">
                        {log.deviceName}
                      </td>
                      <td className="py-3 px-4 font-medium text-slate-900 whitespace-nowrap">
                        {log.action}
                      </td>
                      <td className="py-3 px-6 text-slate-600">{log.summary}</td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>
      )}
    </div>
  );
}
