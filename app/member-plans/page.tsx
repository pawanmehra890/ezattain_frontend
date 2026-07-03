'use client';

import { useState, useEffect, useRef } from 'react';
import toast from 'react-hot-toast';
import Modal from '@/components/Modal';
import CompanyDropdown from '@/components/CompanyDropdown';
import { type Company } from '@/lib/api/companies';
import { getApiUrl } from '@/lib/config';
import {
  TrendingUp, Users, CreditCard, Crown, Building2,
  Plus, Search, Filter, MoreVertical, Check, X,
  Pencil, Trash2, Clock, Calendar, ChevronDown, ListChecks, Printer,
  DollarSign, History
} from 'lucide-react';
import { generateInvoicePDF } from '@/lib/utils/invoice';
import { validateCoupon } from '@/lib/api/coupons';

function normalizeApiPath(path: string): string {
  const trimmed = path.startsWith('/') ? path : `/${path}`;
  return trimmed.startsWith('/api/') ? trimmed.slice(4) : trimmed;
}

function unwrapApiData(json: unknown): unknown {
  if (!json || typeof json !== 'object') return json;
  const outer = json as { data?: unknown };
  if (outer.data === undefined) return json;
  if (outer.data && typeof outer.data === 'object' && 'data' in (outer.data as object)) {
    return (outer.data as { data?: unknown }).data;
  }
  return outer.data;
}

// ─── Types ────────────────────────────────────────────────────────────────────
interface MasterFeature { id: string; name: string; description?: string; isActive: boolean; }

interface PlanFeature { featureId: string; label: string; value?: string; included: boolean; }

interface Plan {
  id: string; name: string; description?: string; price: number;
  monthlyPrice: number; yearlyPrice: number;
  billingInterval: string; isPopular: boolean; isActive: boolean;
  features: PlanFeature[]; subscribers: number;
}

interface Subscription {
  id: string; shelterId: string; shelterName?: string; planId: string;
  plan: Plan; status: 'active' | 'trial' | 'past_due' | 'expired' | 'cancelled';
  startDate?: string; endDate?: string;
  companyId?: string; companyName?: string;
  billingInterval?: string;
  clientCount?: number | null;
  unitPrice?: number | null;
  totalAmount?: number | null;
  yearCount?: number | null;
  monthCount?: number | null;
  createdAt?: string;
  paymentStatus?: string | null;
  paidAmount?: number | null;
}


// ─── API helpers ──────────────────────────────────────────────────────────────
function authHeaders() {
  const token = typeof window !== 'undefined' ? (localStorage.getItem('access_token') || localStorage.getItem('token')) : '';
  return { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
}
async function apiFetch<T = unknown>(path: string, opts?: RequestInit): Promise<T> {
  const res = await fetch(getApiUrl(normalizeApiPath(path)), {
    ...opts,
    headers: { ...authHeaders(), ...(opts?.headers as Record<string, string> | undefined) },
  });
  if (!res.ok) throw new Error(await res.text());
  const json = await res.json();
  return unwrapApiData(json) as T;
}

// ─── Toggle ───────────────────────────────────────────────────────────────────
function Toggle({ checked, onChange }: { checked: boolean; onChange: () => void }) {
  return (
    <button onClick={onChange}
      className={`relative inline-flex h-6 w-11 items-center rounded-full transition-colors ${checked ? 'bg-[#ff2d78]' : 'bg-gray-600'}`}>
      <span className={`inline-block h-4 w-4 transform rounded-full bg-white transition-transform ${checked ? 'translate-x-6' : 'translate-x-1'}`} />
    </button>
  );
}

// ─── Status badge ─────────────────────────────────────────────────────────────
function StatusBadge({ status }: { status: Subscription['status'] }) {
  const map: Record<string, string> = {
    active: 'bg-emerald-500/20 text-emerald-400 border border-emerald-500/30',
    trial: 'bg-blue-500/20 text-blue-400 border border-blue-500/30',
    past_due: 'bg-orange-500/20 text-orange-400 border border-orange-500/30',
    expired: 'bg-gray-600/20 text-gray-400 border border-gray-600/30',
    cancelled: 'bg-red-500/20 text-red-400 border border-red-500/30',
  };
  return <span className={`px-2.5 py-1 rounded-full text-xs font-medium capitalize ${map[status] ?? map.expired}`}>{status.replace('_', ' ')}</span>;
}

// ─── Payment Status Badge ──────────────────────────────────────────────────────
function PaymentStatusBadge({ status, paid, total }: { status: string; paid: number; total: number }) {
  if (status === 'paid') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-emerald-500/10 text-emerald-400 border border-emerald-500/20">
        Paid
      </span>
    );
  }
  if (status === 'partial') {
    return (
      <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-amber-500/10 text-amber-400 border border-amber-500/20">
        Partial (${paid.toFixed(0)}/${total.toFixed(0)})
      </span>
    );
  }
  return (
    <span className="inline-flex items-center px-2 py-0.5 rounded-full text-xs font-semibold bg-rose-500/10 text-rose-400 border border-rose-500/20">
      Unpaid
    </span>
  );
}

interface PaymentRecord {
  id: string;
  subscriptionId: string;
  amount: number;
  paymentMode: 'cash' | 'upi' | 'netbanking';
  paymentDate: string;
  notes?: string;
  createdAt: string;
}

interface PaymentHistoryModalProps {
  subscription: Subscription;
  onClose: () => void;
}

function PaymentHistoryModal({ subscription, onClose }: PaymentHistoryModalProps) {
  const [payments, setPayments] = useState<PaymentRecord[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const fetchHistory = async () => {
      try {
        const data = await apiFetch<PaymentRecord[]>(`/member-plans/subscriptions/${subscription.id}/payments`);
        setPayments(Array.isArray(data) ? data : []);
      } catch {
        toast.error('Failed to load payment history');
      } finally {
        setLoading(false);
      }
    };
    fetchHistory();
  }, [subscription.id]);

  const totalPaid = payments.reduce((sum, p) => sum + Number(p.amount), 0);

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Payment History"
      description={`Transaction history for ${subscription.companyName || subscription.shelterName || 'Company'}`}
      maxWidth="md"
      accent="blue"
      footer={
        <div className="flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Close
          </button>
        </div>
      }
    >
      {loading ? (
        <div className="flex justify-center items-center py-10">
          <span className="text-sm text-gray-400">Loading history…</span>
        </div>
      ) : payments.length === 0 ? (
        <div className="text-center py-10">
          <p className="text-gray-400 text-sm">No payment records found.</p>
        </div>
      ) : (
        <div className="space-y-4">
          <div className="overflow-x-auto rounded-lg border border-gray-700/50 bg-[#1a1a2e]">
            <table className="w-full text-left text-sm">
              <thead>
                <tr className="border-b border-gray-700/60 bg-gray-800/40 text-xs font-semibold text-gray-300">
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Amount</th>
                  <th className="px-4 py-3">Mode</th>
                  <th className="px-4 py-3">Notes</th>
                </tr>
              </thead>
              <tbody>
                {payments.map((p) => (
                  <tr key={p.id} className="border-b border-gray-700/30 hover:bg-gray-800/20 text-gray-300 transition-colors">
                    <td className="px-4 py-3 whitespace-nowrap">
                      {new Date(p.paymentDate).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' })}
                    </td>
                    <td className="px-4 py-3 font-semibold text-white">
                      ${Number(p.amount).toFixed(2)}
                    </td>
                    <td className="px-4 py-3 capitalize whitespace-nowrap">
                      {p.paymentMode}
                    </td>
                    <td className="px-4 py-3 text-xs text-gray-400 max-w-[200px] truncate" title={p.notes}>
                      {p.notes || '—'}
                    </td>
                  </tr>
                ))}
              </tbody>
              <tfoot>
                <tr className="bg-gray-800/20 text-gray-300 font-medium">
                  <td className="px-4 py-3 text-right text-xs font-semibold text-gray-400">Total Paid:</td>
                  <td className="px-4 py-3 font-bold text-green-400" colSpan={3}>
                    ${totalPaid.toFixed(2)}
                  </td>
                </tr>
              </tfoot>
            </table>
          </div>
        </div>
      )}
    </Modal>
  );
}

interface AddPaymentModalProps {
  subscription: Subscription;
  onClose: () => void;
  onSuccess: () => void;
}

function AddPaymentModal({ subscription, onClose, onSuccess }: AddPaymentModalProps) {
  const total = Number(subscription.totalAmount) || 0;
  const paid = Number(subscription.paidAmount) || 0;
  const pending = Math.max(0, total - paid);

  const [amount, setAmount] = useState(pending.toString());
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'netbanking'>('cash');
  const [paymentDate, setPaymentDate] = useState(new Date().toISOString().split('T')[0]);
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);

  const handleSave = async () => {
    const amt = Number(amount);
    if (isNaN(amt) || amt <= 0) {
      toast.error('Please enter a valid amount');
      return;
    }
    setSaving(true);
    try {
      await apiFetch(`/member-plans/subscriptions/${subscription.id}/payments`, {
        method: 'POST',
        body: JSON.stringify({
          amount: amt,
          paymentMode,
          notes: notes.trim() || undefined,
          paymentDate: paymentDate || undefined,
        }),
      });
      toast.success('Payment added successfully');
      onSuccess();
      onClose();
    } catch (e: any) {
      let msg = 'Failed to record payment';
      try { const parsed = JSON.parse(e.message); msg = parsed.message || msg; } catch { }
      toast.error(msg);
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Add Payment"
      description={`Record a payment for ${subscription.companyName || subscription.shelterName || 'Company'}`}
      maxWidth="sm"
      accent="blue"
      footer={
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {saving ? 'Saving…' : 'Record Payment'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="bg-[#1a1a2e] border border-gray-700/50 rounded-xl p-4 flex flex-col gap-1.5 text-sm">
          <div className="flex justify-between">
            <span className="text-gray-400">Total Subscription Amount:</span>
            <span className="text-white font-medium">${total.toFixed(2)}</span>
          </div>
          <div className="flex justify-between">
            <span className="text-gray-400">Total Amount Paid:</span>
            <span className="text-green-400 font-medium">${paid.toFixed(2)}</span>
          </div>
          <div className="flex justify-between border-t border-gray-700/50 pt-1.5">
            <span className="text-gray-400">Pending Balance:</span>
            <span className="text-[#ff2d78] font-semibold">${pending.toFixed(2)}</span>
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
            Amount to Pay ($) <span className="text-red-500">*</span>
          </label>
          <input
            type="number"
            min="0.01"
            step="0.01"
            value={amount}
            onChange={(e) => setAmount(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-[#111122] text-[#e2e2ff] focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
          />
        </div>

        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Paid In <span className="text-red-500">*</span>
            </label>
            <select
              value={paymentMode}
              onChange={(e) => setPaymentMode(e.target.value as 'cash' | 'upi' | 'netbanking')}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-[#111122] text-[#e2e2ff] focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            >
              <option value="cash">Cash</option>
              <option value="upi">UPI</option>
              <option value="netbanking">Netbanking</option>
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">
              Payment Date <span className="text-red-500">*</span>
            </label>
            <input
              type="date"
              value={paymentDate}
              onChange={(e) => setPaymentDate(e.target.value)}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-[#111122] text-[#e2e2ff] focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            />
          </div>
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Payment Notes</label>
          <textarea
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Transaction ID, receipt number, check details, etc."
            rows={3}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-[#111122] text-[#e2e2ff] focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition resize-none"
          />
        </div>
      </div>
    </Modal>
  );
}

// ─── Dots menu ────────────────────────────────────────────────────────────────
function DotsMenu({ items }: { items: { label: string; icon: React.ReactNode; danger?: boolean; onClick: () => void }[] }) {
  const [open, setOpen] = useState(false);
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const handler = (e: MouseEvent) => { if (ref.current && !ref.current.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);
  return (
    <div ref={ref} className="relative">
      <button onClick={() => setOpen(o => !o)} className="p-1 text-gray-400 hover:text-white transition-colors rounded">
        <MoreVertical className="w-4 h-4" />
      </button>
      {open && (
        <div className="absolute right-0 top-7 z-50 bg-[#1a1a2e] border border-gray-700 rounded-lg shadow-xl w-44 py-1">
          {items.map(it => (
            <button key={it.label} onClick={() => { it.onClick(); setOpen(false); }}
              className={`flex items-center gap-2 w-full px-3 py-2 text-sm hover:bg-gray-700/50 transition-colors ${it.danger ? 'text-red-400' : 'text-gray-200'}`}>
              {it.icon}{it.label}
            </button>
          ))}
        </div>
      )}
    </div>
  );
}

// ─── Master Features Modal ─────────────────────────────────────────────────────
function MasterFeaturesModal({ onClose }: { onClose: () => void }) {
  const [features, setFeatures] = useState<MasterFeature[]>([]);
  const [loading, setLoading] = useState(true);
  const [showForm, setShowForm] = useState(false);
  const [editingFeature, setEditingFeature] = useState<MasterFeature | null>(null);
  const [form, setForm] = useState({ name: '', description: '' });
  const [saving, setSaving] = useState(false);

  const load = async () => {
    try { setFeatures(await apiFetch<MasterFeature[]>('/member-plans/features')); }
    catch { toast.error('Failed to load features'); }
    finally { setLoading(false); }
  };
  useEffect(() => { load(); }, []);

  const openAdd = () => { setForm({ name: '', description: '' }); setEditingFeature(null); setShowForm(true); };
  const openEdit = (f: MasterFeature) => { setForm({ name: f.name, description: f.description ?? '' }); setEditingFeature(f); setShowForm(true); };
  const closeForm = () => { setShowForm(false); setEditingFeature(null); };

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Feature name is required'); return; }
    setSaving(true);
    try {
      if (editingFeature) {
        await apiFetch(`/member-plans/features/${editingFeature.id}`, { method: 'PATCH', body: JSON.stringify(form) });
        toast.success('Feature updated');
      } else {
        await apiFetch('/member-plans/features', { method: 'POST', body: JSON.stringify(form) });
        toast.success('Feature added');
      }
      closeForm(); load();
    } catch (e: any) {
      toast.error(e.message?.includes('already exists') ? 'Feature name already exists' : 'Failed to save feature');
    } finally { setSaving(false); }
  };

  const handleToggle = async (f: MasterFeature) => {
    try {
      await apiFetch(`/member-plans/features/${f.id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !f.isActive }) });
      load();
    } catch { toast.error('Failed to update'); }
  };

  const handleDelete = async (id: string) => {
    if (!confirm('Delete this feature?')) return;
    try { await apiFetch(`/member-plans/features/${id}`, { method: 'DELETE' }); toast.success('Feature deleted'); load(); }
    catch { toast.error('Failed to delete'); }
  };

  return (
    <>
      <Modal
        isOpen={true}
        onClose={onClose}
        title="Master Feature List"
        description="Manage reusable features for subscription plans"
        maxWidth="2xl"
        accent="blue"
        footer={
          <div className="flex justify-between items-center">
            {/* <button
              onClick={openAdd}
              className="inline-flex items-center gap-2 px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              <Plus className="w-4 h-4" /> Add Feature
            </button> */}
            <button
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Close
            </button>
          </div>
        }
      >
        {loading ? (
          <div className="text-center text-gray-400 text-sm py-12">Loading…</div>
        ) : features.length === 0 ? (
          <div className="flex flex-col items-center justify-center py-16 text-center">
            <ListChecks className="w-12 h-12 text-gray-400 dark:text-gray-600 mb-3" />
            <p className="text-gray-500 dark:text-gray-400 text-sm font-medium">No features yet</p>
            <p className="text-gray-400 dark:text-gray-500 text-xs mt-1">Click <span className="text-blue-500">+ Add Feature</span> to create one</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            {features.map(f => (
              <div key={f.id} className="bg-gray-50 dark:bg-gray-800 border border-gray-200 dark:border-gray-700 rounded-xl p-4 flex items-start gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className={`shrink-0 px-2 py-0.5 rounded-full text-xs font-medium ${f.isActive ? 'bg-blue-100 text-blue-700 dark:bg-blue-900/40 dark:text-blue-300' : 'bg-gray-200 text-gray-500 dark:bg-gray-700 dark:text-gray-400'}`}>
                      {f.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </div>
                  <p className="text-gray-900 dark:text-gray-100 text-sm font-medium break-words">{f.name}</p>
                  {f.description && <p className="text-gray-500 text-xs mt-0.5 break-words">{f.description}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0 pt-0.5">
                  <Toggle checked={f.isActive} onChange={() => handleToggle(f)} />
                  <button onClick={() => openEdit(f)} className="p-1 text-gray-400 hover:text-blue-600 transition-colors rounded"><Pencil className="w-4 h-4" /></button>
                  {/* <button onClick={() => handleDelete(f.id)} className="p-1 text-gray-400 hover:text-red-500 transition-colors rounded"><Trash2 className="w-4 h-4" /></button> */}
                </div>
              </div>
            ))}
          </div>
        )}
      </Modal>

      {/* Add / Edit feature modal */}
      <Modal
        isOpen={showForm}
        onClose={closeForm}
        title={editingFeature ? 'Edit Feature' : 'Add Master Feature'}
        description="Add a reusable feature for subscription plans"
        maxWidth="md"
        accent="blue"
        footer={
          <div className="flex justify-end gap-3">
            <button
              onClick={closeForm}
              className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
            >
              Cancel
            </button>
            <button
              onClick={handleSave}
              disabled={saving}
              className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
            >
              {saving ? 'Saving…' : editingFeature ? 'Save Changes' : 'Add Feature'}
            </button>
          </div>
        }
      >
        <div className="space-y-4">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Feature Name <span className="text-red-500">*</span></label>
            <input
              value={form.name}
              onChange={e => setForm(f => ({ ...f, name: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleSave()}
              placeholder="e.g., SMS, Devices, Users"
              autoFocus
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description <span className="text-gray-400 font-normal">(optional)</span></label>
            <input
              value={form.description}
              onChange={e => setForm(f => ({ ...f, description: e.target.value }))}
              onKeyDown={e => e.key === 'Enter' && handleSave()}
              placeholder="Brief description"
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
            />
          </div>
        </div>
      </Modal>
    </>
  );
}

// ─── Feature Editor (multi-select from master list) ───────────────────────────
function FeatureEditor({ features, masterFeatures, onChange }: {
  features: PlanFeature[];
  masterFeatures: MasterFeature[];
  onChange: (f: PlanFeature[]) => void;
}) {
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const dropRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handler = (e: MouseEvent) => { if (dropRef.current && !dropRef.current.contains(e.target as Node)) setDropdownOpen(false); };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const addFeature = (master: MasterFeature) => {
    if (features.find(f => f.featureId === master.id)) return;
    onChange([...features, { featureId: master.id, label: master.name, value: '', included: true }]);
    setDropdownOpen(false);
  };

  const update = (i: number, patch: Partial<PlanFeature>) =>
    onChange(features.map((f, idx) => idx === i ? { ...f, ...patch } : f));

  const remove = (i: number) => onChange(features.filter((_, idx) => idx !== i));

  const available = masterFeatures.filter(m => m.isActive && !features.find(f => f.featureId === m.id));

  return (
    <div>
      <div className="flex items-center justify-between mb-2">
        <label className="text-sm text-gray-300 font-medium">Features</label>
        {/* Dropdown trigger */}
        <div ref={dropRef} className="relative">
          <button type="button" onClick={() => setDropdownOpen(o => !o)}
            className="flex items-center gap-1 text-xs bg-[#0d0d1a] border border-gray-600 hover:border-[#ff2d78] text-gray-300 px-2.5 py-1.5 rounded-lg transition-colors">
            <Plus className="w-3 h-3" /> Add feature…
            <ChevronDown className="w-3 h-3 ml-0.5" />
          </button>
          {dropdownOpen && (
            <div className="absolute right-0 top-8 z-50 bg-[#1a1a2e] border border-gray-700 rounded-lg shadow-xl w-52 py-1 max-h-48 overflow-y-auto">
              {available.length === 0
                ? <p className="text-xs text-gray-500 px-3 py-2">All features added</p>
                : available.map(m => (
                  <button key={m.id} type="button" onClick={() => addFeature(m)}
                    className="flex items-center gap-2 w-full px-3 py-2 text-sm text-gray-200 hover:bg-gray-700/50 transition-colors text-left">
                    <Plus className="w-3.5 h-3.5 text-[#ff2d78]" />{m.name}
                  </button>
                ))}
            </div>
          )}
        </div>
      </div>
      <div className="space-y-2 max-h-52 overflow-y-auto pr-1">
        {features.map((f, i) => (
          <div key={f.featureId} className="flex items-center gap-2 bg-[#0d0d1a] border border-gray-700/60 rounded-lg px-3 py-2">
            <span className="flex-1 text-sm text-gray-200 truncate">{f.label}</span>
            <input value={f.value ?? ''} onChange={e => update(i, { value: e.target.value })}
              placeholder="Value (e.g., 500)"
              className="w-28 bg-transparent border border-gray-600 rounded px-2 py-1 text-xs text-gray-300 placeholder-gray-500 focus:outline-none focus:border-[#ff2d78]" />
            <span className="text-xs text-gray-400 shrink-0">Included</span>
            <Toggle checked={f.included} onChange={() => update(i, { included: !f.included })} />
            <button type="button" onClick={() => remove(i)} className="text-gray-500 hover:text-red-400 transition-colors shrink-0">
              <X className="w-4 h-4" />
            </button>
          </div>
        ))}
        {features.length === 0 && <p className="text-xs text-gray-500 text-center py-3">No features added — use dropdown above</p>}
      </div>
    </div>
  );
}

// ─── Plan Card ────────────────────────────────────────────────────────────────
function formatPlanPrice(value: number) {
  const amount = Number(value) || 0;
  if (amount <= 0) return 'Free';
  const hasCents = amount % 1 !== 0;
  return `$${amount.toLocaleString(undefined, {
    minimumFractionDigits: hasCents ? 2 : 0,
    maximumFractionDigits: hasCents ? 2 : 0,
  })}`;
}

function PlanPricing({ plan }: { plan: Plan }) {
  const monthly = Number(plan.monthlyPrice ?? plan.price) || 0;
  const yearly = Number(plan.yearlyPrice) || 0;
  const yearlySavings =
    monthly > 0 && yearly > 0
      ? Math.max(0, Math.round((1 - yearly / monthly) * 100))
      : 0;

  return (
    <div className="rounded-xl border border-gray-700/50 bg-[#0d0d1a]/50 overflow-hidden divide-y divide-gray-700/40">
      <div className="flex items-center justify-between gap-4 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-[#ff2d78]/10 flex items-center justify-center shrink-0">
              <Calendar className="w-3.5 h-3.5 text-[#ff2d78]" />
            </div>
            <div>
              <p className="text-[10px] font-bold uppercase tracking-wider text-[#ff2d78]">Monthly</p>
              <p className="text-gray-500 text-[11px]">Per client, billed monthly</p>
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-bold text-white tabular-nums leading-none">{formatPlanPrice(monthly)}</p>
        </div>
      </div>

      <div className="flex items-center justify-between gap-4 px-4 py-3.5">
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <div className="w-7 h-7 rounded-lg bg-gray-700/40 flex items-center justify-center shrink-0">
              <Clock className="w-3.5 h-3.5 text-gray-300" />
            </div>
            <div>
              <div className="flex items-center gap-2 flex-wrap">
                <p className="text-[10px] font-bold uppercase tracking-wider text-gray-300">Yearly</p>
                {yearlySavings > 0 && (
                  <span className="text-[9px] font-bold uppercase tracking-wide text-emerald-400 bg-emerald-500/10 border border-emerald-500/20 px-2 py-0.5 rounded-full">
                    Save {yearlySavings}%
                  </span>
                )}
              </div>
              <p className="text-gray-500 text-[11px]">Per client, billed annually</p>
            </div>
          </div>
        </div>
        <div className="text-right shrink-0">
          <p className="text-2xl font-bold text-white tabular-nums leading-none">{formatPlanPrice(yearly)}</p>
        </div>
      </div>
    </div>
  );
}

function PlanCard({ plan, onToggle, onEdit, onDelete }: {
  plan: Plan; onToggle: (id: string) => void;
  onEdit: (plan: Plan) => void; onDelete: (id: string) => void;
}) {
  return (
    <div className={`relative bg-[#1a1a2e] border rounded-xl p-6 flex flex-col gap-4 ${plan.isPopular ? 'border-[#ff2d78]' : 'border-gray-700/50'}`}>
      {plan.isPopular && (
        <div className="absolute -top-3 left-1/2 -translate-x-1/2">
          <span className="bg-[#ff2d78] text-white text-xs font-semibold px-3 py-1 rounded-full">Most Popular</span>
        </div>
      )}
      <div className="flex items-start justify-between">
        <div>
          <h3 className="text-white font-semibold text-lg">{plan.name}</h3>
          <p className="text-gray-400 text-sm mt-0.5">{plan.description}</p>
        </div>
        <DotsMenu items={[
          { label: 'Edit Plan', icon: <Pencil className="w-4 h-4" />, onClick: () => onEdit(plan) },
          { label: 'Delete Plan', icon: <Trash2 className="w-4 h-4" />, danger: true, onClick: () => onDelete(plan.id) },
        ]} />
      </div>
      <PlanPricing plan={plan} />
      <div className="flex items-center justify-between">
        <span className="text-gray-400 text-sm">{plan.isActive ? 'Active' : 'Inactive'}</span>
        <Toggle checked={plan.isActive} onChange={() => onToggle(plan.id)} />
      </div>
      <div className="flex items-center gap-2 text-gray-400 text-sm">
        <Users className="w-4 h-4 text-[#ff2d78]" />
        <span>{plan.subscribers} subscribers</span>
      </div>
      <div className="border-t border-gray-700/50 pt-4">
        <p className="text-gray-400 text-xs font-medium mb-2">Features:</p>
        <ul className="space-y-2">
          {plan.features.map((f, i) => (
            <li key={i} className="flex items-center gap-2 text-sm">
              {f.included ? <Check className="w-4 h-4 text-[#ff2d78] shrink-0" /> : <X className="w-4 h-4 text-gray-500 shrink-0" />}
              <span className={f.included ? 'text-gray-200' : 'text-gray-500'}>{f.label}</span>
              {f.value && <span className="ml-auto text-xs text-gray-400 shrink-0">{f.value}</span>}
            </li>
          ))}
        </ul>
      </div>
    </div>
  );
}

// ─── Plan Form Modal ──────────────────────────────────────────────────────────
const EMPTY_PLAN = { name: '', description: '', monthlyPrice: 0, yearlyPrice: 0, isPopular: false, features: [] as PlanFeature[] };

function PlanModal({ plan, masterFeatures, onClose, onSave }: {
  plan?: Plan; masterFeatures: MasterFeature[];
  onClose: () => void;
  onSave: (data: typeof EMPTY_PLAN) => Promise<void>;
}) {
  const [form, setForm] = useState(plan ? {
    name: plan.name, description: plan.description ?? '',
    monthlyPrice: Number(plan.monthlyPrice ?? plan.price) || 0,
    yearlyPrice: Number(plan.yearlyPrice) || 0,
    isPopular: plan.isPopular, features: plan.features,
  } : { ...EMPTY_PLAN, features: [] as PlanFeature[] });
  const [saving, setSaving] = useState(false);
  const set = (k: string, v: unknown) => setForm(f => ({ ...f, [k]: v }));

  const handleSave = async () => {
    if (!form.name.trim()) { toast.error('Plan name is required'); return; }
    setSaving(true);
    try {
      // Always coerce price to number before sending — backend @IsNumber() rejects strings
      await onSave({
        ...form,
        monthlyPrice: Number(form.monthlyPrice) || 0,
        yearlyPrice: Number(form.yearlyPrice) || 0,
      });
      onClose();
    }
    catch { /* toast shown by caller */ }
    finally { setSaving(false); }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title={plan ? 'Edit Plan' : 'Create New Subscription Plan'}
      description={plan ? 'Update the subscription plan details' : 'Add a new plan that shelters can subscribe to'}
      maxWidth="md"
      accent="blue"
      footer={
        <div className="flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {saving ? 'Saving…' : plan ? 'Save Changes' : 'Create Plan'}
          </button>
        </div>
      }
    >
      <div className="space-y-4">
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Plan Name <span className="text-red-500">*</span></label>
          <input value={form.name} onChange={e => set('name', e.target.value)} placeholder="e.g., Professional"
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition" />
        </div>
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Monthly Price ($) <span className="text-red-500">*</span></label>
            <input type="number" min="0" step="0.01" value={form.monthlyPrice}
              onChange={e => set('monthlyPrice', parseFloat(e.target.value) || 0)}
              onBlur={e => { if (e.target.value === '' || isNaN(parseFloat(e.target.value))) set('monthlyPrice', 0); }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition" />
          </div>
          <div>
            <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Yearly Price ($) <span className="text-red-500">*</span></label>
            <input type="number" min="0" step="0.01" value={form.yearlyPrice}
              onChange={e => set('yearlyPrice', parseFloat(e.target.value) || 0)}
              onBlur={e => { if (e.target.value === '' || isNaN(parseFloat(e.target.value))) set('yearlyPrice', 0); }}
              className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition" />
          </div>
        </div>
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Description</label>
          <textarea value={form.description} onChange={e => set('description', e.target.value)}
            placeholder="Brief description of this plan…" rows={2}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-white dark:bg-gray-800 text-gray-900 dark:text-white placeholder-gray-400 focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition resize-none" />
        </div>
        <div className="flex items-center justify-between">
          <label className="text-sm font-medium text-gray-700 dark:text-gray-300">Mark as Popular</label>
          <Toggle checked={form.isPopular} onChange={() => set('isPopular', !form.isPopular)} />
        </div>
        <FeatureEditor features={form.features} masterFeatures={masterFeatures} onChange={f => set('features', f)} />
      </div>
    </Modal>
  );
}

// ─── Subscribe Company Modal ──────────────────────────────────────────────────
function getPlanUnitPrice(plan: Plan, period: 'monthly' | 'yearly') {
  if (period === 'yearly') {
    const yearly = Number(plan.yearlyPrice ?? 0);
    if (yearly > 0) return yearly;
  }
  return Number(plan.monthlyPrice ?? plan.price ?? 0);
}

function calcPlanTotal(unitPrice: number, clients: number, period: 'monthly' | 'yearly', years = 1, months = 1) {
  const count = Math.max(1, clients);
  if (period === 'yearly') return unitPrice * count * 12 * Math.max(1, years);
  return unitPrice * count * Math.max(1, months);
}

// ─── Subscribe Company Modal ──────────────────────────────────────────────────
function SubscribeModal({ plans, onClose, onSave }: {
  plans: Plan[]; onClose: () => void;
  onSave: (data: {
    companyId: string;
    companyName: string;
    planId: string;
    billingInterval: 'monthly' | 'yearly';
    clientCount: number;
    yearCount?: number;
    monthCount?: number;
    couponCode?: string;
    paymentStatus?: string;
    paidAmount?: number;
    paymentMode?: string;
    paymentNotes?: string;
  }) => Promise<void>;
}) {
  const [selectedCompany, setSelectedCompany] = useState<Company | null>(null);
  const [planId, setPlanId] = useState('');
  const [billingPeriod, setBillingPeriod] = useState<'monthly' | 'yearly'>('monthly');
  const [clientCount, setClientCount] = useState(1);
  const [yearCount, setYearCount] = useState(1);
  const [monthCount, setMonthCount] = useState(1);
  const [saving, setSaving] = useState(false);
  const [couponCode, setCouponCode] = useState('');
  const [couponDiscount, setCouponDiscount] = useState(0);
  const [couponError, setCouponError] = useState('');
  const [validatingCoupon, setValidatingCoupon] = useState(false);
  // Payment fields
  const [paymentStatus, setPaymentStatus] = useState<'unpaid' | 'paid'>('unpaid');
  const [paidAmount, setPaidAmount] = useState('');
  const [paymentMode, setPaymentMode] = useState<'cash' | 'upi' | 'netbanking'>('cash');
  const [paymentNotes, setPaymentNotes] = useState('');

  const handleValidateCoupon = async () => {
    if (!couponCode.trim() || !selectedPlan) return;
    setValidatingCoupon(true);
    setCouponError('');
    setCouponDiscount(0);
    try {
      const res = await validateCoupon({ code: couponCode, orderAmount: total });
      if (res.error) {
        setCouponError(res.error);
        setCouponCode('');
      } else if (res.data) {
        setCouponDiscount(res.data.discountAmount);
        toast.success(`Coupon applied! Saved $${res.data.discountAmount.toFixed(2)}`);
      }
    } finally {
      setValidatingCoupon(false);
    }
  };

  const selectedPlan = plans.find(p => p.id === planId);
  const unitPrice = selectedPlan ? getPlanUnitPrice(selectedPlan, billingPeriod) : 0;
  const total = calcPlanTotal(unitPrice, clientCount, billingPeriod, yearCount, monthCount);

  const handleSave = async () => {
    if (!selectedCompany) { toast.error('Please select a company'); return; }
    if (!planId) { toast.error('Please select a plan'); return; }
    if (paymentStatus === 'paid') {
      const amt = Number(paidAmount);
      if (!paidAmount || isNaN(amt) || amt <= 0) { toast.error('Please enter a valid payment amount'); return; }
    }
    setSaving(true);
    try {
      const amt = paymentStatus === 'paid' ? Number(paidAmount) : 0;
      await onSave({
        companyId: selectedCompany.id,
        companyName: selectedCompany.companyName,
        planId,
        billingInterval: billingPeriod,
        clientCount,
        yearCount: billingPeriod === 'yearly' ? yearCount : undefined,
        monthCount: billingPeriod === 'monthly' ? monthCount : undefined,
        couponCode: couponDiscount > 0 ? couponCode : undefined,
        paymentStatus: amt >= (couponDiscount > 0 ? total - couponDiscount : total) ? 'paid' : amt > 0 ? 'partial' : 'unpaid',
        paidAmount: amt > 0 ? amt : undefined,
        paymentMode: amt > 0 ? paymentMode : undefined,
        paymentNotes: paymentNotes.trim() || undefined,
      });
      onClose();
    }
    catch { /* toast shown by caller */ }
    finally { setSaving(false); }
  };

  return (
    <Modal
      isOpen={true}
      onClose={onClose}
      title="Subscribe Company to Plan"
      description="Select a company and configure subscription options"
      maxWidth="md"
      accent="blue"
      footer={
        <div className="flex justify-end gap-3" >
          <button
            onClick={onClose}
            className="px-4 py-2 text-sm font-medium border border-gray-300 dark:border-gray-600 rounded-lg text-gray-700 dark:text-gray-300 bg-white dark:bg-gray-800 hover:bg-gray-50 dark:hover:bg-gray-700 transition-colors"
          >
            Cancel
          </button>
          <button
            onClick={handleSave}
            disabled={saving}
            className="inline-flex items-center gap-2 px-5 py-2 text-sm font-semibold bg-blue-600 hover:bg-blue-700 text-white rounded-lg transition-colors disabled:opacity-50 disabled:cursor-not-allowed shadow-sm"
          >
            {saving ? 'Saving…' : 'Create Subscription'}
          </button>
        </div>
      }
    >
      <div className="space-y-4" >
        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Company <span className="text-red-500">*</span></label>
          <CompanyDropdown
            value={selectedCompany?.id}
            onChange={(company) => {
              setSelectedCompany(company);
            }}
            placeholder="Select a company"
          />
        </div>

        <div>
          <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1">Subscription Plan <span className="text-red-500">*</span></label>
          <select value={planId} onChange={e => setPlanId(e.target.value)}
            className="w-full px-3 py-2 border border-gray-300 dark:border-gray-600 rounded-lg bg-[#111122] text-[#e2e2ff] focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition">
            <option value="">Select a plan</option>
            {plans.map(p => {
              const monthly = Number(p.monthlyPrice ?? p.price) || 0;
              const yearly = Number(p.yearlyPrice) || 0;
              const mStr = monthly % 1 !== 0 ? monthly.toFixed(2) : monthly.toFixed(0);
              const yStr = yearly % 1 !== 0 ? yearly.toFixed(2) : yearly.toFixed(0);
              return (
                <option key={p.id} value={p.id}>
                  {p.name} — ${mStr}/mo · ${yStr}/yr
                </option>
              );
            })}
          </select>
        </div>

        {selectedPlan && (
          <>
            <div>
              <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Billing cycle</label>
              <div className="inline-flex rounded-lg border border-gray-600 bg-gray-800/50 p-1">
                <button
                  type="button"
                  onClick={() => setBillingPeriod('monthly')}
                  className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${billingPeriod === 'monthly'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
                    }`}
                >
                  Monthly
                </button>
                <button
                  type="button"
                  onClick={() => setBillingPeriod('yearly')}
                  className={`px-4 py-1.5 rounded-md text-xs font-semibold transition-all ${billingPeriod === 'yearly'
                    ? 'bg-blue-600 text-white shadow'
                    : 'text-gray-400 hover:text-white hover:bg-gray-700/50'
                    }`}
                >
                  Yearly
                </button>
              </div>
            </div>

            <div className="grid grid-cols-2 gap-4">
              <div>
                <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Number of clients</label>
                <div className="flex items-center gap-2 max-w-[150px]">
                  <button
                    type="button"
                    onClick={() => setClientCount(c => Math.max(1, c - 1))}
                    disabled={clientCount <= 1}
                    className="w-8 h-8 rounded-lg border border-gray-600 bg-gray-800 text-gray-200 font-bold hover:bg-gray-700 transition-colors disabled:opacity-40 flex items-center justify-center"
                  >
                    −
                  </button>
                  <input
                    type="number"
                    min={1}
                    step={1}
                    value={clientCount}
                    onChange={e => setClientCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                    className="w-14 px-2 py-1 border border-gray-600 rounded-lg bg-gray-800 text-white text-center font-semibold outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                  <button
                    type="button"
                    onClick={() => setClientCount(c => c + 1)}
                    className="w-8 h-8 rounded-lg border border-gray-600 bg-gray-800 text-gray-200 font-bold hover:bg-gray-700 transition-colors flex items-center justify-center"
                  >
                    +
                  </button>
                </div>
              </div>

              {billingPeriod === 'yearly' ? (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Number of years</label>
                  <div className="flex items-center gap-2 max-w-[150px]">
                    <button
                      type="button"
                      onClick={() => setYearCount(y => Math.max(1, y - 1))}
                      disabled={yearCount <= 1}
                      className="w-8 h-8 rounded-lg border border-gray-600 bg-gray-800 text-gray-200 font-bold hover:bg-gray-700 transition-colors disabled:opacity-40 flex items-center justify-center"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      step={1}
                      value={yearCount}
                      onChange={e => setYearCount(Math.max(1, parseInt(e.target.value, 10) || 1))}
                      className="w-14 px-2 py-1 border border-gray-600 rounded-lg bg-gray-800 text-white text-center font-semibold outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => setYearCount(y => y + 1)}
                      className="w-8 h-8 rounded-lg border border-gray-600 bg-gray-800 text-gray-200 font-bold hover:bg-gray-700 transition-colors flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
              ) : (
                <div>
                  <label className="block text-sm font-medium text-gray-700 dark:text-gray-300 mb-1.5">Number of months (max 6)</label>
                  <div className="flex items-center gap-2 max-w-[150px]">
                    <button
                      type="button"
                      onClick={() => setMonthCount(m => Math.max(1, m - 1))}
                      disabled={monthCount <= 1}
                      className="w-8 h-8 rounded-lg border border-gray-600 bg-gray-800 text-gray-200 font-bold hover:bg-gray-700 transition-colors disabled:opacity-40 flex items-center justify-center"
                    >
                      −
                    </button>
                    <input
                      type="number"
                      min={1}
                      max={6}
                      step={1}
                      value={monthCount}
                      onChange={e => setMonthCount(Math.min(6, Math.max(1, parseInt(e.target.value, 10) || 1)))}
                      className="w-14 px-2 py-1 border border-gray-600 rounded-lg bg-gray-800 text-white text-center font-semibold outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                    />
                    <button
                      type="button"
                      onClick={() => setMonthCount(m => Math.min(6, m + 1))}
                      disabled={monthCount >= 6}
                      className="w-8 h-8 rounded-lg border border-gray-600 bg-gray-800 text-gray-200 font-bold hover:bg-gray-700 transition-colors disabled:opacity-40 flex items-center justify-center"
                    >
                      +
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-300 mb-2">Coupon Code</label>
              {couponDiscount > 0 ? (
                <div className="flex items-center gap-2 px-4 py-2.5 rounded-xl border border-green-500/40 bg-green-500/10">
                  <svg className="w-4 h-4 text-green-500 shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor" strokeWidth={2.5}>
                    <path strokeLinecap="round" strokeLinejoin="round" d="M5 13l4 4L19 7" />
                  </svg>
                  <span className="flex-1 text-sm font-semibold text-green-400 tracking-wide uppercase">{couponCode}</span>
                  <span className="text-xs text-green-400 mr-2">-${couponDiscount.toFixed(2)} off</span>
                  <button
                    type="button"
                    onClick={() => { setCouponDiscount(0); setCouponCode(''); setCouponError(''); }}
                    className="text-xs font-medium text-red-400 hover:text-red-300 underline transition-colors"
                  >
                    Remove
                  </button>
                </div>
              ) : (
                <>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={couponCode}
                      onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      placeholder="Enter code"
                      className="flex-1 px-3 py-2 border border-gray-600 rounded-xl bg-gray-800 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none uppercase"
                    />
                    <button
                      type="button"
                      onClick={handleValidateCoupon}
                      disabled={validatingCoupon || !couponCode.trim()}
                      className="px-4 py-2 bg-blue-600 hover:bg-blue-700 text-white rounded-xl text-sm font-medium disabled:opacity-50 transition-colors"
                    >
                      {validatingCoupon ? '...' : 'Apply'}
                    </button>
                  </div>
                  {couponError && <p className="text-red-400 text-xs mt-1">{couponError}</p>}
                </>
              )}
            </div>

            {/* Payment Dropdown */}
            <div className="mt-3">
              <label className="block text-sm font-medium text-gray-300 mb-1.5">Payment Status</label>
              <select
                value={paymentStatus}
                onChange={(e) => {
                  const val = e.target.value as 'unpaid' | 'paid';
                  setPaymentStatus(val);
                  if (val === 'paid') {
                    const payable = couponDiscount > 0 ? Math.max(0, total - couponDiscount) : total;
                    setPaidAmount(payable.toString());
                  } else {
                    setPaidAmount('');
                  }
                }}
                className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
              >
                <option value="unpaid">Unpaid</option>
                <option value="paid">Paid</option>
              </select>
            </div>

            {paymentStatus === 'paid' && (
              <div className="grid grid-cols-2 gap-4 mt-3 animate-fadeIn">
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Amount Paid ($) <span className="text-red-500">*</span></label>
                  <input
                    type="number"
                    min="0.01"
                    step="0.01"
                    value={paidAmount}
                    onChange={(e) => setPaidAmount(e.target.value)}
                    placeholder="Enter amount"
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  />
                </div>
                <div>
                  <label className="block text-sm font-medium text-gray-300 mb-1.5">Paid In <span className="text-red-500">*</span></label>
                  <select
                    value={paymentMode}
                    onChange={(e) => setPaymentMode(e.target.value as 'cash' | 'upi' | 'netbanking')}
                    className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition"
                  >
                    <option value="cash">Cash</option>
                    <option value="upi">UPI</option>
                    <option value="netbanking">Netbanking</option>
                  </select>
                </div>
              </div>
            )}

            {paymentStatus === 'paid' && (
              <div className="mt-3 animate-fadeIn">
                <label className="block text-sm font-medium text-gray-300 mb-1.5">Payment Notes</label>
                <textarea
                  value={paymentNotes}
                  onChange={(e) => setPaymentNotes(e.target.value)}
                  placeholder="Reference/transaction ID, notes etc."
                  rows={2}
                  className="w-full px-3 py-2 border border-gray-600 rounded-lg bg-gray-800 text-white focus:ring-2 focus:ring-blue-500 focus:border-transparent outline-none transition resize-none"
                />
              </div>
            )}

            <div className="rounded-xl border border-blue-500/25 bg-blue-500/5 p-4 mt-2">
              <p className="text-xs text-gray-400">Calculated total</p>
              {couponDiscount > 0 ? (
                <div className="space-y-0.5 mt-0.5">
                  <p className="text-lg font-medium text-gray-400 line-through">{formatPlanPrice(total)}</p>
                  <p className="text-2xl font-bold text-green-400">{formatPlanPrice(Math.max(0, total - couponDiscount))}</p>
                  <p className="text-xs text-green-400">Discount: -${couponDiscount.toFixed(2)}</p>
                </div>
              ) : (
                <p className="text-2xl font-bold text-white mt-0.5">{formatPlanPrice(total)}</p>
              )}
              <p className="text-xs text-gray-400 mt-1.5">
                {billingPeriod === 'yearly' ? (
                  <span>
                    {formatPlanPrice(unitPrice)} × {clientCount} client{clientCount !== 1 ? 's' : ''} × {12 * yearCount} months ({yearCount} year{yearCount !== 1 ? 's' : ''})
                  </span>
                ) : (
                  <span>
                    {formatPlanPrice(unitPrice)} × {clientCount} client{clientCount !== 1 ? 's' : ''} × {monthCount} month{monthCount !== 1 ? 's' : ''}
                  </span>
                )}
              </p>
            </div>
          </>
        )}
      </div>
    </Modal>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MemberPlansPage() {
  const [plans, setPlans] = useState<Plan[]>([]);
  const [subs, setSubs] = useState<Subscription[]>([]);
  const [masterFeatures, setMasterFeatures] = useState<MasterFeature[]>([]);
  const [stats, setStats] = useState({ totalMRR: 0, totalSubscribers: 0, activePlans: 0, avgRevPerUser: 0 });
  const [loading, setLoading] = useState(true);

  const [showAddPlan, setShowAddPlan] = useState(false);
  const [editingPlan, setEditingPlan] = useState<Plan | null>(null);
  const [showSubscribe, setShowSubscribe] = useState(false);
  const [showMasterFeatures, setShowMasterFeatures] = useState(false);
  const [selectedSubForPayment, setSelectedSubForPayment] = useState<Subscription | null>(null);
  const [selectedSubForHistory, setSelectedSubForHistory] = useState<Subscription | null>(null);

  const [search, setSearch] = useState('');
  const [planFilter, setPlanFilter] = useState('all');
  const [pageSize, setPageSize] = useState(10);

  const loadAll = async () => {
    try {
      const [p, s, st, mf] = await Promise.all([
        apiFetch<Plan[]>('/member-plans/plans'),
        apiFetch<Subscription[]>('/member-plans/subscriptions'),
        apiFetch<{ totalMRR: number; totalSubscribers: number; activePlans: number; avgRevPerUser: number }>('/member-plans/stats'),
        apiFetch<MasterFeature[]>('/member-plans/features'),
      ]);
      setPlans(Array.isArray(p) ? p : []);
      setSubs(Array.isArray(s) ? s : []);
      setStats(st ?? { totalMRR: 0, totalSubscribers: 0, activePlans: 0, avgRevPerUser: 0 });
      setMasterFeatures(Array.isArray(mf) ? mf : []);
    } catch { toast.error('Failed to load member plans'); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadAll(); }, []);

  const handleToggle = async (id: string) => {
    const plan = plans.find(p => p.id === id);
    if (!plan) return;
    try {
      await apiFetch(`/member-plans/plans/${id}`, { method: 'PATCH', body: JSON.stringify({ isActive: !plan.isActive }) });
      toast.success('Plan updated'); loadAll();
    } catch { toast.error('Failed to update plan'); }
  };

  const handleCreatePlan = async (data: typeof EMPTY_PLAN) => {
    try {
      await apiFetch('/member-plans/plans', { method: 'POST', body: JSON.stringify(data) });
      toast.success('Plan created');
      loadAll();
    } catch (e: any) {
      let msg = 'Failed to create plan';
      try { const parsed = JSON.parse(e.message); msg = parsed.message || msg; } catch { }
      toast.error(msg);
      throw new Error(msg);
    }
  };

  const handleEditPlan = async (data: typeof EMPTY_PLAN) => {
    if (!editingPlan) return;
    try {
      await apiFetch(`/member-plans/plans/${editingPlan.id}`, { method: 'PATCH', body: JSON.stringify(data) });
      toast.success('Plan updated');
      loadAll();
    } catch (e: any) {
      let msg = 'Failed to update plan';
      try { const parsed = JSON.parse(e.message); msg = parsed.message || msg; } catch { }
      toast.error(msg);
      throw new Error(msg);
    }
  };

  const handleDeletePlan = async (id: string) => {
    if (!confirm('Delete this plan?')) return;
    try { await apiFetch(`/member-plans/plans/${id}`, { method: 'DELETE' }); toast.success('Plan deleted'); loadAll(); }
    catch { toast.error('Failed to delete plan'); }
  };

  const handleSubscribe = async (data: {
    companyId: string;
    companyName: string;
    planId: string;
    billingInterval: 'monthly' | 'yearly';
    clientCount: number;
    yearCount?: number;
    monthCount?: number;
    couponCode?: string;
    paymentStatus?: string;
    paidAmount?: number;
    paymentMode?: string;
    paymentNotes?: string;
  }) => {
    try {
      await apiFetch('/member-plans/subscriptions', {
        method: 'POST',
        body: JSON.stringify({
          companyId: data.companyId,
          planId: data.planId,
          shelterName: data.companyName,
          billingInterval: data.billingInterval,
          clientCount: data.clientCount,
          yearCount: data.yearCount,
          monthCount: data.monthCount,
          couponCode: data.couponCode,
          paymentStatus: data.paymentStatus,
          paidAmount: data.paidAmount,
          paymentMode: data.paymentMode,
          paymentNotes: data.paymentNotes,
        }),
      });
      toast.success('Subscription created'); loadAll();
    }
    catch (e: any) {
      let msg = 'Failed to create subscription';
      try { const parsed = JSON.parse(e.message); msg = parsed.message || msg; } catch { }
      toast.error(msg);
      throw new Error(msg);
    }
  };

  const filtered = subs.filter(s => {
    const matchSearch = (s.companyName ?? s.shelterName ?? '').toLowerCase().includes(search.toLowerCase());
    const matchPlan = planFilter === 'all' || s.planId === planFilter;
    return matchSearch && matchPlan;
  });
  const paginated = filtered.slice(0, pageSize);

  const statCards = [
    { label: 'Total MRR', value: `$${stats.totalMRR.toLocaleString()}`, sub: 'Monthly recurring revenue', icon: <TrendingUp className="w-5 h-5 text-[#ff2d78]" /> },
    { label: 'Total Subscribers', value: stats.totalSubscribers, sub: 'Active shelter subscriptions', icon: <Users className="w-5 h-5 text-[#ff2d78]" /> },
    { label: 'Active Plans', value: stats.activePlans, sub: `${plans.length} plan tiers available`, icon: <CreditCard className="w-5 h-5 text-[#ff2d78]" /> },
    { label: 'Avg. Revenue/User', value: `$${stats.avgRevPerUser}`, sub: 'Per subscriber average', icon: <Crown className="w-5 h-5 text-[#ff2d78]" /> },
  ];

  if (loading) return (
    <div className="flex items-center justify-center py-16">
      <div className="text-gray-400 text-sm">Loading…</div>
    </div>
  );

  return (
    <div className="text-white">
      {/* Header */}
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-white">Member Plans</h1>
          <p className="text-gray-400 text-sm mt-0.5">Manage subscription plans and billing</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => setShowMasterFeatures(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:bg-gray-700/50 text-sm font-medium transition-colors">
            <ListChecks className="w-4 h-4" /> Plan Features
          </button>
          <button onClick={() => setShowSubscribe(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg border border-gray-600 text-gray-300 hover:bg-gray-700/50 text-sm font-medium transition-colors">
            <Building2 className="w-4 h-4" /> Subscribe Company
          </button>
          <button onClick={() => setShowAddPlan(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-lg bg-[#ff2d78] hover:bg-[#e0266a] text-white text-sm font-medium transition-colors">
            <Plus className="w-4 h-4" /> Add New Plan
          </button>
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4 mb-8">
        {statCards.map(s => (
          <div key={s.label} className="bg-[#1a1a2e] border border-gray-700/50 rounded-xl p-5 flex items-start justify-between">
            <div>
              <p className="text-gray-400 text-sm">{s.label}</p>
              <p className="text-white text-2xl font-bold mt-1">{s.value}</p>
              <p className="text-[#ff2d78] text-xs mt-1">{s.sub}</p>
            </div>
            <div className="bg-[#ff2d78]/10 p-2 rounded-lg">{s.icon}</div>
          </div>
        ))}
      </div>

      {/* Plans grid */}
      <div className="mb-8">
        <h2 className="text-lg font-semibold text-white mb-4">Subscription Plans</h2>
        {plans.length === 0 ? (
          <div className="bg-[#1a1a2e] border border-gray-700/50 border-dashed rounded-xl p-12 text-center">
            <CreditCard className="w-10 h-10 text-gray-600 mx-auto mb-3" />
            <p className="text-gray-400 text-sm">No plans yet — click <strong className="text-white">Add New Plan</strong> to create one.</p>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-6">
            {plans.map(plan => (
              <PlanCard key={plan.id} plan={plan}
                onToggle={handleToggle} onEdit={p => setEditingPlan(p)} onDelete={handleDeletePlan} />
            ))}
          </div>
        )}
      </div>

      {/* Subscribers table */}
      <div className="bg-[#1a1a2e] border border-gray-700/50 rounded-xl p-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 mb-5">
          <div>
            <h2 className="text-lg font-semibold text-white">Recent Subscribers</h2>
            <p className="text-gray-400 text-xs mt-0.5">Latest organizations that subscribed</p>
          </div>
          <div className="flex items-center gap-3 flex-wrap">
            <div className="relative">
              <Search className="w-4 h-4 text-gray-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input type="text" placeholder="Search…" value={search} onChange={e => setSearch(e.target.value)}
                className="pl-9 pr-4 py-2 bg-[#0d0d1a] border border-gray-700 rounded-lg text-sm text-gray-200 placeholder-gray-500 focus:outline-none focus:border-[#ff2d78] w-44" />
            </div>
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-gray-400" />
              <select value={planFilter} onChange={e => setPlanFilter(e.target.value)}
                className="bg-[#0d0d1a] border border-gray-700 rounded-lg text-sm text-gray-200 px-3 py-2 focus:outline-none focus:border-[#ff2d78]">
                <option value="all">All Plans</option>
                {plans.map(p => <option key={p.id} value={p.id}>{p.name}</option>)}
              </select>
            </div>
          </div>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr>
                {['Company Name', 'Plan', 'Status', 'Start Date', 'End Date', 'Payment Status', 'Billing Cycle', 'Paid For', 'Subscribed On', 'Action'].map(h => (
                  <th key={h} className="text-left text-xs font-semibold text-white bg-[#ff2d78]/80 px-4 py-3 first:rounded-l-lg last:rounded-r-lg whitespace-nowrap">{h}</th>
                ))}
              </tr>
            </thead>
            <tbody>
              {paginated.length === 0 ? (
                <tr><td colSpan={10} className="px-4 py-10 text-center text-gray-500 text-sm">No subscriptions found.</td></tr>
              ) : paginated.map(s => (
                <tr key={s.id} className="border-b border-gray-700/30 hover:bg-gray-700/10 transition-colors">
                  <td className="px-4 py-3">
                    <div className="flex items-center gap-2">
                      <div className="w-7 h-7 bg-[#ff2d78]/20 border border-[#ff2d78]/30 rounded-md flex items-center justify-center">
                        <Building2 className="w-4 h-4 text-[#ff2d78]" />
                      </div>
                      <span className="text-gray-200">
                        {s.companyName}
                      </span>
                    </div>
                  </td>
                  <td className="px-4 py-3 text-gray-300 font-medium">{s.plan?.name ?? '—'}</td>
                  <td className="px-4 py-3"><StatusBadge status={s.status} /></td>
                  <td className="px-4 py-3"><span className="flex items-center gap-1 text-gray-400"><Calendar className="w-4 h-4" />{s.startDate ?? '—'}</span></td>
                  <td className="px-4 py-3">
                    {s.endDate
                      ? <span className="flex items-center gap-1 text-gray-400"><Clock className="w-4 h-4" />{s.endDate}</span>
                      : <span className="text-gray-500 text-xs">No expiry</span>}
                  </td>
                  {/* Payment Status / Total Amount */}
                  <td className="px-4 py-3 text-gray-200 font-medium">
                    <div className="space-y-1">
                      <div className="flex items-center gap-1.5">
                        <PaymentStatusBadge
                          status={s.paymentStatus || 'unpaid'}
                          paid={Number(s.paidAmount) || 0}
                          total={Number(s.totalAmount) || 0}
                        />
                      </div>
                      {s.totalAmount != null ? (
                        <div>
                          <div>${Number(s.totalAmount) % 1 !== 0 ? Number(s.totalAmount).toFixed(2) : Number(s.totalAmount).toFixed(0)}</div>
                          {s.clientCount != null && s.clientCount > 0 && s.unitPrice != null && (() => {
                            const isYearly = s.billingInterval === 'yearly';
                            const durCount = isYearly ? (s.yearCount ?? null) : (s.monthCount ?? null);
                            const unit = isYearly ? 'year' : 'month';
                            return (
                              <div className="text-xs text-gray-400 mt-0.5">
                                {s.clientCount} client{s.clientCount !== 1 ? 's' : ''}
                                {durCount != null && durCount > 0 && ` × ${durCount} ${unit}${durCount !== 1 ? 's' : ''}`}
                                {` × $${Number(s.unitPrice) % 1 !== 0 ? Number(s.unitPrice).toFixed(2) : Number(s.unitPrice).toFixed(0)}`}
                              </div>
                            );
                          })()}
                        </div>
                      ) : (
                        <div>
                          <div>${Number(s.plan?.monthlyPrice ?? s.plan?.price ?? 0) % 1 !== 0
                            ? Number(s.plan?.monthlyPrice ?? s.plan?.price ?? 0).toFixed(2)
                            : Number(s.plan?.monthlyPrice ?? s.plan?.price ?? 0).toFixed(0)}/mo</div>
                          {s.plan?.yearlyPrice != null && (
                            <span className="text-gray-400 text-xs block mt-0.5">
                              ${Number(s.plan.yearlyPrice) % 1 !== 0 ? Number(s.plan.yearlyPrice).toFixed(2) : Number(s.plan.yearlyPrice).toFixed(0)}/yr
                            </span>
                          )}
                        </div>
                      )}
                    </div>
                  </td>
                  {/* Billing Cycle */}
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {s.billingInterval === 'yearly' ? 'Yearly' : s.billingInterval === 'monthly' ? 'Monthly' : '—'}
                  </td>
                  {/* Paid For */}
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {(() => {
                      const isYearly = s.billingInterval === 'yearly';
                      const c = isYearly ? (s.yearCount ?? null) : (s.monthCount ?? null);
                      const u = isYearly ? 'year' : 'month';
                      return c != null && c > 0 ? `${c} ${u}${c !== 1 ? 's' : ''}` : '—';
                    })()}
                  </td>
                  {/* Subscribed On */}
                  <td className="px-4 py-3 text-gray-400 whitespace-nowrap">
                    {s.createdAt ? new Date(s.createdAt).toLocaleDateString('en-GB', { day: '2-digit', month: 'short', year: 'numeric' }) : '—'}
                  </td>
                  <td className="px-4 py-3">
                    <div className="flex flex-wrap items-center gap-2">
                      <button
                        onClick={() => generateInvoicePDF({
                          id: s.id,
                          planName: s.plan?.name || 'Plan',
                          companyName: s.companyName || s.shelterName || 'Company',
                          status: s.status,
                          billingInterval: s.billingInterval || 'monthly',
                          clientCount: s.clientCount || 1,
                          unitPrice: s.unitPrice || 0,
                          totalAmount: s.totalAmount || Number(s.plan?.monthlyPrice ?? s.plan?.price ?? 0) || 0,
                          yearCount: s.yearCount,
                          monthCount: s.monthCount,
                          startDate: s.startDate,
                          endDate: s.endDate,
                          createdAt: s.createdAt,
                        })}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-[#ff2d78] bg-[#ff2d78]/10 hover:bg-[#ff2d78]/20 rounded-md transition-colors whitespace-nowrap"
                      >
                        <Printer className="w-3.5 h-3.5" />
                        Invoice
                      </button>
                      {s.paymentStatus !== 'paid' && (
                        <button
                          onClick={() => setSelectedSubForPayment(s)}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-blue-400 bg-blue-500/10 hover:bg-blue-500/20 rounded-md transition-colors whitespace-nowrap"
                        >
                          <DollarSign className="w-3.5 h-3.5" />
                          Add Payment
                        </button>
                      )}
                      <button
                        onClick={() => setSelectedSubForHistory(s)}
                        className="inline-flex items-center gap-1.5 px-2.5 py-1.5 text-xs font-medium text-purple-400 bg-purple-500/10 hover:bg-purple-500/20 rounded-md transition-colors whitespace-nowrap"
                      >
                        <History className="w-3.5 h-3.5" />
                        History
                      </button>
                    </div>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="flex items-center justify-between mt-4 pt-4 border-t border-gray-700/30">
          <p className="text-gray-400 text-sm">Showing {paginated.length} of {filtered.length}</p>
          <div className="flex items-center gap-2">
            <span className="text-gray-400 text-sm">Show</span>
            <select value={pageSize} onChange={e => setPageSize(Number(e.target.value))}
              className="bg-[#0d0d1a] border border-gray-700 rounded text-sm text-gray-200 px-2 py-1 focus:outline-none focus:border-[#ff2d78]">
              {[10, 25, 50].map(n => <option key={n} value={n}>{n}</option>)}
            </select>
          </div>
        </div>
      </div>

      {/* Modals */}
      {showMasterFeatures && <MasterFeaturesModal onClose={() => { setShowMasterFeatures(false); loadAll(); }} />}
      {showAddPlan && <PlanModal masterFeatures={masterFeatures} onClose={() => setShowAddPlan(false)} onSave={handleCreatePlan} />}
      {editingPlan && <PlanModal plan={editingPlan} masterFeatures={masterFeatures} onClose={() => setEditingPlan(null)} onSave={handleEditPlan} />}
      {showSubscribe && <SubscribeModal plans={plans} onClose={() => setShowSubscribe(false)} onSave={handleSubscribe} />}
      {selectedSubForPayment && (
        <AddPaymentModal
          subscription={selectedSubForPayment}
          onClose={() => setSelectedSubForPayment(null)}
          onSuccess={loadAll}
        />
      )}
      {selectedSubForHistory && (
        <PaymentHistoryModal
          subscription={selectedSubForHistory}
          onClose={() => setSelectedSubForHistory(null)}
        />
      )}
    </div>
  );
}
