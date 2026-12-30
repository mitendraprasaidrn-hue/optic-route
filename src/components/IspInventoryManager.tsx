import { useEffect, useMemo, useState } from 'react';
import {
  AlertTriangle,
  ArrowLeftRight,
  Download,
  Edit3,
  Package,
  Plus,
  Search,
  Trash2,
  X,
} from 'lucide-react';
import { formatMoney, SubscriberRecord } from '../types/isp';
import { ResellerBranchRecord } from '../types/ispHub';
import {
  INVENTORY_CATEGORIES,
  InventoryCategory,
  InventoryCondition,
  InventoryItem,
} from '../types/ispOps';
import {
  downloadTextFile,
  escapeCsvCell,
  nowTimestampString,
} from '../data/initialIspData';

const STORAGE_KEY = 'optiroute_isp_inventory_v1';

interface IspInventoryManagerProps {
  subscribers: SubscriberRecord[];
  branches: ResellerBranchRecord[];
  currencyCode?: string;
}

const CONDITIONS: InventoryCondition[] = [
  'New',
  'Deployed',
  'In Repair',
  'Faulty',
  'Retired',
];

const INITIAL_INVENTORY: InventoryItem[] = [
  {
    id: 'inv-1',
    sku: 'OLT-HW-5608T',
    name: 'Huawei SmartAX MA5608T Mini OLT',
    category: 'OLT Chassis',
    brand: 'Huawei',
    model: 'MA5608T',
    serialNumber: 'HW-MA5608-24091',
    macAddress: '48:57:02:AA:10:01',
    quantity: 2,
    unit: 'pcs',
    minStock: 1,
    unitCostNpr: 185000,
    condition: 'Deployed',
    branchName: 'HQ Kathmandu',
    assignedToType: 'POP / Site',
    assignedToName: 'Main NOC Rack A',
    warrantyExpiry: '2027-08-31',
    updatedAt: '2026-12-01 10:00',
    notes: 'Dual DC power, 2x MCUD1 control boards',
  },
  {
    id: 'inv-2',
    sku: 'RTR-MT-2116',
    name: 'MikroTik CCR2116-12G-4S+ Core Router',
    category: 'Core Router / BNG',
    brand: 'MikroTik',
    model: 'CCR2116-12G-4S+',
    serialNumber: 'MT-CCR2116-8821',
    macAddress: 'DC:2C:6E:44:21:16',
    quantity: 3,
    unit: 'pcs',
    minStock: 2,
    unitCostNpr: 128000,
    condition: 'New',
    branchName: 'HQ Kathmandu',
    assignedToType: 'Stock',
    assignedToName: 'Main Warehouse',
    warrantyExpiry: '2027-11-15',
    updatedAt: '2026-12-05 14:20',
    notes: 'Spare PPPoE NAS / CGNAT failover unit',
  },
  {
    id: 'inv-3',
    sku: 'ONT-HW-EG8145',
    name: 'Huawei Dual-Band Wi-Fi GPON ONT',
    category: 'Client ONT / ONU',
    brand: 'Huawei',
    model: 'EG8145V5',
    serialNumber: '48575443A9F01122',
    macAddress: 'A4:93:3F:11:22:33',
    quantity: 42,
    unit: 'pcs',
    minStock: 15,
    unitCostNpr: 4200,
    condition: 'New',
    branchName: 'HQ Kathmandu',
    assignedToType: 'Stock',
    assignedToName: 'Main Warehouse',
    warrantyExpiry: '2027-06-30',
    updatedAt: '2026-12-10 09:30',
    notes: 'AC1200 dual-band client CPE with 4x GE ports',
  },
  {
    id: 'inv-4',
    sku: 'RTR-TP-C6',
    name: 'TP-Link Archer C6 AC1200 Wi-Fi Router',
    category: 'Client Wi-Fi Router',
    brand: 'TP-Link',
    model: 'Archer C6 v4',
    serialNumber: 'TPL-C6-2026091',
    macAddress: 'C0:06:C3:88:12:44',
    quantity: 6,
    unit: 'pcs',
    minStock: 10,
    unitCostNpr: 3450,
    condition: 'New',
    branchName: 'Pokhara Branch',
    assignedToType: 'Stock',
    assignedToName: 'Pokhara Store',
    warrantyExpiry: '2027-04-20',
    updatedAt: '2026-12-12 16:05',
    notes: 'Low stock alert — reorder before month end',
  },
  {
    id: 'inv-5',
    sku: 'SFP-GPON-CPLUS',
    name: 'GPON OLT SFP C+ Optical Module',
    category: 'SFP / Transceiver',
    brand: 'Huawei',
    model: 'OSX001003',
    serialNumber: 'SFP-CPLUS-9034',
    macAddress: '',
    quantity: 8,
    unit: 'pcs',
    minStock: 10,
    unitCostNpr: 4800,
    condition: 'New',
    branchName: 'HQ Kathmandu',
    assignedToType: 'Stock',
    assignedToName: 'Optical Bin B2',
    warrantyExpiry: '2027-09-01',
    updatedAt: '2026-12-11 11:45',
    notes: 'TX +3 to +7 dBm, 1490nm/1310nm SC/UPC',
  },
  {
    id: 'inv-6',
    sku: 'SPL-PLC-1X8',
    name: 'PLC Optical Splitter 1:8 SC/APC',
    category: 'Optical Splitter',
    brand: 'FiberHome',
    model: 'PLC-1x8-SCAPC',
    serialNumber: 'FH-SPL-1008',
    macAddress: '',
    quantity: 35,
    unit: 'pcs',
    minStock: 12,
    unitCostNpr: 680,
    condition: 'New',
    branchName: 'HQ Kathmandu',
    assignedToType: 'Stock',
    assignedToName: 'Field Van #1',
    warrantyExpiry: '',
    updatedAt: '2026-12-14 08:15',
    notes: 'Outdoor distribution box cassette type',
  },
  {
    id: 'inv-7',
    sku: 'FBR-DROP-2C',
    name: 'FTTH 2-Core Armored Drop Cable Drum',
    category: 'Fiber Cable Drum (m)',
    brand: 'Corning / OEM',
    model: 'GJYXCH-2B6a1',
    serialNumber: 'DRM-2026-044',
    macAddress: '',
    quantity: 1850,
    unit: 'm',
    minStock: 1000,
    unitCostNpr: 22,
    condition: 'New',
    branchName: 'HQ Kathmandu',
    assignedToType: 'Stock',
    assignedToName: 'Cable Yard',
    warrantyExpiry: '',
    updatedAt: '2026-12-16 13:00',
    notes: 'G.657.A1 bend-insensitive outdoor drop fiber',
  },
  {
    id: 'inv-8',
    sku: 'UPS-OLT-3KVA',
    name: 'Online UPS 3kVA Rackmount + Battery Bank',
    category: 'UPS / Battery',
    brand: 'APC',
    model: 'SRT3000XLI',
    serialNumber: 'APC-3K-77290',
    macAddress: '',
    quantity: 2,
    unit: 'pcs',
    minStock: 1,
    unitCostNpr: 92000,
    condition: 'Deployed',
    branchName: 'HQ Kathmandu',
    assignedToType: 'POP / Site',
    assignedToName: 'Core Server Room',
    warrantyExpiry: '2028-02-28',
    updatedAt: '2026-12-08 17:40',
    notes: '4-hour backup runtime for OLT & BNG rack',
  },
];

function loadInventory(): InventoryItem[] {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_INVENTORY;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) return parsed;
  } catch {
    // Ignore storage read errors
  }
  return INITIAL_INVENTORY;
}

function createEmptyItem(defaultBranch: string): InventoryItem {
  return {
    id: '',
    sku: '',
    name: '',
    category: 'Client ONT / ONU',
    brand: '',
    model: '',
    serialNumber: '',
    macAddress: '',
    quantity: 1,
    unit: 'pcs',
    minStock: 5,
    unitCostNpr: 0,
    condition: 'New',
    branchName: defaultBranch,
    assignedToType: 'Stock',
    assignedToName: 'Main Warehouse',
    warrantyExpiry: '',
    updatedAt: nowTimestampString(),
    notes: '',
  };
}

export function IspInventoryManager({
  subscribers,
  branches,
  currencyCode = 'NPR',
}: IspInventoryManagerProps) {
  const [items, setItems] = useState<InventoryItem[]>(() => loadInventory());
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('ALL');
  const [conditionFilter, setConditionFilter] = useState<string>('ALL');
  const [lowStockOnly, setLowStockOnly] = useState(false);

  const [editingItem, setEditingItem] = useState<InventoryItem | null>(null);
  const [assigningItem, setAssigningItem] = useState<InventoryItem | null>(null);
  const [assignTargetType, setAssignTargetType] = useState<'Stock' | 'Subscriber' | 'POP / Site' | 'Staff'>('Subscriber');
  const [assignSubscriberId, setAssignSubscriberId] = useState('');
  const [assignCustomName, setAssignCustomName] = useState('');
  const [toast, setToast] = useState<string | null>(null);

  const defaultBranch = branches[0]?.name ?? 'HQ Kathmandu';

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(items));
    } catch {
      // Ignore quota errors
    }
  }, [items]);

  function notify(msg: string) {
    setToast(msg);
    window.setTimeout(() => setToast(null), 2800);
  }

  const stats = useMemo(() => {
    const totalSkus = items.length;
    const totalUnits = items.reduce((sum, i) => sum + (Number(i.quantity) || 0), 0);
    const lowStock = items.filter((i) => i.quantity <= i.minStock && i.condition !== 'Retired').length;
    const deployed = items.filter((i) => i.condition === 'Deployed' || i.assignedToType === 'Subscriber').length;
    const totalValue = items.reduce(
      (sum, i) => sum + (Number(i.quantity) || 0) * (Number(i.unitCostNpr) || 0),
      0
    );
    return { totalSkus, totalUnits, lowStock, deployed, totalValue };
  }, [items]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((item) => {
      if (categoryFilter !== 'ALL' && item.category !== categoryFilter) return false;
      if (conditionFilter !== 'ALL' && item.condition !== conditionFilter) return false;
      if (lowStockOnly && item.quantity > item.minStock) return false;
      if (!q) return true;
      return (
        item.name.toLowerCase().includes(q) ||
        item.sku.toLowerCase().includes(q) ||
        item.brand.toLowerCase().includes(q) ||
        item.model.toLowerCase().includes(q) ||
        item.serialNumber.toLowerCase().includes(q) ||
        item.macAddress.toLowerCase().includes(q) ||
        item.assignedToName.toLowerCase().includes(q) ||
        item.branchName.toLowerCase().includes(q)
      );
    });
  }, [items, search, categoryFilter, conditionFilter, lowStockOnly]);

  function handleSaveItem() {
    if (!editingItem) return;
    if (!editingItem.name.trim() || !editingItem.sku.trim()) {
      notify('Please enter both SKU and Item Name.');
      return;
    }
    const ts = nowTimestampString();
    const record: InventoryItem = {
      ...editingItem,
      id: editingItem.id || `inv-${Date.now()}`,
      sku: editingItem.sku.trim().toUpperCase(),
      name: editingItem.name.trim(),
      quantity: Math.max(0, Number(editingItem.quantity) || 0),
      minStock: Math.max(0, Number(editingItem.minStock) || 0),
      unitCostNpr: Math.max(0, Number(editingItem.unitCostNpr) || 0),
      updatedAt: ts,
    };
    setItems((prev) => {
      const exists = prev.some((x) => x.id === record.id);
      return exists ? prev.map((x) => (x.id === record.id ? record : x)) : [record, ...prev];
    });
    setEditingItem(null);
    notify(`Saved "${record.name}" to inventory.`);
  }

  function handleDeleteItem(id: string, name: string) {
    setItems((prev) => prev.filter((x) => x.id !== id));
    notify(`Removed "${name}" from inventory.`);
  }

  function handleAdjustQty(id: string, delta: number) {
    setItems((prev) =>
      prev.map((x) =>
        x.id === id
          ? {
              ...x,
              quantity: Math.max(0, x.quantity + delta),
              updatedAt: nowTimestampString(),
            }
          : x
      )
    );
  }

  function openAssignModal(item: InventoryItem) {
    setAssigningItem(item);
    setAssignTargetType(item.assignedToType === 'Stock' ? 'Subscriber' : 'Stock');
    setAssignSubscriberId(subscribers[0]?.id ?? '');
    setAssignCustomName(item.assignedToName || 'Main Warehouse');
  }

  function handleConfirmAssign() {
    if (!assigningItem) return;
    let nextName = assignCustomName.trim() || 'Main Warehouse';
    let nextCondition: InventoryCondition = assigningItem.condition;
    if (assignTargetType === 'Subscriber') {
      const sub = subscribers.find((s) => s.id === assignSubscriberId);
      nextName = sub ? `${sub.fullName} (${sub.username})` : nextName;
      nextCondition = 'Deployed';
    } else if (assignTargetType === 'Stock') {
      nextName = assignCustomName.trim() || 'Main Warehouse';
      nextCondition = 'New';
    } else if (assignTargetType === 'POP / Site') {
      nextCondition = 'Deployed';
    }

    setItems((prev) =>
      prev.map((x) =>
        x.id === assigningItem.id
          ? {
              ...x,
              assignedToType: assignTargetType,
              assignedToName: nextName,
              condition: nextCondition,
              updatedAt: nowTimestampString(),
            }
          : x
      )
    );
    notify(`Updated assignment for "${assigningItem.name}" → ${nextName}.`);
    setAssigningItem(null);
  }

  function handleExportCsv() {
    const headers = [
      'SKU',
      'Name',
      'Category',
      'Brand',
      'Model',
      'Serial Number',
      'MAC Address',
      'Quantity',
      'Unit',
      'Min Stock',
      'Unit Cost (NPR)',
      'Total Value (NPR)',
      'Condition',
      'Branch',
      'Assigned Type',
      'Assigned To',
      'Warranty Expiry',
      'Updated At',
      'Notes',
    ];
    const rows = filtered.map((i) =>
      [
        i.sku,
        i.name,
        i.category,
        i.brand,
        i.model,
        i.serialNumber,
        i.macAddress,
        i.quantity,
        i.unit,
        i.minStock,
        i.unitCostNpr,
        i.quantity * i.unitCostNpr,
        i.condition,
        i.branchName,
        i.assignedToType,
        i.assignedToName,
        i.warrantyExpiry,
        i.updatedAt,
        i.notes,
      ]
        .map(escapeCsvCell)
        .join(',')
    );
    downloadTextFile(
      `optiroute-isp-inventory-${new Date().toISOString().slice(0, 10)}.csv`,
      [headers.map(escapeCsvCell).join(','), ...rows].join('\n'),
      'text/csv;charset=utf-8'
    );
    notify(`Exported ${filtered.length} inventory rows to CSV.`);
  }

  return (
    <div className="space-y-5">
      {toast && (
        <div className="fixed bottom-5 right-5 z-50 rounded-lg border border-slate-200 bg-slate-900 px-4 py-2.5 text-sm font-medium text-white shadow-lg">
          {toast}
        </div>
      )}

      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h2 className="text-xl font-semibold text-slate-900 flex items-center gap-2">
            <Package className="w-5 h-5 text-indigo-600" />
            Hardware &amp; Client CPE Inventory
          </h2>
          <p className="text-sm text-slate-500 mt-0.5">
            Track OLTs, core routers, client Wi-Fi ONTs, SFPs, splitters, fiber drums, and subscriber device assignments.
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={handleExportCsv}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
          >
            <Download className="w-3.5 h-3.5" />
            Export CSV
          </button>
          <button
            type="button"
            onClick={() => setEditingItem(createEmptyItem(defaultBranch))}
            className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
          >
            <Plus className="w-3.5 h-3.5" />
            Add Inventory Item
          </button>
        </div>
      </div>

      {/* KPI Strip */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-3">
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Total SKUs</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalSkus}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Total Units</p>
          <p className="mt-1 text-2xl font-semibold text-slate-900">{stats.totalUnits.toLocaleString()}</p>
        </div>
        <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-amber-700">Low Stock Alerts</p>
          <p className="mt-1 text-2xl font-semibold text-amber-900">{stats.lowStock}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Deployed / Assigned</p>
          <p className="mt-1 text-2xl font-semibold text-emerald-700">{stats.deployed}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-white p-3.5 col-span-2 lg:col-span-1">
          <p className="text-[11px] font-medium uppercase tracking-wide text-slate-500">Stock Valuation</p>
          <p className="mt-1 text-xl font-semibold text-slate-900">{formatMoney(stats.totalValue, currencyCode)}</p>
        </div>
      </div>

      {/* Filters */}
      <div className="rounded-xl border border-slate-200 bg-white p-3.5 flex flex-col gap-3 lg:flex-row lg:items-center">
        <div className="relative flex-1">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
          <input
            type="text"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Search SKU, device name, brand, serial, MAC, or subscriber..."
            className="w-full rounded-lg border border-slate-200 pl-9 pr-3 py-2 text-sm text-slate-900 focus:outline-none focus:ring-2 focus:ring-indigo-500"
          />
        </div>
        <div className="flex flex-wrap items-center gap-2">
          <select
            value={categoryFilter}
            onChange={(e) => setCategoryFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="ALL">All Categories</option>
            {INVENTORY_CATEGORIES.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <select
            value={conditionFilter}
            onChange={(e) => setConditionFilter(e.target.value)}
            className="rounded-lg border border-slate-200 bg-white px-3 py-2 text-xs text-slate-700"
          >
            <option value="ALL">All Conditions</option>
            {CONDITIONS.map((c) => (
              <option key={c} value={c}>{c}</option>
            ))}
          </select>
          <label className="inline-flex items-center gap-1.5 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-xs font-medium text-slate-700 cursor-pointer">
            <input
              type="checkbox"
              checked={lowStockOnly}
              onChange={(e) => setLowStockOnly(e.target.checked)}
              className="rounded border-slate-300 text-amber-600 focus:ring-amber-500"
            />
            Low Stock Only
          </label>
        </div>
      </div>

      {/* Inventory Table */}
      <div className="rounded-xl border border-slate-200 bg-white overflow-hidden">
        <div className="overflow-x-auto">
          <table className="w-full text-left text-xs">
            <thead className="bg-slate-50 border-b border-slate-200 text-slate-500 uppercase tracking-wide">
              <tr>
                <th className="py-3 px-4 font-medium">SKU / Item</th>
                <th className="py-3 px-3 font-medium">Category</th>
                <th className="py-3 px-3 font-medium">Serial / MAC</th>
                <th className="py-3 px-3 font-medium">Qty</th>
                <th className="py-3 px-3 font-medium">Unit Cost</th>
                <th className="py-3 px-3 font-medium">Condition</th>
                <th className="py-3 px-3 font-medium">Location / Assigned</th>
                <th className="py-3 px-4 font-medium text-right">Actions</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filtered.length === 0 ? (
                <tr>
                  <td colSpan={8} className="py-10 text-center text-sm text-slate-400">
                    No inventory items match your filters.
                  </td>
                </tr>
              ) : (
                filtered.map((item) => {
                  const isLow = item.quantity <= item.minStock && item.condition !== 'Retired';
                  return (
                    <tr key={item.id} className="hover:bg-slate-50/70">
                      <td className="py-3 px-4">
                        <div className="font-semibold text-slate-900">{item.name}</div>
                        <div className="text-[11px] text-slate-500 font-mono mt-0.5">
                          {item.sku} · {item.brand} {item.model}
                        </div>
                      </td>
                      <td className="py-3 px-3 text-slate-700">{item.category}</td>
                      <td className="py-3 px-3 font-mono text-[11px] text-slate-600">
                        <div>{item.serialNumber || '—'}</div>
                        {item.macAddress && <div className="text-slate-400">{item.macAddress}</div>}
                      </td>
                      <td className="py-3 px-3">
                        <div className="flex items-center gap-1.5">
                          <button
                            type="button"
                            onClick={() => handleAdjustQty(item.id, -1)}
                            className="w-6 h-6 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                            title="Decrease stock"
                          >
                            -
                          </button>
                          <span className={`min-w-[46px] text-center font-semibold ${isLow ? 'text-amber-700' : 'text-slate-900'}`}>
                            {item.quantity} {item.unit}
                          </span>
                          <button
                            type="button"
                            onClick={() => handleAdjustQty(item.id, 1)}
                            className="w-6 h-6 rounded border border-slate-200 bg-white text-slate-600 hover:bg-slate-100 font-semibold cursor-pointer"
                            title="Increase stock"
                          >
                            +
                          </button>
                        </div>
                        {isLow && (
                          <div className="mt-1 inline-flex items-center gap-1 text-[10px] font-medium text-amber-700">
                            <AlertTriangle className="w-3 h-3" />
                            Min {item.minStock}
                          </div>
                        )}
                      </td>
                      <td className="py-3 px-3 text-slate-800 whitespace-nowrap">
                        <div>{formatMoney(item.unitCostNpr, currencyCode)}</div>
                        <div className="text-[10px] text-slate-400">
                          Total: {formatMoney(item.unitCostNpr * item.quantity, currencyCode)}
                        </div>
                      </td>
                      <td className="py-3 px-3">
                        <span
                          className={`inline-flex rounded-full px-2 py-0.5 text-[11px] font-medium ${
                            item.condition === 'New'
                              ? 'bg-sky-50 text-sky-700 border border-sky-200'
                              : item.condition === 'Deployed'
                              ? 'bg-emerald-50 text-emerald-700 border border-emerald-200'
                              : item.condition === 'In Repair'
                              ? 'bg-amber-50 text-amber-700 border border-amber-200'
                              : item.condition === 'Faulty'
                              ? 'bg-rose-50 text-rose-700 border border-rose-200'
                              : 'bg-slate-100 text-slate-600 border border-slate-200'
                          }`}
                        >
                          {item.condition}
                        </span>
                      </td>
                      <td className="py-3 px-3">
                        <div className="font-medium text-slate-800">{item.assignedToName || '—'}</div>
                        <div className="text-[11px] text-slate-500">
                          {item.assignedToType} · {item.branchName}
                        </div>
                      </td>
                      <td className="py-3 px-4 text-right whitespace-nowrap">
                        <div className="inline-flex items-center gap-1">
                          <button
                            type="button"
                            onClick={() => openAssignModal(item)}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-indigo-50 hover:text-indigo-700 cursor-pointer"
                            title="Assign to Subscriber / Return to Stock"
                          >
                            <ArrowLeftRight className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => setEditingItem({ ...item })}
                            className="p-1.5 rounded-md border border-slate-200 text-slate-600 hover:bg-slate-100 cursor-pointer"
                            title="Edit Item"
                          >
                            <Edit3 className="w-3.5 h-3.5" />
                          </button>
                          <button
                            type="button"
                            onClick={() => handleDeleteItem(item.id, item.name)}
                            className="p-1.5 rounded-md border border-slate-200 text-rose-600 hover:bg-rose-50 cursor-pointer"
                            title="Delete Item"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </td>
                    </tr>
                  );
                })
              )}
            </tbody>
          </table>
        </div>
      </div>

      {/* Add / Edit Modal */}
      {editingItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-2xl rounded-2xl bg-white shadow-2xl border border-slate-200 max-h-[90vh] flex flex-col overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">
                {editingItem.id ? 'Edit Inventory Item' : 'Add New Inventory Item'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 hover:text-slate-600 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 overflow-y-auto grid grid-cols-1 sm:grid-cols-2 gap-3.5 text-sm">
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">SKU *</span>
                <input
                  type="text"
                  value={editingItem.sku}
                  onChange={(e) => setEditingItem({ ...editingItem, sku: e.target.value })}
                  placeholder="ONT-HW-EG8145"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Item Name *</span>
                <input
                  type="text"
                  value={editingItem.name}
                  onChange={(e) => setEditingItem({ ...editingItem, name: e.target.value })}
                  placeholder="Dual-Band Wi-Fi ONT"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Category</span>
                <select
                  value={editingItem.category}
                  onChange={(e) => setEditingItem({ ...editingItem, category: e.target.value as InventoryCategory })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {INVENTORY_CATEGORIES.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Condition</span>
                <select
                  value={editingItem.condition}
                  onChange={(e) => setEditingItem({ ...editingItem, condition: e.target.value as InventoryCondition })}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  {CONDITIONS.map((c) => (
                    <option key={c} value={c}>{c}</option>
                  ))}
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Brand</span>
                <input
                  type="text"
                  value={editingItem.brand}
                  onChange={(e) => setEditingItem({ ...editingItem, brand: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Model</span>
                <input
                  type="text"
                  value={editingItem.model}
                  onChange={(e) => setEditingItem({ ...editingItem, model: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Serial Number</span>
                <input
                  type="text"
                  value={editingItem.serialNumber}
                  onChange={(e) => setEditingItem({ ...editingItem, serialNumber: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">MAC Address</span>
                <input
                  type="text"
                  value={editingItem.macAddress}
                  onChange={(e) => setEditingItem({ ...editingItem, macAddress: e.target.value })}
                  placeholder="AA:BB:CC:DD:EE:FF"
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm font-mono"
                />
              </label>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Quantity</span>
                  <input
                    type="number"
                    min={0}
                    value={editingItem.quantity}
                    onChange={(e) => setEditingItem({ ...editingItem, quantity: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Unit</span>
                  <input
                    type="text"
                    value={editingItem.unit}
                    onChange={(e) => setEditingItem({ ...editingItem, unit: e.target.value })}
                    placeholder="pcs / m"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <div className="grid grid-cols-2 gap-2">
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Min Stock Alert</span>
                  <input
                    type="number"
                    min={0}
                    value={editingItem.minStock}
                    onChange={(e) => setEditingItem({ ...editingItem, minStock: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
                <label className="space-y-1">
                  <span className="text-xs font-medium text-slate-600">Unit Cost ({currencyCode})</span>
                  <input
                    type="number"
                    min={0}
                    value={editingItem.unitCostNpr}
                    onChange={(e) => setEditingItem({ ...editingItem, unitCostNpr: Number(e.target.value) })}
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              </div>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Branch / POP</span>
                <input
                  type="text"
                  value={editingItem.branchName}
                  onChange={(e) => setEditingItem({ ...editingItem, branchName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Warranty Expiry</span>
                <input
                  type="date"
                  value={editingItem.warrantyExpiry}
                  onChange={(e) => setEditingItem({ ...editingItem, warrantyExpiry: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Assigned Type</span>
                <select
                  value={editingItem.assignedToType}
                  onChange={(e) =>
                    setEditingItem({
                      ...editingItem,
                      assignedToType: e.target.value as InventoryItem['assignedToType'],
                    })
                  }
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="Stock">Stock</option>
                  <option value="Subscriber">Subscriber</option>
                  <option value="POP / Site">POP / Site</option>
                  <option value="Staff">Staff</option>
                </select>
              </label>
              <label className="space-y-1">
                <span className="text-xs font-medium text-slate-600">Assigned To / Warehouse</span>
                <input
                  type="text"
                  value={editingItem.assignedToName}
                  onChange={(e) => setEditingItem({ ...editingItem, assignedToName: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
              <label className="space-y-1 sm:col-span-2">
                <span className="text-xs font-medium text-slate-600">Notes</span>
                <textarea
                  rows={2}
                  value={editingItem.notes}
                  onChange={(e) => setEditingItem({ ...editingItem, notes: e.target.value })}
                  className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                />
              </label>
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setEditingItem(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleSaveItem}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                Save Item
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Assign / Return Modal */}
      {assigningItem && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4">
          <div className="w-full max-w-md rounded-2xl bg-white shadow-2xl border border-slate-200 overflow-hidden">
            <div className="flex items-center justify-between border-b border-slate-200 px-5 py-4">
              <h3 className="text-base font-semibold text-slate-900">Assign or Return Device</h3>
              <button
                type="button"
                onClick={() => setAssigningItem(null)}
                className="p-1 rounded-lg text-slate-400 hover:bg-slate-100 cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <div className="p-5 space-y-3.5 text-sm">
              <div className="rounded-lg bg-slate-50 border border-slate-200 p-3">
                <p className="font-semibold text-slate-900">{assigningItem.name}</p>
                <p className="text-xs text-slate-500 font-mono mt-0.5">{assigningItem.sku} · {assigningItem.serialNumber || 'No Serial'}</p>
              </div>
              <label className="block space-y-1">
                <span className="text-xs font-medium text-slate-600">Target</span>
                <select
                  value={assignTargetType}
                  onChange={(e) => setAssignTargetType(e.target.value as typeof assignTargetType)}
                  className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                >
                  <option value="Subscriber">Assign to Subscriber</option>
                  <option value="Stock">Return to Warehouse Stock</option>
                  <option value="POP / Site">Deploy to POP / Site</option>
                  <option value="Staff">Issue to Field Staff</option>
                </select>
              </label>
              {assignTargetType === 'Subscriber' && subscribers.length > 0 ? (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600">Select Subscriber</span>
                  <select
                    value={assignSubscriberId}
                    onChange={(e) => setAssignSubscriberId(e.target.value)}
                    className="w-full rounded-lg border border-slate-200 bg-white px-3 py-2 text-sm"
                  >
                    {subscribers.map((s) => (
                      <option key={s.id} value={s.id}>
                        {s.fullName} — {s.username} ({s.accountCode})
                      </option>
                    ))}
                  </select>
                </label>
              ) : (
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-slate-600">Location / Person Name</span>
                  <input
                    type="text"
                    value={assignCustomName}
                    onChange={(e) => setAssignCustomName(e.target.value)}
                    placeholder="Main Warehouse / Field Van #1"
                    className="w-full rounded-lg border border-slate-200 px-3 py-2 text-sm"
                  />
                </label>
              )}
            </div>
            <div className="flex items-center justify-end gap-2 border-t border-slate-200 px-5 py-3.5 bg-slate-50">
              <button
                type="button"
                onClick={() => setAssigningItem(null)}
                className="rounded-lg border border-slate-200 bg-white px-4 py-2 text-xs font-medium text-slate-700 cursor-pointer"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmAssign}
                className="rounded-lg bg-indigo-600 px-4 py-2 text-xs font-medium text-white hover:bg-indigo-700 cursor-pointer"
              >
                Update Assignment
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
