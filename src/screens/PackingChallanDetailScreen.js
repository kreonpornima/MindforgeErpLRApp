import React, { useEffect, useRef, useState } from 'react';
import {
  View, Text, ScrollView, TouchableOpacity, StyleSheet,
  ActivityIndicator, KeyboardAvoidingView, Platform, Alert, Vibration,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import CustomTextInput from '../components/CustomTextInput';
import CustomDropdown from '../components/CustomDropdown';
import BarcodeScannerNew from '../components/BarcodeScannerNew';
import { packingChallanService } from '../services/packingChallanService';

export default function PackingChallanDetailScreen({ navigation, route }) {
  const { partyId, partyName, orderNos, selectedItems = [] } = route.params || {};
  const orderUniqueIds = selectedItems.map(s => s.orderRefId).filter(Boolean);

  const [consigneeList, setConsigneeList] = useState([]);
  const [transportList, setTransportList] = useState([]);
  const [dropdownLoading, setDropdownLoading] = useState(false);

  const [form, setForm] = useState({
    consigneeId: '', deliveryAtId: '', transportId: '',
    noOfBales: '', baleNo: '', remark: '',
  });
  const setField = (k, v) => setForm(prev => ({ ...prev, [k]: v }));

  // Barcode scanning
  const [scanned, setScanned] = useState([]);     // resolved fab items
  const [showScanner, setShowScanner] = useState(false);
  const [scanning, setScanning] = useState(false);
  const processing = useRef([]);

  const [saving, setSaving] = useState(false);

  const scrollRef = useRef(null);
  const scanSectionY = useRef(0);

  useEffect(() => {
    (async () => {
      setDropdownLoading(true);
      const [parties, transports] = await Promise.all([
        packingChallanService.lookup('party'),
        packingChallanService.lookup('transport'),
      ]);
      setConsigneeList(parties);
      setTransportList(transports);
      setDropdownLoading(false);
    })();
  }, []);

  const cleanBarcode = b => String(b || '').replace(/-?\s*Not\s*Found/gi, '').trim();

  const handleScan = async raw => {
    const bc = cleanBarcode(raw);
    if (!bc) return;
    if (processing.current.includes(bc)) return;
    if (scanned.some(it => it.barcode === bc)) { Vibration.vibrate(60); return; }

    processing.current.push(bc);
    setScanning(true);
    try {
      const res = await packingChallanService.scan(bc, orderUniqueIds);
      if (res.found && res.item) {
        setScanned(prev => [{ ...res.item, _id: `${bc}` }, ...prev]);
      } else if (res.status === 'taken') {
        Alert.alert('Already taken', `Barcode ${bc} is already used/dispatched.`);
      } else {
        Alert.alert('Not found', `Barcode ${bc} not found in stock.`);
      }
    } finally {
      processing.current = processing.current.filter(x => x !== bc);
      setScanning(false);
    }
  };

  const removeScanned = id => setScanned(prev => prev.filter(x => x._id !== id));
  const clearAll = () => {
    if (!scanned.length) return;
    Alert.alert('Clear all', 'Remove all scanned items?', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Clear', style: 'destructive', onPress: () => setScanned([]) },
    ]);
  };

  const fmtNum = v => { const x = Number(v); return isFinite(x) ? String(Number(x.toFixed(2))) : '0'; };
  const totalPcs = fmtNum(scanned.reduce((s, it) => s + (Number(it.pcs) || 0), 0));
  const totalQty = fmtNum(scanned.reduce((s, it) => s + (Number(it.qty) || 0), 0));

  const handleSave = async () => {
    // Detail lines = scanned barcodes if any, else the order-selected items.
    const lines = scanned.length
      ? scanned.map(it => ({
          barcode: it.barcode,
          qualityId: it.qualityId || undefined, designId: it.designId || undefined,
          shadeId: it.shadeId || undefined, gradeId: it.gradeId || undefined,
          pcs: it.pcs ?? undefined, mtrs: it.qty ?? undefined,
          orderno: it.orderno || undefined, lotno: it.lotno || undefined,
          orderRefId: it.orderRefId || undefined,
        }))
      : selectedItems.map(it => ({
          orderRefId: it.orderRefId,
          qualityId: it.qualityId || undefined, designId: it.designId || undefined,
          shadeId: it.shadeId || undefined, gradeId: it.gradeId || undefined,
          pcs: it.pcs ?? undefined, mtrs: it.qty ?? undefined, orderno: it.orderno || undefined,
        }));
    if (!lines.length) return Alert.alert('Required', 'Scan at least one barcode (or go back and select order items).');

    setSaving(true);
    const res = await packingChallanService.save({
      partyId,
      consigneeId: form.consigneeId || undefined,
      deliveryAtId: form.deliveryAtId || undefined,
      transportId: form.transportId || undefined,
      noOfBales: form.noOfBales || undefined,
      baleNo: form.baleNo || undefined,
      remark: form.remark || undefined,
      details: lines,
    });
    setSaving(false);
    if (res.success) {
      Alert.alert('Saved', `Packing Challan saved.\nChallan No: ${res.entryno}`, [
        { text: 'OK', onPress: () => navigation.navigate('Home') },
      ]);
    } else {
      Alert.alert('Save failed', res.error || 'Could not save packing challan.');
    }
  };

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        <KeyboardAvoidingView style={{ flex: 1 }} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
          {/* Header */}
          <View style={styles.header}>
            <TouchableOpacity style={styles.backButton} onPress={() => navigation.goBack()}>
              <Icon name="arrow-left" size={24} color={COLORS.white} />
            </TouchableOpacity>
            <Text style={styles.headerTitle}>Packing Details</Text>
            <View style={styles.headerRight} />
          </View>

          <ScrollView ref={scrollRef} style={styles.scrollView} contentContainerStyle={styles.scrollContent} showsVerticalScrollIndicator={false}>
            <CustomTextInput label="Party" value={partyName} editable={false} placeholder="Party" />
            <CustomTextInput label="Order Nos" value={orderNos} editable={false} placeholder="Order Numbers" multiline />

            <CustomDropdown label="Consignee" data={consigneeList} value={form.consigneeId}
              onChange={item => setField('consigneeId', item.value)} placeholder="Select Consignee" loading={dropdownLoading} />
            <CustomDropdown label="Delivery At" data={consigneeList} value={form.deliveryAtId}
              onChange={item => setField('deliveryAtId', item.value)} placeholder="Select Delivery At" loading={dropdownLoading} />
            <CustomDropdown label="Transport" data={transportList} value={form.transportId}
              onChange={item => setField('transportId', item.value)} placeholder="Select Transport" loading={dropdownLoading} />

            <CustomTextInput label="No of Bales" value={form.noOfBales} onChange={v => setField('noOfBales', v)} placeholder="Enter number of bales" keyboardType="numeric" />
            <CustomTextInput label="Bale No" value={form.baleNo} onChange={v => setField('baleNo', v)} placeholder="Enter Bale No" />
            <CustomTextInput label="Remark" value={form.remark} onChange={v => setField('remark', v)} placeholder="Enter remarks" multiline />

            {/* Barcode scanning */}
            <View style={styles.sectionContainer} onLayout={e => { scanSectionY.current = e.nativeEvent.layout.y; }}>
              <Text style={styles.sectionTitle}>Barcode Scanning</Text>

              <TouchableOpacity
                style={styles.scanButton}
                onPress={() => {
                  const next = !showScanner;
                  setShowScanner(next);
                  if (next) setTimeout(() => scrollRef.current?.scrollTo({ y: scanSectionY.current + 10, animated: true }), 300);
                }}
                disabled={scanning}
              >
                {scanning ? <ActivityIndicator size="small" color={COLORS.white} /> : (
                  <><Icon name={showScanner ? 'barcode-off' : 'barcode-scan'} size={22} color={COLORS.white} />
                    <Text style={styles.scanButtonText}>{showScanner ? 'Hide Scanner' : 'Scan Barcode'}</Text></>
                )}
              </TouchableOpacity>

              {showScanner && (
                <BarcodeScannerNew onBarcodeScanned={handleScan} onClose={() => setShowScanner(false)} isVisible={showScanner} />
              )}

              {/* Summary */}
              <View style={styles.summaryRow}>
                <Text style={styles.summaryText}>Scanned: {scanned.length}</Text>
                <Text style={styles.summaryText}>Pcs: {totalPcs}  •  Mtrs: {totalQty}</Text>
                {scanned.length > 0 && (
                  <TouchableOpacity onPress={clearAll}><Text style={styles.clearText}>Clear All</Text></TouchableOpacity>
                )}
              </View>

              {scanned.length === 0 ? (
                <View style={styles.empty}>
                  <Icon name="barcode-off" size={48} color={COLORS.gray} />
                  <Text style={styles.emptyText}>No barcodes scanned yet</Text>
                </View>
              ) : scanned.map(it => (
                <View key={it._id} style={styles.scanCard}>
                  <View style={{ flex: 1 }}>
                    <View style={styles.scanTop}>
                      <Text style={styles.scanBarcode}>{it.barcode}</Text>
                      <Text style={styles.scanQty}>Pcs {fmtNum(it.pcs)} • {fmtNum(it.qty)} mt</Text>
                    </View>
                    <Text style={styles.scanSub}>{it.quality || '-'}{it.design ? '  •  ' + it.design : ''}{it.shade ? '  •  ' + it.shade : ''}{it.orderno ? '   (Ord ' + it.orderno + ')' : ''}</Text>
                  </View>
                  <TouchableOpacity onPress={() => removeScanned(it._id)} style={styles.removeBtn}>
                    <Icon name="close-circle" size={22} color={COLORS.secondary} />
                  </TouchableOpacity>
                </View>
              ))}
            </View>

            {/* Save */}
            <TouchableOpacity style={[styles.saveButton, saving && styles.saveButtonDisabled]} onPress={handleSave} disabled={saving}>
              {saving ? <ActivityIndicator size="small" color={COLORS.white} /> : (
                <><Icon name="content-save" size={24} color={COLORS.white} /><Text style={styles.saveButtonText}>Save Packing Challan</Text></>
              )}
            </TouchableOpacity>
          </ScrollView>
        </KeyboardAvoidingView>
      </SafeAreaView>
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
  scrollContent: { padding: SIZES.medium, paddingBottom: 80 },
  sectionContainer: { marginTop: SIZES.small, marginBottom: SIZES.small },
  sectionTitle: { fontSize: SIZES.large, fontFamily: FONTS.bold, color: COLORS.darkGray, marginBottom: SIZES.small },
  scanButton: {
    backgroundColor: COLORS.secondary, borderRadius: SIZES.base, height: 44,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SIZES.small, marginBottom: SIZES.small,
  },
  scanButtonText: { fontSize: SIZES.medium, fontFamily: FONTS.bold, color: COLORS.white },
  summaryRow: {
    flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center',
    marginTop: SIZES.small, marginBottom: SIZES.small, paddingTop: SIZES.small, borderTopWidth: 1, borderTopColor: COLORS.lightGray,
  },
  summaryText: { fontSize: SIZES.small, fontFamily: FONTS.medium, color: COLORS.darkGray },
  clearText: { fontSize: SIZES.small, fontFamily: FONTS.bold, color: COLORS.secondary },
  empty: {
    alignItems: 'center', justifyContent: 'center', padding: SIZES.large,
    borderWidth: 2, borderColor: COLORS.lightGray, borderStyle: 'dashed', borderRadius: SIZES.base, marginTop: SIZES.small,
  },
  emptyText: { fontSize: SIZES.medium, fontFamily: FONTS.regular, color: COLORS.gray, marginTop: SIZES.small },
  scanCard: {
    flexDirection: 'row', alignItems: 'center', backgroundColor: COLORS.white,
    borderRadius: SIZES.base, padding: SIZES.base, marginBottom: SIZES.base, borderWidth: 1, borderColor: COLORS.lightGray,
  },
  scanTop: { flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', marginBottom: 2 },
  scanBarcode: { fontSize: SIZES.medium, fontFamily: FONTS.bold, color: COLORS.darkGray },
  scanQty: { fontSize: SIZES.small, fontFamily: FONTS.bold, color: COLORS.primary },
  scanSub: { fontSize: SIZES.small, fontFamily: FONTS.regular, color: COLORS.gray },
  removeBtn: { paddingLeft: SIZES.small },
  saveButton: {
    backgroundColor: COLORS.primary, borderRadius: SIZES.base, height: 50,
    flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: SIZES.small,
    marginTop: SIZES.medium, marginBottom: 20,
    shadowColor: '#000', shadowOffset: { width: 0, height: 2 }, shadowOpacity: 0.1, shadowRadius: 4, elevation: 3,
  },
  saveButtonDisabled: { backgroundColor: COLORS.gray, opacity: 0.7 },
  saveButtonText: { fontSize: SIZES.large, fontFamily: FONTS.bold, color: COLORS.white },
});
