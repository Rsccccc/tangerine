import React, { createContext, useCallback, useContext, useEffect, useState } from 'react';
import { getItem, setItem } from '@/lib/storage';
import { useAuth } from '@/context/AuthContext';

// ── Types ──────────────────────────────────────────────────────────────────────
export interface WishlistItem {
  variantId:   string;
  variantName: string;
  productId:   string;
  productName: string;
  category:    string;
  basePrice:   number;
  imageUrl?:   string | null;
}

interface WishlistContextType {
  items:       WishlistItem[];
  addItem:     (item: WishlistItem) => void;
  removeItem:  (variantId: string) => void;
  isWishlisted:(variantId: string) => boolean;
  toggleItem:  (item: WishlistItem) => void;
  count:       number;
}

const WishlistContext = createContext<WishlistContextType>({
  items:        [],
  addItem:      () => {},
  removeItem:   () => {},
  isWishlisted: () => false,
  toggleItem:   () => {},
  count:        0,
});

// Storage key scoped per user so wishlists never bleed between accounts
function wishlistKey(userId: string) {
  return `@tangerine_wishlist_${userId}`;
}

export function WishlistProvider({ children }: { children: React.ReactNode }) {
  const { user } = useAuth();
  const [items, setItems] = useState<WishlistItem[]>([]);

  // Reload whenever the logged-in user changes (or on first mount)
  useEffect(() => {
    if (!user) {
      setItems([]);
      return;
    }
    getItem(wishlistKey(user.id)).then((s) => {
      setItems(s ? JSON.parse(s) : []);
    });
  }, [user?.id]);

  // ── Helpers ──────────────────────────────────────────────────────────────────
  const persist = useCallback(
    (next: WishlistItem[]) => {
      if (!user) return;
      setItems(next);
      setItem(wishlistKey(user.id), JSON.stringify(next));
    },
    [user?.id]
  );

  const addItem = useCallback(
    (item: WishlistItem) => {
      if (!user) return;
      setItems((prev) => {
        if (prev.find((i) => i.variantId === item.variantId)) return prev;
        const next = [...prev, item];
        setItem(wishlistKey(user.id), JSON.stringify(next));
        return next;
      });
    },
    [user?.id]
  );

  const removeItem = useCallback(
    (variantId: string) => {
      if (!user) return;
      setItems((prev) => {
        const next = prev.filter((i) => i.variantId !== variantId);
        setItem(wishlistKey(user.id!), JSON.stringify(next));
        return next;
      });
    },
    [user?.id]
  );

  const isWishlisted = useCallback(
    (variantId: string) => items.some((i) => i.variantId === variantId),
    [items]
  );

  const toggleItem = useCallback(
    (item: WishlistItem) => {
      if (!user) return;
      setItems((prev) => {
        const exists = prev.find((i) => i.variantId === item.variantId);
        const next   = exists
          ? prev.filter((i) => i.variantId !== item.variantId)
          : [...prev, item];
        setItem(wishlistKey(user.id), JSON.stringify(next));
        return next;
      });
    },
    [user?.id]
  );

  return (
    <WishlistContext.Provider value={{ items, addItem, removeItem, isWishlisted, toggleItem, count: items.length }}>
      {children}
    </WishlistContext.Provider>
  );
}

export function useWishlist() {
  return useContext(WishlistContext);
}
