/**
 * Admin Products Screen
 * - Add Product modal includes inline variant management
 * - Each variant can have its own photo (base64, compressed)
 * - All prices in Philippine Pesos (₱)
 */
import React, { useCallback, useEffect, useState } from 'react';
import {
  ActivityIndicator, Alert, FlatList, Image,
  Pressable, RefreshControl, ScrollView,
  StyleSheet, Text, TextInput, View,
} from 'react-native';
import { router } from 'expo-router';
import { supabase } from '@/lib/supabase';
import { pickAndEncodeImage } from '@/lib/imageUtils';
import { BorderRadius, Spacing } from '@/constants/theme';
import { StockBadge } from '@/components/inventory/StockBadge';
import { Modal } from '@/components/ui/Modal';

const C = {
  bg: '#fffec5', amber: '#fdb352', deep: '#e8830a',
  text: '#2C2000', muted: '#7A6A40', white: '#ffffff',
  border: '#f0dc6e', card: '#ffffff', input: '#fffff5',
  danger: '#DC2626', dangerBg: '#FEE2E2',
  varBg: '#fffadc',
};

const CATEGORIES = ['Living Room','Bedroom','Dining Room','Office','Outdoor','Storage','Decor'];

// ── Types ─────────────────────────────────────────────────────────────────────
interface Product {
  id: string; name: string; category: string;
  base_price: number; image_url?: string | null;
  discount_percent?: number | null;
  is_active: boolean; description?: string;
  product_variants?: { id: string; variant_name: string; image_url?: string | null; inventory?: { quantity: number; status: string }[] }[];
}

interface DraftVariant {
  key: string;           // local only
  name: string;
  color: string;
  size: string;
  priceOverride: string;
  discount: string;      // per-variant discount %
  stock: string;
  photo: string | null;  // base64 data URI
}

// ── helpers ────────────────────────────────────────────────────────────────────
function mkVariant(): DraftVariant {
  return { key: String(Date.now()), name: '', color: '', size: '', priceOverride: '', discount: '0', stock: '0', photo: null };
}
function getStatus(p: Product) {
  const all = (p.product_variants ?? []).flatMap(v => v.inventory ?? []);
  if (!all.length) return 'out_of_stock';
  if (all.every(i => i.status === 'out_of_stock')) return 'out_of_stock';
  if (all.some(i => i.status === 'low_stock')) return 'low_stock';
  return 'in_stock';
}
function getTotalUnits(p: Product) {
  return (p.product_variants ?? []).flatMap(v => v.inventory ?? []).reduce((s, i) => s + i.quantity, 0);
}

// ── Main ──────────────────────────────────────────────────────────────────────
export default function AdminProductsScreen() {
  const [products,   setProducts]   = useState<Product[]>([]);
  const [loading,    setLoading]    = useState(true);
  const [refreshing, setRefreshing] = useState(false);
  const [search,     setSearch]     = useState('');
  const [showModal,  setShowModal]  = useState(false);

  // update modal
  const [updateModal, setUpdateModal] = useState<Product | null>(null);
  const [uName, setUName] = useState('');
  const [uCat, setUCat] = useState('Living Room');
  const [uPrice, setUPrice] = useState('');
  const [uDiscount, setUDiscount] = useState('0');
  const [uDesc, setUDesc] = useState('');
  const [uSaving, setUSaving] = useState(false);
  const [uVariants, setUVariants] = useState<DraftVariant[]>([]);
  const [uPickingKey, setUPickingKey] = useState<string | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<string | null>(null);

  // product fields
  const [name,     setName]     = useState('');
  const [cat,      setCat]      = useState('Living Room');
  const [price,    setPrice]    = useState('');
  const [discount, setDiscount] = useState('0');
  const [stock,    setStock]    = useState('0');
  const [desc,     setDesc]     = useState('');
  const [saving,   setSaving]   = useState(false);

  // variants
  const [variants, setVariants] = useState<DraftVariant[]>([]);
  const [pickingVarKey, setPickingVarKey] = useState<string | null>(null);

  // ── fetch ──────────────────────────────────────────────────────────────────
  const fetchProducts = useCallback(async () => {
    const { data } = await supabase
      .from('products')
      .select('id,name,category,base_price,image_url,discount_percent,is_active,description,product_variants(image_url,inventory(quantity,status))')
      .order('created_at', { ascending: false });
    if (data) setProducts(data as Product[]);
    setLoading(false); setRefreshing(false);
  }, []);

  useEffect(() => { fetchProducts(); }, [fetchProducts]);

  const filtered = products.filter(p =>
    p.name.toLowerCase().includes(search.toLowerCase()) ||
    p.category.toLowerCase().includes(search.toLowerCase())
  );

  // ── reset ──────────────────────────────────────────────────────────────────
  const resetForm = () => {
    setName(''); setCat('Living Room'); setPrice('');
    setDiscount('0'); setStock('0'); setDesc(''); setVariants([]);
  };

  // ── pick variant photo ─────────────────────────────────────────────────────
  const handlePickVariantPhoto = async (key: string) => {
    setPickingVarKey(key);
    const uri = await pickAndEncodeImage();
    setPickingVarKey(null);
    if (!uri) return;
    setVariants(vs => vs.map(v => v.key === key ? { ...v, photo: uri } : v));
  };

  // ── update single variant field ────────────────────────────────────────────
  const updateVariant = (key: string, patch: Partial<DraftVariant>) =>
    setVariants(vs => vs.map(v => v.key === key ? { ...v, ...patch } : v));

  // ── create product + variants ──────────────────────────────────────────────
  const handleCreate = async () => {
    if (!name.trim()) { Alert.alert('Required', 'Product name is required.'); return; }
    const variantsToSave = variants.filter(v => v.name.trim());
    if (variantsToSave.length === 0) {
      Alert.alert('Required', 'Add at least one variant with a name and price.'); return;
    }
    const firstPrice = parseFloat(variantsToSave[0].priceOverride);
    if (isNaN(firstPrice) || firstPrice <= 0) {
      Alert.alert('Required', 'The first variant must have a valid price.'); return;
    }

    setSaving(true);
    console.log('[CREATE] Starting product creation:', name.trim());

    // 1. Insert product — base_price = first variant's price
    const { data: prodData, error: prodErr } = await supabase
      .from('products')
      .insert({
        name: name.trim(),
        category: cat,
        base_price: firstPrice,
        discount_percent: 0,  // discount is now per-variant
        description: desc.trim() || null,
        image_url: null,   // card image comes from first variant
        is_active: true,
      })
      .select('id')
      .single();

    if (prodErr || !prodData) {
      setSaving(false);
      console.error('[CREATE] Product insert failed:', prodErr?.message);
      Alert.alert('Error', `Failed to create product:\n${prodErr?.message ?? 'Unknown error'}`);
      return;
    }

    const productId = (prodData as any).id;
    console.log('[CREATE] Product created with ID:', productId);

    // 2. Insert variants (always at least 1 since we validated above)
    console.log('[CREATE] Variants to save:', variantsToSave.length);

    if (false) {
      // Dead branch kept for structure — variants are now always required
      const { data: defVar, error: defErr } = await supabase
        .from('product_variants')
        .insert({ product_id: productId, variant_name: 'Default', image_url: null })
        .select('id').single();

      if (defErr || !defVar) {
        console.error('[CREATE] Default variant insert failed:', defErr?.message);
        Alert.alert('Warning', `Product saved but default variant failed:\n${defErr?.message}`);
      } else {
        console.log('[CREATE] Default variant created:', (defVar as any).id);
        const qty = parseInt(stock) || 0;
        const { error: invErrRaw } = await supabase.from('inventory').insert({
          variant_id: (defVar as any).id,
          quantity: qty,
          low_stock_threshold: 5,
          status: qty > 0 ? 'in_stock' : 'out_of_stock',
        });
        if (invErrRaw) {
          console.error('[CREATE] Inventory insert failed:', invErrRaw?.message);
          Alert.alert('Warning', `Stock not saved:\n${invErrRaw?.message}`);
        } else {
          console.log('[CREATE] Inventory saved — qty:', qty);
        }
      }
    } else {
      let variantsSaved = 0;
      for (const v of variantsToSave) {
        console.log('[CREATE] Saving variant:', v.name.trim());
        const { data: varData, error: varErr } = await supabase
          .from('product_variants')
          .insert({
            product_id: productId,
            variant_name: v.name.trim(),
            price_override: v.priceOverride ? parseFloat(v.priceOverride) : null,
            discount_percent: parseFloat(v.discount) || 0,
            image_url: v.photo ?? null,
          })
          .select('id').single();

        if (varErr || !varData) {
          console.error('[CREATE] Variant insert failed:', varErr?.message);
          Alert.alert('Warning', `Variant "${v.name}" failed to save:\n${varErr?.message}`);
          continue;
        }

        console.log('[CREATE] Variant saved:', (varData as any).id);
        const qty = parseInt(v.stock) || 0;
        const { error: invErr } = await supabase.from('inventory').insert({
          variant_id: (varData as any).id,
          quantity: qty,
          low_stock_threshold: 5,
          status: qty > 0 ? 'in_stock' : 'out_of_stock',
        });

        if (invErr) {
          console.error('[CREATE] Inventory insert failed for variant', v.name, ':', invErr.message);
          Alert.alert('Warning', `Stock for "${v.name}" not saved:\n${invErr.message}`);
        } else {
          console.log('[CREATE] Inventory saved for', v.name, '— qty:', qty);
          variantsSaved++;
        }
      }
      console.log(`[CREATE] Done — ${variantsSaved}/${variantsToSave.length} variants fully saved.`);
    }

    setSaving(false);
    setShowModal(false);
    resetForm();
    fetchProducts();
    Alert.alert('Created!', `"${name}" has been added.\nCheck the console/logs if something looks off.`);
  };



  // ── toggle / delete ────────────────────────────────────────────────────────
  const deleteProduct = async (id: string) => {
    await supabase.from('products').delete().eq('id', id);
    setDeleteConfirmId(null);
    fetchProducts();
  };

  // ── open update modal ──────────────────────────────────────────────────────
  const openUpdate = async (p: Product) => {
    setUpdateModal(p);
    setUName(p.name);
    setUCat(p.category);
    setUPrice(String(p.base_price));
    setUDiscount(String(p.discount_percent ?? 0));
    setUDesc(p.description ?? '');
    // load full variant data including stock
    const { data: vars } = await supabase
      .from('product_variants')
      .select('id, variant_name, price_override, discount_percent, image_url, inventory(quantity)')
      .eq('product_id', p.id);
    if (vars) {
      setUVariants((vars as any[]).map(v => {
        const inv = Array.isArray(v.inventory) ? v.inventory[0] : v.inventory;
        return {
          key: v.id,
          name: v.variant_name,
          color: '',
          size: '',
          priceOverride: String(v.price_override ?? ''),
          discount: String(v.discount_percent ?? 0),
          stock: String(inv?.quantity ?? 0),
          photo: v.image_url ?? null,
        };
      }));
    }
  };

  const saveUpdate = async () => {
    if (!updateModal) return;
    if (!uName.trim()) {
      alert('Product name is required.'); return;
    }
    setUSaving(true);
    // 1. update product
    const { error } = await supabase.from('products').update({
      name: uName.trim(), category: uCat,
      description: uDesc.trim() || null,
    }).eq('id', updateModal.id);
    if (error) { setUSaving(false); alert('Save failed: ' + error.message); return; }
    // 2. update each variant
    for (const v of uVariants) {
      if (!v.key.match(/^\d{13}$/)) {
        // existing variant (key = uuid)
        await supabase.from('product_variants').update({
          variant_name: v.name.trim() || 'Default',
          price_override: v.priceOverride ? parseFloat(v.priceOverride) : null,
          discount_percent: parseFloat(v.discount) || 0,
          image_url: v.photo,
        }).eq('id', v.key);
        // update stock via RPC
        await supabase.rpc('fn_admin_set_stock', {
          p_variant_id: v.key,
          p_quantity: parseInt(v.stock) || 0,
        });
      } else {
        // new variant added during edit
        const { data: nv } = await supabase.from('product_variants').insert({
          product_id: updateModal.id,
          variant_name: v.name.trim() || 'Default',
          price_override: v.priceOverride ? parseFloat(v.priceOverride) : null,
          discount_percent: parseFloat(v.discount) || 0,
          image_url: v.photo,
        }).select('id').single();
        if (nv) {
          await supabase.rpc('fn_admin_set_stock', {
            p_variant_id: (nv as any).id,
            p_quantity: parseInt(v.stock) || 0,
          });
        }
      }
    }
    setUSaving(false);
    setUpdateModal(null);
    fetchProducts();
    alert('Product updated!');
  };

  const handlePickUVariantPhoto = async (key: string) => {
    setUPickingKey(key);
    const uri = await pickAndEncodeImage();
    setUPickingKey(null);
    if (!uri) return;
    setUVariants(vs => vs.map(v => v.key === key ? { ...v, photo: uri } : v));
  };
  const updateUVariant = (key: string, patch: Partial<DraftVariant>) =>
    setUVariants(vs => vs.map(v => v.key === key ? { ...v, ...patch } : v));




  // ─────────────────────────────────────────────────────────────────────────
  return (
    <View style={S.root}>
      {/* Toolbar */}
      <View style={S.toolbar}>
        <View style={S.searchBox}>
          <Text style={S.searchIco}>⌕</Text>
          <TextInput style={S.searchIn} value={search} onChangeText={setSearch}
            placeholder="Search products..." placeholderTextColor={C.muted} />
        </View>
        <Pressable style={S.addBtn} onPress={() => setShowModal(true)}>
          <Text style={S.addBtnTxt}>+ Add Product</Text>
        </Pressable>
      </View>

      {/* List */}
      {loading
        ? <View style={S.center}><ActivityIndicator color={C.amber} size="large" /></View>
        : (
          <FlatList
            data={filtered}
            keyExtractor={p => p.id}
            contentContainerStyle={S.list}
            refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); fetchProducts(); }} tintColor={C.amber} />}
            ListEmptyComponent={
              <View style={S.center}>
                <Text style={S.emptyTxt}>No products yet.{'\n'}Tap "+ Add Product" to create one.</Text>
              </View>
            }
            renderItem={({ item: p }) => {
              const imgUrl = p.image_url || p.product_variants?.[0]?.image_url;
              return (
              <View style={[S.row, !p.is_active && { opacity: 0.5 }]}>
                <View style={S.thumb}>
                  {imgUrl
                    ? <Image source={{ uri: imgUrl }} style={StyleSheet.absoluteFillObject} resizeMode="cover" />
                    : null}
                </View>
                <View style={S.rowInfo}>
                  <Text style={S.rowName} numberOfLines={1}>{p.name}</Text>
                  <Text style={S.rowMeta}>
                    {p.category} · ₱{p.base_price.toLocaleString()}
                    {(p.discount_percent ?? 0) > 0 ? `  ${p.discount_percent}% OFF` : ''}
                  </Text>
                  <View style={{ flexDirection: 'row', gap: 6, alignItems: 'center' }}>
                    <StockBadge status={getStatus(p) as any} size="sm" />
                    <Text style={S.rowUnits}>{getTotalUnits(p)} units</Text>
                  </View>
                </View>
                <View style={S.rowActions}>
                  <Pressable onPress={() => openUpdate(p)} style={[S.actBtn, { backgroundColor: '#dbeafe' }]}>
                    <Text style={[S.actTxt, { color: '#1d4ed8' }]}>Edit</Text>
                  </Pressable>
                  {deleteConfirmId === p.id ? (
                    <View style={{ gap: 3 }}>
                      <Pressable onPress={() => deleteProduct(p.id)} style={[S.actBtn, { backgroundColor: C.danger }]}>
                        <Text style={[S.actTxt, { color: C.white }]}>Confirm</Text>
                      </Pressable>
                      <Pressable onPress={() => setDeleteConfirmId(null)} style={[S.actBtn, { backgroundColor: '#f5f5e0' }]}>
                        <Text style={S.actTxt}>Cancel</Text>
                      </Pressable>
                    </View>
                  ) : (
                    <Pressable onPress={() => setDeleteConfirmId(p.id)} style={[S.actBtn, { backgroundColor: C.dangerBg }]}>
                      <Text style={[S.actTxt, { color: C.danger }]}>Delete</Text>
                    </Pressable>
                  )}
                </View>
              </View>
            );}}
          />
        )}

      {/* ── Add Product Modal ─────────────────────────────────── */}
      <Modal visible={showModal} onClose={() => { setShowModal(false); resetForm(); }} title="Add New Product">
        <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>

          {/* COVER PHOTO */}

          {/* NAME */}
          <View>
            <Text style={S.label}>Product Name *</Text>
            <TextInput style={S.input} value={name} onChangeText={setName}
              placeholder="e.g. Nordic 3-Seater Sofa" placeholderTextColor={C.muted} />
          </View>

          {/* CATEGORY */}
          <View>
            <Text style={S.label}>Category</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              <View style={{ flexDirection: 'row', gap: 8 }}>
                {CATEGORIES.map(c => (
                  <Pressable key={c} onPress={() => setCat(c)} style={[S.chip, cat === c && S.chipOn]}>
                    <Text style={[S.chipTxt, cat === c && S.chipTxtOn]}>{c}</Text>
                  </Pressable>
                ))}
              </View>
            </ScrollView>
          </View>




          {/* DESCRIPTION */}
          <View>
            <Text style={S.label}>Description</Text>
            <TextInput style={[S.input, { height: 80, textAlignVertical: 'top' }]}
              value={desc} onChangeText={setDesc}
              placeholder="Describe the product..." placeholderTextColor={C.muted} multiline />
          </View>

          {/* ── VARIANTS ─────────────────────────────────────── */}
          <View>
            <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
              <Text style={S.label}>Variants ({variants.length})</Text>
              <Pressable style={S.addVarBtn} onPress={() => setVariants(vs => [...vs, mkVariant()])}>
                <Text style={S.addVarBtnTxt}>+ Add Variant</Text>
              </Pressable>
            </View>

            {variants.length === 0 && (
              <Text style={S.varEmpty}>No variants yet. Tap "+ Add Variant" to add one (e.g. colors or sizes).</Text>
            )}

            {variants.map((v, idx) => (
              <View key={v.key} style={S.varCard}>
                {/* Header */}
                <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                  <Text style={S.varNum}>Variant {idx + 1}</Text>
                  <Pressable onPress={() => setVariants(vs => vs.filter(x => x.key !== v.key))}>
                    <Text style={{ color: C.danger, fontWeight: '700', fontSize: 13 }}>Remove</Text>
                  </Pressable>
                </View>

                {/* Photo row */}
                <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                  <View style={S.varThumb}>
                    {v.photo
                      ? <Image source={{ uri: v.photo }} style={S.varThumbImg} resizeMode="cover" />
                      : <Text style={S.varThumbPlaceholder}>No photo</Text>}
                  </View>
                  <Pressable style={S.varPhotoBtn}
                    onPress={() => handlePickVariantPhoto(v.key)}
                    disabled={pickingVarKey === v.key}>
                    {pickingVarKey === v.key
                      ? <ActivityIndicator color={C.white} size="small" />
                      : <Text style={S.varPhotoBtnTxt}>{v.photo ? 'Change Photo' : 'Upload Photo'}</Text>}
                  </Pressable>
                </View>

                {/* Name */}
                <Text style={S.varLabel}>Variant Name *</Text>
                <TextInput style={[S.input, { marginBottom: 10 }]}
                  value={v.name} onChangeText={t => updateVariant(v.key, { name: t })}
                  placeholder="e.g. Walnut Brown" placeholderTextColor={C.muted} />


                {/* Price + Discount + Stock per variant — 3 columns */}
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  <View style={{ flex: 1 }}>
                    <Text style={S.varLabel}>Price (₱) *</Text>
                    <TextInput style={S.input} value={v.priceOverride}
                      onChangeText={t => updateVariant(v.key, { priceOverride: t })}
                      placeholder="0.00"
                      placeholderTextColor={C.muted} keyboardType="decimal-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={S.varLabel}>Discount %</Text>
                    <TextInput style={S.input} value={v.discount}
                      onChangeText={t => updateVariant(v.key, { discount: t })}
                      placeholder="0" placeholderTextColor={C.muted} keyboardType="decimal-pad" />
                  </View>
                  <View style={{ flex: 1 }}>
                    <Text style={S.varLabel}>Stock (units)</Text>
                    <TextInput style={S.input} value={v.stock}
                      onChangeText={t => updateVariant(v.key, { stock: t })}
                      placeholder="0" placeholderTextColor={C.muted} keyboardType="number-pad" />
                  </View>
                </View>
              </View>
            ))}
          </View>

          {/* CREATE */}
          <Pressable style={[S.createBtn, saving && { opacity: 0.7 }]}
            onPress={handleCreate} disabled={saving}>
            {saving
              ? <ActivityIndicator color={C.white} />
              : <Text style={S.createBtnTxt}>Create Product</Text>}
          </Pressable>

        </ScrollView>
      </Modal>

      {/* ── Update Product Modal ───────────────────────────── */}
      {updateModal && (
        <Modal visible onClose={() => setUpdateModal(null)} title={`Edit: ${updateModal.name}`}>
          <ScrollView showsVerticalScrollIndicator={false} contentContainerStyle={{ gap: 18 }}>
            <View>
              <Text style={S.label}>Product Name *</Text>
              <TextInput style={S.input} value={uName} onChangeText={setUName}
                placeholder="Product name" placeholderTextColor={C.muted} />
            </View>
            <View>
              <Text style={S.label}>Category</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                <View style={{ flexDirection: 'row', gap: 8 }}>
                  {CATEGORIES.map(c => (
                    <Pressable key={c} onPress={() => setUCat(c)} style={[S.chip, uCat === c && S.chipOn]}>
                      <Text style={[S.chipTxt, uCat === c && S.chipTxtOn]}>{c}</Text>
                    </Pressable>
                  ))}
                </View>
              </ScrollView>
            </View>
            <View>
              <Text style={S.label}>Description</Text>
              <TextInput style={[S.input, { height: 80, textAlignVertical: 'top' }]}
                value={uDesc} onChangeText={setUDesc}
                placeholder="Describe the product..." placeholderTextColor={C.muted} multiline />
            </View>

            {/* Variants */}
            <View>
              <View style={{ flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 }}>
                <Text style={S.label}>Variants ({uVariants.length})</Text>
                <Pressable style={S.addVarBtn} onPress={() => setUVariants(vs => [...vs, mkVariant()])}>
                  <Text style={S.addVarBtnTxt}>+ Add Variant</Text>
                </Pressable>
              </View>
              {uVariants.map((v, idx) => (
                <View key={v.key} style={S.varCard}>
                  <View style={{ flexDirection: 'row', justifyContent: 'space-between', marginBottom: 10 }}>
                    <Text style={S.varNum}>Variant {idx + 1}</Text>
                    <Pressable onPress={() => setUVariants(vs => vs.filter(x => x.key !== v.key))}>
                      <Text style={{ color: C.danger, fontWeight: '700', fontSize: 13 }}>Remove</Text>
                    </Pressable>
                  </View>
                  <View style={{ flexDirection: 'row', gap: 12, alignItems: 'center', marginBottom: 12 }}>
                    <View style={S.varThumb}>
                      {v.photo
                        ? <Image source={{ uri: v.photo }} style={S.varThumbImg} resizeMode="cover" />
                        : <Text style={S.varThumbPlaceholder}>No photo</Text>}
                    </View>
                    <Pressable style={S.varPhotoBtn} onPress={() => handlePickUVariantPhoto(v.key)} disabled={uPickingKey === v.key}>
                      {uPickingKey === v.key
                        ? <ActivityIndicator color={C.white} size="small" />
                        : <Text style={S.varPhotoBtnTxt}>{v.photo ? 'Change Photo' : 'Upload Photo'}</Text>}
                    </Pressable>
                  </View>
                  <Text style={S.varLabel}>Variant Name *</Text>
                  <TextInput style={[S.input, { marginBottom: 10 }]}
                    value={v.name} onChangeText={t => updateUVariant(v.key, { name: t })}
                    placeholder="e.g. Walnut Brown" placeholderTextColor={C.muted} />
                  <View style={{ flexDirection: 'row', gap: 8 }}>
                    <View style={{ flex: 1 }}>
                      <Text style={S.varLabel}>Price (₱)</Text>
                      <TextInput style={S.input} value={v.priceOverride}
                        onChangeText={t => updateUVariant(v.key, { priceOverride: t })}
                        placeholder="0.00" placeholderTextColor={C.muted} keyboardType="decimal-pad" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.varLabel}>Discount %</Text>
                      <TextInput style={S.input} value={v.discount}
                        onChangeText={t => updateUVariant(v.key, { discount: t })}
                        placeholder="0" placeholderTextColor={C.muted} keyboardType="decimal-pad" />
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={S.varLabel}>Stock (units)</Text>
                      <TextInput style={S.input} value={v.stock}
                        onChangeText={t => updateUVariant(v.key, { stock: t })}
                        placeholder="0" placeholderTextColor={C.muted} keyboardType="number-pad" />
                    </View>
                  </View>
                </View>
              ))}
            </View>

            <Pressable style={[S.createBtn, uSaving && { opacity: 0.7 }]} onPress={saveUpdate} disabled={uSaving}>
              {uSaving ? <ActivityIndicator color={C.white} /> : <Text style={S.createBtnTxt}>Save Changes</Text>}
            </Pressable>
          </ScrollView>
        </Modal>
      )}

    </View>
  );
}

// ── Styles ────────────────────────────────────────────────────────────────────
const S = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.bg },

  toolbar: {
    flexDirection: 'row', gap: 10, padding: 12,
    backgroundColor: C.card, borderBottomWidth: 1, borderBottomColor: C.border, alignItems: 'center',
  },
  searchBox: {
    flex: 1, flexDirection: 'row', alignItems: 'center',
    backgroundColor: C.input, borderRadius: BorderRadius.full,
    borderWidth: 1.5, borderColor: C.border, height: 40, paddingHorizontal: 14,
  },
  searchIco: { fontSize: 16, color: C.muted, marginRight: 6 },
  searchIn: { flex: 1, fontSize: 13, color: C.text },
  addBtn: { backgroundColor: C.amber, borderRadius: BorderRadius.full, paddingHorizontal: 18, paddingVertical: 10 },
  addBtnTxt: { color: C.white, fontWeight: '800', fontSize: 13 },

  center: { flex: 1, alignItems: 'center', justifyContent: 'center', padding: 40 },
  emptyTxt: { color: C.muted, fontSize: 14, textAlign: 'center', lineHeight: 22 },

  list: { padding: 12, gap: 10 },
  row: {
    flexDirection: 'row', backgroundColor: C.card,
    borderRadius: BorderRadius.lg,
    borderWidth: 1, borderColor: C.border,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.06, shadowRadius: 6, elevation: 2,
    overflow: 'hidden',
    alignItems: 'stretch',
  },
  thumb: { width: 88, backgroundColor: '#ecdfa0', overflow: 'hidden', flexShrink: 0, alignSelf: 'stretch' },
  thumbImg: { width: 88, height: 88 },
  thumbEmpty: { flex: 1, backgroundColor: '#ecdfa0' },
  rowInfo: { flex: 1, padding: 10, justifyContent: 'space-between' },
  rowName: { fontSize: 14, fontWeight: '700', color: C.text },
  rowMeta: { fontSize: 12, color: C.muted },
  rowUnits: { fontSize: 11, color: C.muted },
  rowActions: { padding: 8, gap: 4, justifyContent: 'center' },
  actBtn: { borderRadius: BorderRadius.sm, paddingHorizontal: 10, paddingVertical: 5 },
  actTxt: { fontSize: 12, fontWeight: '600', color: C.muted },

  // Form
  label: { fontSize: 13, fontWeight: '700', color: C.muted, marginBottom: 6 },
  input: {
    borderWidth: 1.5, borderColor: C.border, borderRadius: BorderRadius.md,
    backgroundColor: C.input, paddingHorizontal: 14, paddingVertical: 11,
    fontSize: 14, color: C.text,
  },
  chip: { paddingHorizontal: 14, paddingVertical: 7, borderRadius: BorderRadius.full, borderWidth: 1.5, borderColor: C.border, backgroundColor: C.bg },
  chipOn: { backgroundColor: C.amber, borderColor: C.deep },
  chipTxt: { fontSize: 12, fontWeight: '600', color: C.muted },
  chipTxtOn: { color: C.white },

  photoBox: {
    height: 160, backgroundColor: '#ecdfa0', borderRadius: BorderRadius.md,
    borderWidth: 1.5, borderColor: C.border, alignItems: 'center', justifyContent: 'center',
    overflow: 'hidden', marginBottom: 10,
  },
  photoFull: { width: '100%', height: '100%' },
  photoPlaceholder: { color: C.muted, fontSize: 13, fontWeight: '500' },
  uploadBtn: { backgroundColor: C.amber, borderRadius: BorderRadius.full, paddingVertical: 12, alignItems: 'center' },
  uploadBtnTxt: { color: C.white, fontWeight: '800', fontSize: 14 },

  // Variant section
  addVarBtn: { backgroundColor: C.deep, borderRadius: BorderRadius.full, paddingHorizontal: 14, paddingVertical: 7 },
  addVarBtnTxt: { color: C.white, fontWeight: '700', fontSize: 12 },
  varEmpty: { fontSize: 13, color: C.muted, fontStyle: 'italic', textAlign: 'center', paddingVertical: 8 },
  varCard: {
    backgroundColor: C.varBg, borderRadius: BorderRadius.lg,
    borderWidth: 1.5, borderColor: C.border, padding: 14, marginBottom: 12,
  },
  varNum: { fontSize: 13, fontWeight: '800', color: C.deep },
  varThumb: {
    width: 72, height: 72, backgroundColor: '#ecdfa0',
    borderRadius: BorderRadius.md, overflow: 'hidden',
    alignItems: 'center', justifyContent: 'center',
    borderWidth: 1.5, borderColor: C.border,
  },
  varThumbImg: { width: 72, height: 72 },
  varThumbPlaceholder: { fontSize: 10, color: C.muted, textAlign: 'center' },
  varPhotoBtn: {
    flex: 1, backgroundColor: C.amber, borderRadius: BorderRadius.full,
    paddingVertical: 10, alignItems: 'center',
  },
  varPhotoBtnTxt: { color: C.white, fontWeight: '700', fontSize: 13 },
  varLabel: { fontSize: 12, fontWeight: '600', color: C.muted, marginBottom: 5 },

  createBtn: { backgroundColor: C.deep, borderRadius: BorderRadius.full, paddingVertical: 14, alignItems: 'center' },
  createBtnTxt: { color: C.white, fontWeight: '800', fontSize: 15 },
});
