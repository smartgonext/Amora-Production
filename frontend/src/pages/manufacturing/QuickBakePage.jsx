import { useState, useMemo } from 'react';
import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import toast from 'react-hot-toast';
import { FiPlusCircle, FiCheckCircle, FiPackage, FiSend, FiRefreshCw, FiSearch } from 'react-icons/fi';
import apiClient from '../../api/client';

export default function QuickBakePage() {
  const queryClient = useQueryClient();
  const [selectedProductId, setSelectedProductId] = useState('');
  const [qty, setQty] = useState('50');
  const [deductBom, setDeductBom] = useState(false);
  const [sendToShop, setSendToShop] = useState(true);
  const [notes, setNotes] = useState('Daily Bakery Production');
  const [searchTerm, setSearchTerm] = useState('');

  const { data: productsRes, isLoading: loadingProducts } = useQuery({
    queryKey: ['quick-bake-products'],
    queryFn: async () => (await apiClient.get('/products')).data,
  });
  const products = useMemo(() => {
    const list = productsRes?.data || [];
    return list.filter((p) => !p.is_raw_material && !p.is_service);
  }, [productsRes]);

  const filteredProducts = useMemo(() => {
    const q = searchTerm.trim().toLowerCase();
    if (!q) return products;
    return products.filter(
      (p) =>
        String(p.name || '').toLowerCase().includes(q) ||
        String(p.sku || '').toLowerCase().includes(q)
    );
  }, [products, searchTerm]);

  const { data: recentRes, refetch: refetchRecent } = useQuery({
    queryKey: ['quick-bake-recent'],
    queryFn: async () => (await apiClient.get('/bakery/quick-produce/recent')).data,
    refetchInterval: 15000,
  });
  const recentLogs = recentRes?.data || [];

  const selectedProduct = products.find((p) => String(p.id) === String(selectedProductId));

  const produceMutation = useMutation({
    mutationFn: async () => {
      const n = Number(qty);
      if (!selectedProductId) throw new Error('Please choose a bakery item first');
      if (!Number.isFinite(n) || n <= 0) throw new Error('Please enter a valid quantity greater than 0');
      const res = await apiClient.post('/bakery/quick-produce', {
        product_id: Number(selectedProductId),
        qty: n,
        deduct_bom: deductBom,
        send_to_shop: sendToShop,
        notes: notes.trim() || 'Daily Bakery Production',
      });
      return res.data?.data;
    },
    onSuccess: (data) => {
      toast.success(data?.message || 'Stock added and sent to POS!');
      queryClient.invalidateQueries({ queryKey: ['quick-bake-products'] });
      queryClient.invalidateQueries({ queryKey: ['products'] });
      refetchRecent();
      setQty('50');
    },
    onError: (err) => {
      toast.error(err?.response?.data?.errors?.[0] || err.message || 'Failed to add stock');
    },
  });

  const quickQtyButtons = [10, 20, 30, 50, 100];

  return (
    <div className="max-w-6xl mx-auto space-y-6">
      {/* Simple Friendly Header */}
      <div className="bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-extrabold text-slate-900 dark:text-white flex items-center gap-2.5">
            <FiPackage className="text-emerald-600" />
            Daily Bake / Quick BOQ Stock
          </h1>
          <p className="text-sm text-slate-600 dark:text-slate-400 mt-1">
            Super easy 2-step entry: <strong>Pick item</strong> → <strong>Enter baked qty</strong> → <strong>Add Stock &amp; Send to Shop POS</strong>.
          </p>
        </div>
        <div className="px-4 py-2.5 rounded-xl bg-amber-50 border border-amber-200 text-amber-900 text-xs font-semibold max-w-xs">
          No label needed for loose items like <strong>Puff &amp; Samosa</strong> — they go straight to POS for direct billing!
        </div>
      </div>

      {/* Main 2-Column Simple Layout */}
      <div className="grid grid-cols-1 lg:grid-cols-5 gap-6">
        {/* Left: Huge Friendly Form (3 cols) */}
        <div className="lg:col-span-3 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-6 shadow-sm space-y-5">
          {/* Step 1: Pick Product */}
          <div className="space-y-2">
            <label className="block text-sm font-extrabold text-slate-800 dark:text-white">
              Step 1: Select Baked Item (e.g. Veg Puff, Samosa, Cookies)
            </label>
            <div className="relative">
              <FiSearch className="absolute left-3.5 top-3.5 text-slate-400 w-4 h-4" />
              <input
                type="text"
                value={searchTerm}
                onChange={(e) => setSearchTerm(e.target.value)}
                placeholder="Search item name or code..."
                className="w-full pl-10 pr-4 py-2.5 border border-slate-300 dark:border-slate-700 rounded-xl text-sm bg-slate-50 dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              />
            </div>
            {loadingProducts ? (
              <div className="text-sm text-slate-500 py-2">Loading items...</div>
            ) : (
              <select
                value={selectedProductId}
                onChange={(e) => setSelectedProductId(e.target.value)}
                className="w-full px-4 py-3 border-2 border-slate-300 dark:border-slate-700 rounded-xl text-base font-bold bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
              >
                <option value="">-- Tap to Choose Item --</option>
                {filteredProducts.map((p) => (
                  <option key={p.id} value={p.id}>
                    {p.name} {p.sku ? `(${p.sku})` : ''} — Current Stock: {p.current_stock ?? 0}
                  </option>
                ))}
              </select>
            )}
            {selectedProduct && (
              <div className="flex items-center justify-between px-4 py-2.5 rounded-xl bg-emerald-50 border border-emerald-200 text-sm">
                <span className="font-bold text-emerald-900">{selectedProduct.name}</span>
                <span className="font-extrabold text-emerald-700">
                  In Stock Now: {selectedProduct.current_stock ?? 0} pcs
                </span>
              </div>
            )}
          </div>

          {/* Step 2: Enter Quantity */}
          <div className="space-y-2">
            <label className="block text-sm font-extrabold text-slate-800 dark:text-white">
              Step 2: Quantity Baked Today
            </label>
            <input
              type="number"
              min="1"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              className="w-full px-4 py-3.5 border-2 border-slate-300 dark:border-slate-700 rounded-xl text-2xl font-black text-center bg-white dark:bg-slate-800 text-slate-900 dark:text-white focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
            <div className="flex flex-wrap gap-2">
              {quickQtyButtons.map((n) => (
                <button
                  key={n}
                  type="button"
                  onClick={() => setQty(String(n))}
                  className={`px-4 py-2 rounded-lg text-sm font-bold border transition ${
                    Number(qty) === n
                      ? 'bg-emerald-600 text-white border-emerald-600'
                      : 'bg-slate-100 hover:bg-slate-200 text-slate-800 border-slate-300'
                  }`}
                >
                  +{n}
                </button>
              ))}
            </div>
          </div>

          {/* Simple Optional Checkboxes */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={sendToShop}
                onChange={(e) => setSendToShop(e.target.checked)}
                className="w-5 h-5 mt-0.5 rounded text-emerald-600"
              />
              <span className="text-xs leading-tight">
                <strong className="block text-slate-900 text-sm">Auto-Send to Shop POS</strong>
                <span className="text-slate-600">Stock immediately syncs to MainPOS &amp; SubPOS</span>
              </span>
            </label>

            <label className="flex items-start gap-3 p-3 rounded-xl border border-slate-200 bg-slate-50 cursor-pointer">
              <input
                type="checkbox"
                checked={deductBom}
                onChange={(e) => setDeductBom(e.target.checked)}
                className="w-5 h-5 mt-0.5 rounded text-indigo-600"
              />
              <span className="text-xs leading-tight">
                <strong className="block text-slate-900 text-sm">Deduct Raw Material (BOQ)</strong>
                <span className="text-slate-600">Optional — only if recipe is configured</span>
              </span>
            </label>
          </div>

          {/* Notes */}
          <div>
            <label className="block text-xs font-bold text-slate-600 uppercase mb-1">Batch Note (Optional)</label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Morning Batch / Evening Batch"
              className="w-full px-3.5 py-2.5 border border-slate-300 rounded-xl text-sm bg-white text-slate-900 focus:outline-none focus:ring-2 focus:ring-emerald-500"
            />
          </div>

          {/* Huge Submit Button */}
          <button
            type="button"
            disabled={produceMutation.isPending || !selectedProductId}
            onClick={() => produceMutation.mutate()}
            className="w-full py-4 rounded-xl bg-emerald-600 hover:bg-emerald-700 disabled:opacity-50 text-white text-base font-black uppercase tracking-wide shadow-lg flex items-center justify-center gap-2.5 transition active:scale-[0.99]"
          >
            {produceMutation.isPending ? (
              <>
                <FiRefreshCw className="w-5 h-5 animate-spin" />
                Adding Stock...
              </>
            ) : (
              <>
                <FiPlusCircle className="w-5 h-5" />
                Add Stock &amp; Send to Shop
                <FiSend className="w-4 h-4" />
              </>
            )}
          </button>
        </div>

        {/* Right: Recent Daily Entries (2 cols) */}
        <div className="lg:col-span-2 bg-white dark:bg-slate-900 rounded-2xl border border-slate-200 dark:border-slate-800 p-5 shadow-sm flex flex-col">
          <div className="flex items-center justify-between mb-4">
            <h2 className="text-base font-extrabold text-slate-900 dark:text-white flex items-center gap-2">
              <FiCheckCircle className="text-emerald-600" />
              Today&apos;s Bake Entries
            </h2>
            <button
              type="button"
              onClick={() => refetchRecent()}
              className="p-2 rounded-lg border border-slate-200 hover:bg-slate-100 text-slate-600"
              title="Refresh"
            >
              <FiRefreshCw className="w-4 h-4" />
            </button>
          </div>

          {recentLogs.length === 0 ? (
            <div className="flex-1 flex items-center justify-center text-center text-sm text-slate-500 py-10">
              No bake entries yet today.<br />Add your first batch on the left!
            </div>
          ) : (
            <div className="space-y-2.5 overflow-y-auto max-h-[480px] pr-1">
              {recentLogs.map((log) => (
                <div
                  key={log.id}
                  className="p-3 rounded-xl border border-slate-200 bg-slate-50 flex items-center justify-between gap-2"
                >
                  <div className="min-w-0">
                    <div className="font-bold text-slate-900 text-sm truncate">{log.product_name}</div>
                    <div className="text-xs text-slate-500 truncate">{log.notes || 'Daily Production'}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className="text-sm font-black text-emerald-700">+{log.qty_added}</div>
                    <div className="text-[11px] font-semibold text-slate-600">Bal: {log.running_balance}</div>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
