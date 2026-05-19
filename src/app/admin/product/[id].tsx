import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, Image, Pressable, ScrollView, StyleSheet,
  Text, TextInput, View,
} from 'react-native';
import { useLocalSearchParams } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/context/AuthContext';
import { pickAndEncodeImage } from '@/lib/imageUtils';
import { BorderRadius, Spacing } from '@/constants/theme';
import { StockBadge } from '@/components/inventory/StockBadge';
import { StockStepper } from '@/components/inventory/StockStepper';
import { Button } from '@/components/ui/Button';
import { Modal } from '@/components/ui/Modal';

const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#2C2000', muted: '#7A6A40', white: '#ffffff',
  border: '#f0dc6e', card: '#ffffff', input: '#fffff5',
};

interface Variant {
  id: string; variant_name: string; size?: string | null;
  color?: string | null; price_override?: number | null;
  image_url?: string | null;
  inventory?: { id: string; quantity: number; low_stock_threshold: number; status: string }[];
}

interface ProductInfo {
  id: string; name: string; category: string;
  base_price: number; discount_percent?: number | null;
  image_url?: string | null;
}


export default function AdminProductEditorScreen() {
  const { id }   = useLocalSearchParams<{ id: string }>();
  const { user } = useAuth();

  const [product,  setProduct]  = useState<ProductInfo | null>(null);
  const [variants, setVariants] = useState<Variant[]>([]);
  const [loading,  setLoading]  = useState(true);

  // Product-level discount edit
  const [editingDiscount, setEditingDiscount] = useState(false);
  const [discountVal,     setDiscountVal]     = useState('');
  const [savingDiscount,  setSavingDiscount]  = useState(false);

  // Add variant modal
  const [showAdd,       setShowAdd]       = useState(false);
  const [varName,       setVarName]       = useState('');
  const [varSize,       setVarSize]       = useState('');
  const [varColor,      setVarColor]      = useState('');
  const [varPrice,      setVarPrice]      = useState('');
  const [varStock,      setVarStock]      = useState(0);
  const [varThreshold,  setVarThreshold]  = useState(5);
  const [varImageUri,   setVarImageUri]   = useState<string | null>(null);
  const [saving,        setSaving]        = useState(false);

  // Stock edits
  const [edits,       setEdits]       = useState<Record<string, { qty: number; threshold: number }>>({});
  const [savingStock, setSavingStock] = useState<string | null>(null);

  // Variant image uploading per variant
  const [uploadingImg, setUploadingImg] = useState<string | null>(null);

  const fetchData = useCallback(async () => {
    const { data } = await supabase
      .from('products')
      .select(`
        id, name, category, base_price, discount_percent, image_url,
        product_variants (
          id, variant_name, size, color, price_override, image_url,
          inventory ( id, quantity, low_stock_threshold, status )
        )
      `)
      .eq('id', id)
      .single();

    if (data) {
      const d = data as any;
      setProduct({
        id: d.id, name: d.name, category: d.category,
        base_price: d.base_price, discount_percent: d.discount_percent,
        image_url: d.image_url,
      });
      setDiscountVal(String(d.discount_percent ?? 0));
      setVariants(d.product_variants ?? []);
      const e: Record<string, { qty: number; threshold: number }> = {};
      for (const v of d.product_variants ?? []) {
        const inv = v.inventory?.[0];
        if (inv) e[v.id] = { qty: inv.quantity, threshold: inv.low_stock_threshold };
      }
      setEdits(e);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => { fetchData(); }, [fetchData]);

  // ── Save discount ──────────────────────────────────────────────────────
  const handleSaveDiscount = async () => {
    const pct = parseFloat(discountVal);
    if (isNaN(pct) || pct < 0 || pct > 100) {
      Alert.alert('Error', 'Enter a valid discount (0–100)'); return;
    }
    setSavingDiscount(true);
    const { error } = await supabase
      .from('products')
      .update({ discount_percent: pct })
      .eq('id', id);
    setSavingDiscount(false);
    if (error) { Alert.alert('Error', error.message); return; }
    Alert.alert('Saved', pct > 0 ? `Product added to Deals of the Day at ${pct}% off` : 'Discount removed');
    setEditingDiscount(false);
    fetchData();
  };

  // ── Save stock ─────────────────────────────────────────────────────────
  const handleSaveStock = async (variantId: string) => {
    const edit = edits[variantId]; if (!edit) return;
    setSavingStock(variantId);
    const variant = variants.find(v => v.id === variantId);
    const inv     = variant?.inventory?.[0];
    const curQty  = inv?.quantity ?? 0;
    if (edit.qty !== curQty) {
      const { error } = await supabase.rpc('fn_update_stock', {
        p_variant_id: variantId,
        p_new_quantity: edit.qty,
        p_change_type: edit.qty > curQty ? 'restock' : 'admin_edit',
        p_reason: 'Admin stock update',
        p_user_id: user?.id ?? null,
      });
      if (error) { Alert.alert('Error', error.message); setSavingStock(null); return; }
    }
    if (edit.threshold !== (inv?.low_stock_threshold ?? 5)) {
      await supabase.from('inventory').update({ low_stock_threshold: edit.threshold }).eq('variant_id', variantId);
    }
    setSavingStock(null);
    fetchData();
    Alert.alert('Saved', 'Stock updated');
  };

  // ── Pick + encode variant image (base64) ──────────────────────────────
  const handleUploadVariantImage = async (variantId: string) => {
    setUploadingImg(variantId);
    const base64Uri = await pickAndEncodeImage();
    setUploadingImg(null);
    if (!base64Uri) return;
    await supabase.from('product_variants').update({ image_url: base64Uri }).eq('id', variantId);
    fetchData();
    Alert.alert('Saved', 'Variant photo updated');
  };

  // ── Add variant ────────────────────────────────────────────────────────
  const handleAddVariant = async () => {
    if (!varName.trim()) { Alert.alert('Error', 'Variant name required'); return; }
    setSaving(true);

    const { data: varData, error: varErr } = await supabase
      .from('product_variants')
      .insert({
        product_id: id,
        variant_name: varName.trim(),
        size: varSize.trim() || null,
        color: varColor.trim() || null,
        price_override: varPrice ? parseFloat(varPrice) : null,
        // save base64 directly if an image was picked before submitting
        image_url: varImageUri ?? null,
      })
      .select('id')
      .single();

    if (varErr || !varData) {
      Alert.alert('Error', varErr?.message ?? 'Failed');
      setSaving(false); return;
    }

    const newId = (varData as any).id;

    // Create inventory
    await supabase.from('inventory').insert({
      variant_id: newId, quantity: varStock, low_stock_threshold: varThreshold,
    });

    if (varStock > 0) {
      await supabase.from('inventory_logs').insert({
        variant_id: newId, change_type: 'initial',
        quantity_before: 0, quantity_after: varStock, quantity_change: varStock,
        reason: 'Initial stock', performed_by: user?.id ?? null,
      });
    }

    setSaving(false);
    setShowAdd(false);
    setVarName(''); setVarSize(''); setVarColor(''); setVarPrice('');
    setVarStock(0); setVarThreshold(5); setVarImageUri(null);
    fetchData();
  };

  const inp = [S.input];

  if (loading || !product) return <View style={{ flex: 1, backgroundColor: C.bg }} />;

  return (
    <ScrollView style={{ backgroundColor: C.bg }} contentContainerStyle={S.scroll}>

      {/* ── Product info card ───────────────────────────────── */}
      <View style={S.card}>
        <Text style={S.productName}>{product.name}</Text>
        <Text style={S.productMeta}>{product.category} · Base price: ₱{product.base_price.toLocaleString()}</Text>
      </View>

      {/* ── Discount / Deals of the Day ─────────────────────── */}
      <View style={S.card}>
        <View style={S.rowBetween}>
          <View>
            <Text style={S.cardTitle}>Deals of the Day Discount</Text>
            <Text style={S.cardSub}>
              {(product.discount_percent ?? 0) > 0
                ? `Currently ${product.discount_percent}% off — visible in Deals of the Day`
                : 'No discount — not shown in Deals of the Day'}
            </Text>
          </View>
          <Pressable onPress={() => setEditingDiscount(!editingDiscount)} style={S.editBtn}>
            <Text style={S.editBtnTxt}>{editingDiscount ? 'Cancel' : 'Edit'}</Text>
          </Pressable>
        </View>

        {editingDiscount && (
          <View style={S.discountRow}>
            <TextInput
              style={[inp, { flex: 1 }]}
              value={discountVal}
              onChangeText={setDiscountVal}
              keyboardType="decimal-pad"
              placeholder="e.g. 20 for 20% off (0 = no deal)"
              placeholderTextColor={C.muted}
            />
            <Pressable
              onPress={handleSaveDiscount}
              disabled={savingDiscount}
              style={[S.saveBtn, { opacity: savingDiscount ? 0.6 : 1 }]}>
              <Text style={S.saveBtnTxt}>{savingDiscount ? 'Saving...' : 'Save'}</Text>
            </Pressable>
          </View>
        )}
      </View>

      {/* ── Variants ─────────────────────────────────────────── */}
      <View style={S.secHeader}>
        <Text style={S.secTitle}>Variants ({variants.length})</Text>
        <Button title="+ Add Variant" size="sm" onPress={() => setShowAdd(true)} />
      </View>

      {variants.map(v => {
        const inv  = v.inventory?.[0];
        const edit = edits[v.id] ?? { qty: inv?.quantity ?? 0, threshold: inv?.low_stock_threshold ?? 5 };
        const changed = edit.qty !== (inv?.quantity ?? 0) || edit.threshold !== (inv?.low_stock_threshold ?? 5);

        return (
          <View key={v.id} style={S.varCard}>
            {/* Variant header */}
            <View style={S.varHeader}>
              {/* Image */}
              <Pressable onPress={() => handleUploadVariantImage(v.id)} style={S.varImgBtn}>
                {v.image_url
                  ? <Image source={{ uri: v.image_url }} style={S.varImg} resizeMode="cover" />
                  : <View style={S.varImgEmpty}><Text style={S.varImgPlaceholderTxt}>+ Photo</Text></View>}
                <View style={S.varImgOverlay}>
                  <Text style={S.varImgOverlayTxt}>
                    {uploadingImg === v.id ? 'Saving...' : 'Change'}
                  </Text>
                </View>
              </Pressable>

              {/* Info */}
              <View style={{ flex: 1 }}>
                <Text style={S.varName}>{v.variant_name}</Text>
                <Text style={S.varMeta}>
                  {[v.size, v.color].filter(Boolean).join(' · ')}
                  {v.price_override ? ` · ₱${v.price_override.toLocaleString()}` : ''}
                </Text>
                <StockBadge status={(inv?.status ?? 'out_of_stock') as any} quantity={edit.qty} />
              </View>
            </View>

            {/* Stock controls */}
            <View style={S.stockRow}>
              <View style={{ flex: 1 }}>
                <Text style={S.stockLabel}>Stock Quantity</Text>
                <StockStepper
                  value={edit.qty}
                  onChange={val => setEdits(e => ({ ...e, [v.id]: { ...edit, qty: val } }))}
                  max={9999}
                />
              </View>
              <View style={{ flex: 1 }}>
                <Text style={S.stockLabel}>Low Stock Alert</Text>
                <StockStepper
                  value={edit.threshold}
                  onChange={val => setEdits(e => ({ ...e, [v.id]: { ...edit, threshold: val } }))}
                  max={100}
                />
              </View>
            </View>

            {changed && (
              <Button
                title={savingStock === v.id ? 'Saving...' : 'Save Stock Changes'}
                onPress={() => handleSaveStock(v.id)}
                loading={savingStock === v.id}
                fullWidth size="sm"
                style={{ marginTop: 8 }}
              />
            )}
          </View>
        );
      })}

      {variants.length === 0 && (
        <View style={S.empty}>
          <Text style={S.emptyTxt}>No variants yet. Add one to get started.</Text>
        </View>
      )}

      {/* ── Add Variant Modal ─────────────────────────────────── */}
      <Modal visible={showAdd} onClose={() => setShowAdd(false)} title="Add Variant">
        <View style={{ gap: Spacing.two }}>
          {/* Image picker */}
          <Pressable
            onPress={async () => {
              const uri = await pickAndEncodeImage();
              if (uri) setVarImageUri(uri);
            }}
            style={S.imgPicker}>
            {varImageUri
              ? <Image source={{ uri: varImageUri }} style={S.imgPickerImg} resizeMode="cover" />
              : <Text style={S.imgPickerTxt}>Tap to select variant photo</Text>}
          </Pressable>

          <View>
            <Text style={S.label}>Variant Name *</Text>
            <TextInput style={inp} value={varName} onChangeText={setVarName}
              placeholder="e.g. Red Oak Sofa"
              placeholderTextColor={C.muted} />
          </View>

          <View style={{ flexDirection: 'row', gap: 10 }}>
            <View style={{ flex: 1 }}>
              <Text style={S.label}>Size</Text>
              <TextInput style={inp} value={varSize} onChangeText={setVarSize}
                placeholder="L / XL" placeholderTextColor={C.muted} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={S.label}>Color</Text>
              <TextInput style={inp} value={varColor} onChangeText={setVarColor}
                placeholder="Red" placeholderTextColor={C.muted} />
            </View>
          </View>

          <View>
            <Text style={S.label}>Price Override (₱)</Text>
            <TextInput style={inp} value={varPrice} onChangeText={setVarPrice}
              placeholder="Leave blank to use base price"
              placeholderTextColor={C.muted} keyboardType="decimal-pad" />
          </View>

          <View style={{ flexDirection: 'row', gap: Spacing.three }}>
            <View style={{ flex: 1 }}>
              <Text style={S.label}>Initial Stock</Text>
              <StockStepper value={varStock} onChange={setVarStock} max={9999} />
            </View>
            <View style={{ flex: 1 }}>
              <Text style={S.label}>Low Alert At</Text>
              <StockStepper value={varThreshold} onChange={setVarThreshold} max={100} />
            </View>
          </View>

          <Button title="Add Variant" onPress={handleAddVariant}
            loading={saving} fullWidth size="lg" style={{ marginTop: 8 }} />
        </View>
      </Modal>
    </ScrollView>
  );
}

const S = StyleSheet.create({
  scroll: { padding: Spacing.three, gap: 14, paddingBottom: 60 },

  card: {
    backgroundColor: C.card, borderRadius: BorderRadius.lg,
    padding: Spacing.three, gap: 6,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.07, shadowRadius: 8, elevation: 3,
  },
  productName: { fontSize: 20, fontWeight: '800', color: C.text },
  productMeta: { fontSize: 13, color: C.muted },

  cardTitle: { fontSize: 15, fontWeight: '700', color: C.text },
  cardSub: { fontSize: 12, color: C.muted, marginTop: 2 },
  rowBetween: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'flex-start' },
  editBtn: {
    backgroundColor: C.amber, borderRadius: BorderRadius.md,
    paddingHorizontal: 12, paddingVertical: 6,
  },
  editBtnTxt: { color: C.white, fontWeight: '700', fontSize: 12 },
  discountRow: { flexDirection: 'row', gap: 10, alignItems: 'center', marginTop: 10 },
  saveBtn: {
    backgroundColor: C.deep, borderRadius: BorderRadius.md,
    paddingHorizontal: 16, paddingVertical: 11,
  },
  saveBtnTxt: { color: C.white, fontWeight: '700', fontSize: 13 },

  secHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginTop: 4 },
  secTitle: { fontSize: 16, fontWeight: '800', color: C.text },

  varCard: {
    backgroundColor: C.card, borderRadius: BorderRadius.lg,
    padding: Spacing.three, gap: 12,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 },
    shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
  },
  varHeader: { flexDirection: 'row', gap: 12, alignItems: 'flex-start' },
  varImgBtn: { width: 80, height: 80, borderRadius: BorderRadius.md, overflow: 'hidden', position: 'relative' },
  varImg: { width: 80, height: 80 },
  varImgEmpty: {
    width: 80, height: 80, backgroundColor: '#ecdfa0',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: C.border, borderStyle: 'dashed', borderRadius: BorderRadius.md,
  },
  varImgPlaceholderTxt: { fontSize: 11, color: C.muted, fontWeight: '600' },
  varImgOverlay: {
    position: 'absolute', bottom: 0, left: 0, right: 0,
    backgroundColor: 'rgba(0,0,0,0.45)', paddingVertical: 3, alignItems: 'center',
  },
  varImgOverlayTxt: { color: C.white, fontSize: 10, fontWeight: '700' },
  varName: { fontSize: 15, fontWeight: '700', color: C.text, marginBottom: 2 },
  varMeta: { fontSize: 12, color: C.muted, marginBottom: 6 },

  stockRow: { flexDirection: 'row', gap: Spacing.three },
  stockLabel: { fontSize: 12, fontWeight: '600', color: C.muted, marginBottom: 6 },

  empty: { alignItems: 'center', padding: Spacing.four },
  emptyTxt: { fontSize: 14, color: C.muted },

  imgPicker: {
    height: 140, backgroundColor: '#ecdfa0', borderRadius: BorderRadius.md,
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 2, borderColor: C.border, borderStyle: 'dashed', overflow: 'hidden',
  },
  imgPickerImg: { width: '100%', height: '100%' },
  imgPickerTxt: { color: C.muted, fontWeight: '600', fontSize: 14 },

  label: { fontSize: 13, fontWeight: '600', color: C.muted, marginBottom: 6 },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: BorderRadius.md,
    backgroundColor: C.input, paddingHorizontal: Spacing.three,
    paddingVertical: 10, fontSize: 14, color: C.text,
  },
});
