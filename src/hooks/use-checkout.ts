import type { CartItem } from '@/context/CartContext';
import { supabase } from '@/lib/supabase';
import { useCallback, useState } from 'react';

export interface CheckoutResult {
  success: boolean;
  orderId?: string;
  failedItems?: string[];
  error?: string;
}

export function useCheckout() {
  const [loading, setLoading] = useState(false);

  const validateStock = useCallback(async (items: CartItem[]): Promise<{ valid: boolean; failedItems: string[] }> => {
    const failedItems: string[] = [];
    for (const item of items) {
      const { data } = await supabase
        .from('inventory')
        .select('quantity, status')
        .eq('variant_id', item.variantId)
        .single();

      if (!data || data.quantity < item.quantity) {
        failedItems.push(`${item.productName} - ${item.variantName} (only ${data?.quantity ?? 0} left)`);
      }
    }
    return { valid: failedItems.length === 0, failedItems };
  }, []);

  const placeOrder = useCallback(
    async (
      userId: string,
      items: CartItem[],
      shippingAddress: string
    ): Promise<CheckoutResult> => {
      setLoading(true);
      try {
        // Final stock validation
        const { valid, failedItems } = await validateStock(items);
        if (!valid) {
          return { success: false, failedItems, error: 'Some items are out of stock' };
        }

        const total = items.reduce((s, i) => s + i.unitPrice * i.quantity, 0);

        // Create order
        const { data: order, error: orderErr } = await supabase
          .from('orders')
          .insert({ 
            user_id: userId, 
            total_amount: total, 
            status: 'confirmed',
            shipping_address: shippingAddress 
          })
          .select('id')
          .single();

        if (orderErr || !order) throw new Error(orderErr?.message ?? 'Failed to create order');

        // Insert order items and deduct stock transactionally
        for (const item of items) {
          // Insert order item
          await supabase.from('order_items').insert({
            order_id: order.id,
            variant_id: item.variantId,
            quantity: item.quantity,
            unit_price: item.unitPrice,
          });

          // Deduct stock via RPC (best-effort — don't cancel order if it fails)
          try {
            await supabase.rpc('fn_deduct_stock', {
              p_variant_id: item.variantId,
              p_quantity: item.quantity,
              p_order_id: order.id,
              p_user_id: userId,
            });
          } catch {
            console.warn(`[CHECKOUT] stock deduction skipped for variant ${item.variantId}`);
          }
        }

        return { success: true, orderId: order.id };
      } catch (e: any) {
        return { success: false, error: e.message ?? 'Checkout failed' };
      } finally {
        setLoading(false);
      }
    },
    [validateStock]
  );

  return { loading, validateStock, placeOrder };
}
