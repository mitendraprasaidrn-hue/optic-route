import { useMemo, useState } from 'react';
import { Download, Plus, Printer, Search, Trash2, X } from 'lucide-react';
import { NetworkDevice } from '../types/network';
import { IspTicket, TicketCategory, TicketSeverity, TicketStatus } from '../types/isp';
import { downloadTextFile, escapeCsvCell, nowTimestampString } from '../data/initialIspData';

interface IspTicketManagerProps {
  ispName: string;
  devices: NetworkDevice[];
  tickets: IspTicket[];
  authorName: string;
  onAddTicket: (ticket: IspTicket) => void;
  onUpdateTicket: (ticket: IspTicket) => void;
  onDeleteTicket: (id: string) => void;
}

const CATEGORIES: TicketCategory[] = [
  'Fiber Cut / LOS',
  'Slow Speed',
  'PPPoE / Auth',
  'Power / UPS',
  'BGP / Upstream',
  'Firewall / DDoS',
  'Billing / Suspend',
  'Hardware / Port',
];

export function IspTicketManager({ ispName, devices, tickets, authorName, onAddTicket, onUpdateTicket, onDeleteTicket }: IspTicketManagerProps) {
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'All' | TicketStatus>('All');
  const [severityFilter, setSeverityFilter] = useState<'All' | TicketSeverity>('All');
  const [selectedTicketId, setSelectedTicketId] = useState<string | null>(tickets[0]?.id ?? null);
  const [showCreate, setShowCreate] = useState(false);

  const [title, setTitle] = useState('');
  const [category, setCategory] = useState<TicketCategory>('Fiber Cut / LOS');
  const [severity, setSeverity] = useState<TicketSeverity>('High');
  const [deviceId, setDeviceId] = useState(devices[0]?.id ?? '');
  const [subscriberRef, setSubscriberRef] = useState('');
  const [location, setLocation] = useState('');
  const [assignedTo, setAssignedTo] = useState('NOC L1');
  const [description, setDescription] = useState('');
  const [newNote, setNewNote] = useState('');

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return tickets.filter((t) => {
      if (statusFilter !== 'All' && t.status !== statusFilter) return false;
      if (severityFilter !== 'All' && t.severity !== severityFilter) return false;
      if (!q) return true;
      return t.ticketNumber.toLowerCase().includes(q) || t.title.toLowerCase().includes(q) || t.deviceName.toLowerCase().includes(q) || t.subscriberRef.toLowerCase().includes(q) || t.assignedTo.toLowerCase().includes(q);
    });
  }, [tickets, search, statusFilter, severityFilter]);

  const selectedTicket = useMemo(() => tickets.find((t) => t.id === selectedTicketId) ?? filtered[0] ?? null, [tickets, selectedTicketId, filtered]);

  function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) return;
    const dev = devices.find((d) => d.id === deviceId) ?? devices[0];
    const ts = nowTimestampString();
    const ticket: IspTicket = {
      id: `tkt-${Date.now()}`,
      ticketNumber: `INC-${2404 + tickets.length}`,
      title: title.trim(),
      category,
      severity,
      status: 'Open',
      deviceId: dev?.id ?? '',
      deviceName: dev?.hostname ?? 'General',
      subscriberRef: subscriberRef.trim() || 'Network-wide',
      location: location.trim() || 'POP / Field',
      assignedTo: assignedTo.trim() || 'NOC L1',
      createdAt: ts,
      updatedAt: ts,
      description: description.trim(),
      notes: [],
    };
    onAddTicket(ticket);
    setSelectedTicketId(ticket.id);
    setTitle('');
    setSubscriberRef('');
    setLocation('');
    setDescription('');
    setShowCreate(false);
  }

  function handleAddNote(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedTicket || !newNote.trim()) return;
    const ts = nowTimestampString();
    onUpdateTicket({ ...selectedTicket, updatedAt: ts, notes: [...selectedTicket.notes, { id: `tn-${Date.now()}`, author: authorName, timestamp: ts, text: newNote.trim() }] });
    setNewNote('');
  }

  function handleExportCsv() {
    const header = ['Ticket', 'Title', 'Category', 'Severity', 'Status', 'Device', 'Ref', 'Assigned', 'Updated'];
    const rows = filtered.map((t) => [t.ticketNumber, t.title, t.category, t.severity, t.status, t.deviceName, t.subscriberRef, t.assignedTo, t.updatedAt]);
    downloadTextFile('optiroute-isp-tickets.csv', [header, ...rows].map((r) => r.map(escapeCsvCell).join(',')).join('\n'), 'text/csv;charset=utf-8');
  }

  return (
    <div className="space-y-6 max-w-[1440px] mx-auto">
      <div className="flex flex-wrap items-end justify-between gap-4 border-b border-slate-200 pb-4">
        <div><h1 className="text-2xl font-semibold tracking-tight text-slate-900">Fault Tickets &amp; Shift Handover Log</h1><p className="text-sm text-slate-600 mt-1">{ispName} · Track fiber cuts, DDoS events, PPPoE faults, field technician assignments, and shift notes.</p></div>
        <div className="flex flex-wrap items-center gap-2">
          <button type="button" onClick={() => window.print()} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"><Printer className="w-3.5 h-3.5" />Print Handover</button>
          <button type="button" onClick={handleExportCsv} className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-slate-700 bg-white border border-slate-300 hover:bg-slate-50 rounded-md whitespace-nowrap cursor-pointer"><Download className="w-3.5 h-3.5" />Export CSV</button>
          <button type="button" onClick={() => setShowCreate((p) => !p)} className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium text-white bg-red-700 hover:bg-red-800 rounded-md whitespace-nowrap cursor-pointer"><Plus className="w-3.5 h-3.5" />New Fault Ticket</button>
        </div>
      </div>

      <div className="grid grid-cols-3 border border-slate-200 rounded-lg bg-white divide-x divide-slate-200">
        <div className="p-4"><div className="text-xs text-slate-500 font-medium">Open</div><div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{tickets.filter((t) => t.status === 'Open').length}</div></div>
        <div className="p-4"><div className="text-xs text-slate-500 font-medium">In Progress</div><div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{tickets.filter((t) => t.status === 'In Progress').length}</div></div>
        <div className="p-4"><div className="text-xs text-slate-500 font-medium">Resolved</div><div className="mt-1 text-2xl font-semibold font-mono text-slate-900 tabular-nums">{tickets.filter((t) => t.status === 'Resolved').length}</div></div>
      </div>

      {showCreate && (
        <form onSubmit={handleCreate} className="bg-white border border-slate-200 rounded-lg p-5 space-y-4 text-xs">
          <div className="flex items-center justify-between"><h2 className="text-sm font-semibold text-slate-900">Log New ISP Incident / Maintenance Ticket</h2><button type="button" onClick={() => setShowCreate(false)} className="text-slate-400 hover:text-slate-700 cursor-pointer"><X className="w-4 h-4" /></button></div>
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            <label className="space-y-1 sm:col-span-2"><span className="text-slate-600 font-medium">Incident Title *</span><input required value={title} onChange={(e) => setTitle(e.target.value)} placeholder="e.g., Feeder fiber cut on Route B" className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
            <label className="space-y-1"><span className="text-slate-600 font-medium">Category</span><select value={category} onChange={(e) => setCategory(e.target.value as TicketCategory)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">{CATEGORIES.map((c) => <option key={c}>{c}</option>)}</select></label>
            <label className="space-y-1"><span className="text-slate-600 font-medium">Severity</span><select value={severity} onChange={(e) => setSeverity(e.target.value as TicketSeverity)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white"><option>Critical</option><option>High</option><option>Medium</option><option>Low</option></select></label>
            <label className="space-y-1"><span className="text-slate-600 font-medium">Affected Device</span><select value={deviceId} onChange={(e) => setDeviceId(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md bg-white">{devices.map((d) => <option key={d.id} value={d.id}>{d.hostname} ({d.vendor})</option>)}</select></label>
            <label className="space-y-1"><span className="text-slate-600 font-medium">Subscriber / Prefix Ref</span><input value={subscriberRef} onChange={(e) => setSubscriberRef(e.target.value)} placeholder="ISP-1001 or PON 0/1/1" className="w-full px-3 py-2 border border-slate-300 rounded-md font-mono" /></label>
            <label className="space-y-1"><span className="text-slate-600 font-medium">Location / POP</span><input value={location} onChange={(e) => setLocation(e.target.value)} placeholder="Sector / Junction" className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
            <label className="space-y-1"><span className="text-slate-600 font-medium">Assigned Team</span><input value={assignedTo} onChange={(e) => setAssignedTo(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
          </div>
          <label className="block space-y-1"><span className="text-slate-600 font-medium">Details</span><textarea rows={2} value={description} onChange={(e) => setDescription(e.target.value)} className="w-full px-3 py-2 border border-slate-300 rounded-md" /></label>
          <div className="flex justify-end gap-2"><button type="button" onClick={() => setShowCreate(false)} className="px-3.5 py-2 border border-slate-300 rounded-md cursor-pointer">Cancel</button><button type="submit" className="px-4 py-2 text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer">Create Ticket</button></div>
        </form>
      )}

      <div className="grid grid-cols-1 xl:grid-cols-5 gap-6 items-start">
        <div className="xl:col-span-3 bg-white border border-slate-200 rounded-lg overflow-hidden">
          <div className="p-3.5 border-b border-slate-200 flex flex-wrap items-center gap-2">
            <div className="relative flex-1 min-w-[200px]"><Search className="w-3.5 h-3.5 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" /><input value={search} onChange={(e) => setSearch(e.target.value)} placeholder="Search tickets..." className="w-full pl-8 pr-3 py-1.5 text-xs border border-slate-300 rounded-md" /></div>
            <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as 'All' | TicketStatus)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"><option value="All">All Statuses</option><option value="Open">Open</option><option value="In Progress">In Progress</option><option value="Resolved">Resolved</option></select>
            <select value={severityFilter} onChange={(e) => setSeverityFilter(e.target.value as 'All' | TicketSeverity)} className="px-2.5 py-1.5 text-xs border border-slate-300 rounded-md bg-white"><option value="All">All Severities</option><option value="Critical">Critical</option><option value="High">High</option><option value="Medium">Medium</option><option value="Low">Low</option></select>
          </div>
          <div className="divide-y divide-slate-100">
            {filtered.length === 0 ? (
              <div className="p-8 text-center text-sm text-slate-500">No fault tickets match the filters.</div>
            ) : (
              filtered.map((t) => (
                <button key={t.id} type="button" onClick={() => setSelectedTicketId(t.id)} className={`w-full text-left p-4 transition-colors cursor-pointer ${selectedTicket?.id === t.id ? 'bg-slate-50' : 'hover:bg-slate-50/70'}`}>
                  <div className="flex items-start justify-between gap-2">
                    <div className="min-w-0"><div className="text-xs font-semibold text-slate-900 truncate">{t.ticketNumber} · {t.title}</div><div className="text-[11px] text-slate-500 mt-1 font-mono">{t.deviceName} · {t.category} · {t.assignedTo}</div></div>
                    <span className={`text-[11px] font-semibold whitespace-nowrap ${t.severity === 'Critical' ? 'text-red-700' : t.severity === 'High' ? 'text-amber-700' : 'text-slate-600'}`}>{t.severity}</span>
                  </div>
                  <div className="mt-1.5 text-[11px] text-slate-500 flex items-center justify-between"><span>Status: <strong className="text-slate-800">{t.status}</strong></span><span className="font-mono tabular-nums">{t.updatedAt}</span></div>
                </button>
              ))
            )}
          </div>
        </div>

        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-lg p-5 space-y-4">
          {!selectedTicket ? (
            <p className="text-xs text-slate-500">Select a ticket to view details and post engineer updates.</p>
          ) : (
            <>
              <div className="flex items-start justify-between gap-2 border-b border-slate-200 pb-3">
                <div><div className="text-xs font-mono text-slate-500">{selectedTicket.ticketNumber} · {selectedTicket.category}</div><h2 className="text-base font-semibold text-slate-900 mt-0.5">{selectedTicket.title}</h2></div>
                <button type="button" onClick={() => onDeleteTicket(selectedTicket.id)} className="text-slate-400 hover:text-red-700 cursor-pointer" aria-label="Delete ticket"><Trash2 className="w-4 h-4" /></button>
              </div>
              <div className="flex flex-wrap items-center gap-2 text-xs">
                <span className="text-slate-500 font-medium">Status:</span>
                {(['Open', 'In Progress', 'Resolved'] as const).map((st) => (
                  <button key={st} type="button" onClick={() => onUpdateTicket({ ...selectedTicket, status: st, updatedAt: nowTimestampString() })} className={`px-2.5 py-1 rounded-md border text-xs font-medium cursor-pointer ${selectedTicket.status === st ? 'bg-slate-900 text-white border-slate-900' : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'}`}>{st}</button>
                ))}
              </div>
              <div className="text-xs space-y-1.5 text-slate-700">
                <div><strong>Device:</strong> <span className="font-mono">{selectedTicket.deviceName}</span></div>
                <div><strong>Reference:</strong> <span className="font-mono">{selectedTicket.subscriberRef}</span></div>
                <div><strong>Location:</strong> {selectedTicket.location}</div>
                <div><strong>Assigned To:</strong> {selectedTicket.assignedTo}</div>
                {selectedTicket.description && <p className="pt-2 text-slate-600 leading-relaxed">{selectedTicket.description}</p>}
              </div>
              <div className="border-t border-slate-200 pt-3 space-y-2.5">
                <div className="text-xs font-semibold text-slate-900">Engineer Timeline ({selectedTicket.notes.length})</div>
                {selectedTicket.notes.length === 0 ? (
                  <p className="text-xs text-slate-500">No updates posted yet.</p>
                ) : (
                  <div className="space-y-2 max-h-56 overflow-y-auto console-scroll">
                    {selectedTicket.notes.map((n) => (
                      <div key={n.id} className="p-2.5 bg-slate-50 border border-slate-200 rounded-md text-xs">
                        <div className="flex justify-between text-[11px] text-slate-500"><span className="font-semibold text-slate-800">{n.author}</span><span className="font-mono tabular-nums">{n.timestamp}</span></div>
                        <p className="mt-1 text-slate-700">{n.text}</p>
                      </div>
                    ))}
                  </div>
                )}
                <form onSubmit={handleAddNote} className="flex gap-2 pt-1">
                  <input value={newNote} onChange={(e) => setNewNote(e.target.value)} placeholder="Add resolution or dispatch note..." className="flex-1 px-3 py-1.5 text-xs border border-slate-300 rounded-md" />
                  <button type="submit" className="px-3 py-1.5 text-xs font-medium text-white bg-slate-900 hover:bg-slate-800 rounded-md cursor-pointer whitespace-nowrap">Post</button>
                </form>
              </div>
            </>
          )}
        </div>
      </div>
    </div>
  );
}
