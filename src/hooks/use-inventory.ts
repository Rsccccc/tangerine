import { useCallback, useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';

export interface InventoryRecord {
  id: string;
  variant_id: string;
  quantity: number;
  low_stock_threshold: number;
  status: 'in_stock' | 'low_stock' | 'out_of_stock' | 'pre_order';
  restock_date?: string | null;
  updated_at: string;
}

export interface InventoryLogRecord {
  id: string;
  variant_id: string;
  change_type: string;
  quantity_before: number;
  quantity_after: number;
  quantity_change: number;
  reason?: string | null;
  performed_by?: string | null;
  order_id?: string | null;
  created_at: string;
  product_variants?: {
    variant_name: string;
    products?: { name: string } | null;
  } | null;
}

export interface LowStockItem {
  variantId: string;
  variantName: string;
  productName: string;
  quantity: number;
  threshold: number;
  status: string;
}

export function useInventory(variantId: string | null) {
  const [inventory, setInventory] = useState<InventoryRecord | null>(null);
  const [loading, setLoading] = useState(true);

  const fetchInventory = useCallback(async () => {
    if (!variantId) return;
    const { data } = await supabase
      .from('inventory')
      .select('*')
      .eq('variant_id', variantId)
      .single();
    if (data) setInventory(data as InventoryRecord);
    setLoading(false);
  }, [variantId]);

  useEffect(() => {
    fetchInventory();
    if (!variantId) return;
    const channel = supabase
      .channel(`inventory-${variantId}`)
      .on(
        'postgres_changes',
        { event: 'UPDATE', schema: 'public', table: 'inventory', filter: `variant_id=eq.${variantId}` },
        (payload) => setInventory(payload.new as InventoryRecord)
      )
      .subscribe();
    return () => { supabase.removeChannel(channel); };
  }, [variantId, fetchInventory]);

  return { inventory, loading, refresh: fetchInventory };
}

export function useLowStockAlerts() {
  const [items, setItems] = useState<LowStockItem[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const { data } = await supabase
      .from('inventory')
      .select(`
        variant_id, quantity, low_stock_threshold, status,
        product_variants (
          variant_name,
          products ( name )
        )
      `)
      .in('status', ['low_stock', 'out_of_stock'])
      .order('quantity', { ascending: true });

    if (data) {
      setItems(
        data.map((row: any) => ({
          variantId: row.variant_id,
          variantName: row.product_variants?.variant_name ?? '',
          productName: row.product_variants?.products?.name ?? '',
          quantity: row.quantity,
          threshold: row.low_stock_threshold,
          status: row.status,
        }))
      );
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { items, loading, refresh: fetch };
}

export function useInventoryLogs(variantId?: string) {
  const [logs, setLogs] = useState<InventoryLogRecord[]>([]);
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    let query = supabase
      .from('inventory_logs')
      .select(`
        *,
        product_variants ( variant_name, products ( name ) )
      `)
      .order('created_at', { ascending: false })
      .limit(100);

    if (variantId) query = query.eq('variant_id', variantId);

    const { data } = await query;
    if (data) setLogs(data as InventoryLogRecord[]);
    setLoading(false);
  }, [variantId]);

  useEffect(() => { fetch(); }, [fetch]);

  return { logs, loading, refresh: fetch };
}

export function useInventorySummary() {
  const [summary, setSummary] = useState({
    totalSkus: 0,
    inStock: 0,
    lowStock: 0,
    outOfStock: 0,
    totalUnits: 0,
  });
  const [loading, setLoading] = useState(true);

  const fetch = useCallback(async () => {
    const { data } = await supabase.from('inventory').select('status, quantity');
    if (data) {
      setSummary({
        totalSkus: data.length,
        inStock: data.filter((r: any) => r.status === 'in_stock').length,
        lowStock: data.filter((r: any) => r.status === 'low_stock').length,
        outOfStock: data.filter((r: any) => r.status === 'out_of_stock').length,
        totalUnits: data.reduce((s: number, r: any) => s + r.quantity, 0),
      });
    }
    setLoading(false);
  }, []);

  useEffect(() => { fetch(); }, [fetch]);

  return { summary, loading, refresh: fetch };
}
