import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ScrollView,
  Alert, ActivityIndicator, KeyboardAvoidingView, Platform,
} from 'react-native';
import { SafeAreaView, useSafeAreaInsets } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import CustomDropdown from '../components/CustomDropdown';
import MultiSelectDropdown from '../components/MultiSelectDropdown';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { packingChallanService } from '../services/packingChallanService';
import { useLazyList } from '../hooks/useLazyList';

// Format a numeric value for display — rounds to ≤2 decimals and strips float
// noise (e.g. -2.13e-14 → 0, -37.200000000000045 → -37.2).
const n = v => {
  const x = Number(v);
  if (!isFinite(x)) return '0';
  return String(Number(x.toFixed(2)));
};

export default function PackingChallanScreen({ navigation }) {
  const { bottom: bottomInset } = useSafeAreaInsets();

  // Selection (mirrors Sales Challan; Hastey gates Party)
  const [hasteyId, setHasteyId] = useState('');
  const [partyId, setPartyId] = useState('');
  const [orderno, setOrderno] = useState([]);            // selected order values

  const hasteySrc = useLazyList(packingChallanService.getHastey, 'pc/hastey');
  const [partyData, setPartyData] = useState([]);        // [{ label, value }]
  const [orderNoData, setOrderNoData] = useState([]);    // [{ label, value, entryno, ... }]

  const [items, setItems] = useState([]);                // fetched line items (tagged w/ orderno)
  const [selected, setSelected] = useState([]);          // selected items (by orderRefId)

  const [loading, setLoading] = useState({ party: false, orderno: false, fetch: false });
  const set = (k, v) => setLoading(prev => ({ ...prev, [k]: v }));

  // Hastey list loads on first tap of the dropdown. Party is optional: it loads
  // on its own (all parties) when tapped, and re-filters if a hastey is picked.
  // Orders load only after a party.

  // Load the party list, optionally filtered by the given hastey ('' = all).
  const loadParties = async (hastey = '') => {
    set('party', true);
    setPartyData(await packingChallanService.lookup('party', hastey));
    set('party', false);
  };

  // First tap of the Party dropdown → load all parties (only if not loaded yet)
  const onPartyOpen = () => {
    if (partyData.length === 0 && !loading.party) loadParties(hasteyId);
  };

  // Hastey → re-filter the parties to that hastey; clear everything downstream
  const onHastey = async value => {
    setHasteyId(value);
    setPartyId(''); setPartyData([]);
    setOrderno([]); setOrderNoData([]); setItems([]); setSelected([]);
    await loadParties(value);
  };

  const onParty = async value => {
    setPartyId(value);
    setOrderno([]); setOrderNoData([]); setItems([]); setSelected([]);
    set('orderno', true);
    setOrderNoData(await packingChallanService.getOrders(value, JSON.stringify({ Hastey: hasteyId || '', Partyid: value })));
    set('orderno', false);
  };

  const onOrders = values => { setOrderno(values); setItems([]); setSelected([]); };

  // Fetch Orders → load line items for every selected order, tagged with its order no
  const fetchOrders = async () => {
    if (!partyId) return Alert.alert('Validation Error', 'Please select a party.');
    if (orderno.length === 0) return Alert.alert('Validation Error', 'Please select at least one order number.');
    set('fetch', true);
    try {
      const lists = await Promise.all(orderno.map(async v => {
        const meta = orderNoData.find(o => o.value === v);
        const rows = await packingChallanService.getOrderItems(v, partyId);
        return rows.map(r => ({ ...r, orderno: meta?.entryno || '', orderId: v }));
      }));
      setItems(lists.flat());
      setSelected([]);
      if (lists.flat().length === 0) Alert.alert('Info', 'No items found in the selected order(s).');
    } catch (e) {
      Alert.alert('Error', 'Failed to fetch orders.');
    } finally {
      set('fetch', false);
    }
  };

  const isSelected = it => selected.some(s => s.orderRefId === it.orderRefId);
  const toggleItem = it =>
    setSelected(prev => isSelected(it) ? prev.filter(s => s.orderRefId !== it.orderRefId) : [...prev, it]);
  const toggleAll = () => setSelected(selected.length === items.length ? [] : [...items]);

  // Confirm → go to the detail page (image 1) where header fields are filled + saved
  const onConfirm = () => {
    if (selected.length === 0) return Alert.alert('Info', 'Please select at least one order item.');
    const partyName = partyData.find(p => p.value === partyId)?.label || '';
    const orderNos = [...new Set(selected.map(s => s.orderno).filter(Boolean))].join(', ');
    navigation.navigate('PackingChallanDetailScreen', {
      partyId, partyName, orderNos, selectedItems: selected,
    });
  };

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
            <Icon name="arrow-left" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>Packing Challan</Text>
          <View style={styles.headerRight} />
        </View>

        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
          <ScrollView style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
            {/* Hastey */}
            <CustomDropdown
              label="Hastey"
              data={hasteySrc.data}
              value={hasteyId}
              onChange={item => onHastey(item.value)}
              placeholder="Select Hastey"
              loading={hasteySrc.loading}
              onOpen={hasteySrc.load}
            />

            {/* Party — optional; no longer gated by Hastey */}
            <CustomDropdown
              label="Party *"
              data={partyData}
              value={partyId}
              onChange={item => onParty(item.value)}
              placeholder="Select Party"
              loading={loading.party}
              onOpen={onPartyOpen}
            />

            {/* Order No */}
            <MultiSelectDropdown
              label="Order No *"
              data={orderNoData}
              value={orderno}
              onChange={onOrders}
              placeholder="Select Order Numbers"
              loading={loading.orderno}
              disabled={!partyId}
              searchable={true}
              maxHeight={400}
            />

            {/* Fetch Orders */}
            <TouchableOpacity
              style={[styles.fetchButton, loading.fetch && styles.buttonDisabled]}
              onPress={fetchOrders}
              disabled={loading.fetch}
            >
              {loading.fetch ? (
                <ActivityIndicator size="small" color={COLORS.white} />
              ) : (
                <Text style={styles.fetchButtonText}>Fetch Orders</Text>
              )}
            </TouchableOpacity>

            {/* Order Items */}
            {items.length > 0 && (
              <>
                <View style={styles.gridHeader}>
                  <Text style={styles.gridTitle}>Order Items</Text>
                  <Text style={styles.gridSubtitle}>{selected.length} of {items.length} selected</Text>
                </View>

                {items.map((it, i) => {
                  const on = isSelected(it);
                  return (
                    <TouchableOpacity key={i} style={[styles.row, on && styles.selectedRow]} onPress={() => toggleItem(it)} activeOpacity={0.7}>
                      <View style={styles.infoContainer}>
                        <View style={styles.topRow}>
                          <Text style={styles.orderText}>Order: {it.orderno || 'N/A'}</Text>
                          <Text style={styles.qtyText}>Qty: {n(it.qty)}</Text>
                        </View>
                        <View style={styles.middleRow}>
                          <Text style={styles.detailText}><Text style={styles.lbl}>Quality: </Text>{it.quality || '-'}</Text>
                          <Text style={styles.detailText}><Text style={styles.lbl}>Design: </Text>{it.design || '-'}</Text>
                        </View>
                        <View style={styles.bottomRow}>
                          <Text style={styles.smallDetail}><Text style={styles.lbl}>Shade: </Text>{it.shade || '-'}</Text>
                          <Text style={styles.smallDetail}><Text style={styles.lbl}>Grade: </Text>{it.grade || '-'}</Text>
                          <Text style={styles.smallDetail}><Text style={styles.lbl}>Pcs: </Text>{n(it.pcs)}</Text>
                          <Text style={styles.smallDetail}><Text style={styles.lbl}>Bal: </Text>{n(it.balanceQty)}</Text>
                        </View>
                      </View>
                      <View style={styles.selectionIndicator}>
                        <Icon name={on ? 'check-circle' : 'circle-outline'} size={24} color={on ? COLORS.primary : COLORS.gray} />
                      </View>
                    </TouchableOpacity>
                  );
                })}
              </>
            )}
          </ScrollView>

          {/* Fixed Select All + Confirm (only when items loaded) */}
          {items.length > 0 && (
            <View style={[styles.fixedActionContainer, { paddingBottom: bottomInset + SIZES.medium }]}>
              <View style={[styles.floatingBackground, { height: 80 + bottomInset }]} />
              <View style={styles.actionButtonsContainer}>
                <TouchableOpacity style={styles.selectAllButton} onPress={toggleAll}>
                  <Icon name={selected.length === items.length ? 'checkbox-marked' : 'checkbox-blank-outline'} size={20} color={COLORS.primary} />
                  <Text style={styles.selectAllText}>{selected.length === items.length ? 'Deselect All' : 'Select All'}</Text>
                </TouchableOpacity>
                <TouchableOpacity
                  style={[styles.confirmButton, selected.length === 0 && styles.buttonDisabled]}
                  onPress={onConfirm}
                  disabled={selected.length === 0}
                >
                  <Icon name="check-circle" size={20} color={COLORS.white} />
                  <Text style={styles.confirmButtonText}>Confirm ({selected.length})</Text>
                </TouchableOpacity>
              </View>
            </View>
          )}
        </KeyboardAvoidingView>
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  topSafeArea: { flex: 1, backgroundColor: COLORS.primary },
  container: { flex: 1, backgroundColor: COLORS.white },
  header: {
    flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between',
    paddingHorizontal: SIZES.medium, paddingVertical: SIZES.medium, backgroundColor: COLORS.primary,
  },
  backButton: { padding: SIZES.small },
  headerTitle: { fontSize: SIZES.large, fontFamily: FONTS.bold, color: COLORS.white },
  headerRight: { width: 40 },
  scrollView: { flex: 1 },
  scrollContent: { padding: SIZES.medium, paddingBottom: 100 },
  fetchButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.base, height: 50,
    justifyContent: 'center', alignItems: 'center', marginTop: SIZES.medium, marginBottom: SIZES.large,
    flexDirection: 'row', gap: SIZES.small,
  },
  fetchButtonText: { fontSize: SIZES.large, fontFamily: FONTS.bold, color: COLORS.white },
  buttonDisabled: { opacity: 0.6 },
  gridHeader: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SIZES.medium },
  gridTitle: { fontSize: SIZES.large, fontFamily: FONTS.bold, color: COLORS.darkGray },
  gridSubtitle: { fontSize: SIZES.small, fontFamily: FONTS.medium, color: COLORS.primary },
  // item card (SimpleGrid style)
  row: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white,
    borderRadius: SIZES.base, padding: SIZES.base, marginBottom: SIZES.base,
    borderWidth: 1, borderColor: COLORS.lightGray,
  },
  selectedRow: { backgroundColor: '#EEF2FF', borderColor: COLORS.primary, borderWidth: 2 },
  infoContainer: { flex: 1 },
  topRow: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: SIZES.base },
  orderText: { fontSize: SIZES.medium, fontFamily: FONTS.bold, color: COLORS.darkGray },
  qtyText: { fontSize: SIZES.medium, fontFamily: FONTS.bold, color: COLORS.primary },
  middleRow: { flexDirection: 'row', justifyContent: 'space-between', marginBottom: SIZES.base },
  detailText: { fontSize: SIZES.small, fontFamily: FONTS.regular, color: COLORS.darkGray, flex: 1 },
  lbl: { fontFamily: FONTS.medium, color: COLORS.gray },
  bottomRow: { flexDirection: 'row', justifyContent: 'space-between', flexWrap: 'wrap' },
  smallDetail: { fontSize: SIZES.small, fontFamily: FONTS.regular, color: COLORS.darkGray, marginRight: SIZES.small },
  selectionIndicator: { marginLeft: SIZES.small },
  // fixed action bar
  fixedActionContainer: { position: 'absolute', bottom: 0, left: 0, right: 0, paddingHorizontal: SIZES.medium, paddingTop: SIZES.medium, backgroundColor: 'transparent' },
  floatingBackground: {
    position: 'absolute', bottom: 0, left: 0, right: 0, height: 80, backgroundColor: COLORS.white,
    borderTopLeftRadius: SIZES.large, borderTopRightRadius: SIZES.large,
    shadowColor: '#000', shadowOffset: { width: 0, height: -3 }, shadowOpacity: 0.1, shadowRadius: 6, elevation: 10,
  },
  actionButtonsContainer: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', gap: SIZES.medium, zIndex: 1 },
  selectAllButton: {
    flex: 1, backgroundColor: COLORS.white, borderRadius: SIZES.base, height: 50,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center',
    borderWidth: 1, borderColor: COLORS.lightGray, gap: SIZES.small,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.05, shadowRadius: 4, elevation: 3,
  },
  selectAllText: { fontSize: SIZES.small, fontFamily: FONTS.medium, color: COLORS.darkGray },
  confirmButton: {
    flex: 2, backgroundColor: COLORS.secondary, borderRadius: SIZES.base, height: 50,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SIZES.small,
    shadowColor: '#000', shadowOffset: { width: 0, height: 3 }, shadowOpacity: 0.15, shadowRadius: 6, elevation: 5,
  },
  confirmButtonText: { fontSize: SIZES.medium, fontFamily: FONTS.bold, color: COLORS.white },
});
