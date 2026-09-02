import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  Platform,
  PermissionsAndroid,
  TextInput,
} from 'react-native';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { pick, types, isCancel } from '@react-native-documents/picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, FONT, RADIUS, SPACING } from '../../lrService/theme';
import { uploadFile, pollUntilDone } from '../../lrService/services/api';
import { purchaseBillService } from '../../services/purchaseBillService';
import StatusBadge from '../../lrService/components/StatusBadge';
import ResultCard from '../../lrService/components/ResultCard';
import CropAdjustModal from '../../lrService/components/CropAdjustModal';

// Bill/entry dates come back as raw SQL datetime strings (e.g.
// "2026-04-10T00:00:00.000Z") — show just the date part, DD-MM-YYYY.
function formatDate(value) {
  if (!value) return '';
  const s = String(value);
  const m = s.match(/^(\d{4})-(\d{2})-(\d{2})/);
  if (m) return `${m[3]}-${m[2]}-${m[1]}`;
  return s;
}

// OCR bill_date comes as DD/MM/YYYY (e.g. "22/07/2026"). The create API's
// SQL layer needs an unambiguous ISO date (YYYY-MM-DD) — new Date("22/07/2026")
// is invalid in JS. Returns null if the shape doesn't match.
function toIsoDate(d) {
  const m = String(d || '').match(/^(\d{2})[\/.-](\d{2})[\/.-](\d{4})$/);
  return m ? `${m[3]}-${m[2]}-${m[1]}` : null;
}

// Parse a money-ish OCR string ("2,596.00", "₹2596") to a number.
function numAmount(v) {
  const n = parseFloat(String(v == null ? '' : v).replace(/[^0-9.]/g, ''));
  return Number.isFinite(n) ? n : 0;
}

const GST_RATES = [0, 5, 12, 18, 28];

// Purchase Bill scan flow — PARTY FIRST (unlike LR, which resolves the party
// from the scanned document). Capture is gated behind a party selection so
// the AI-read bill number is always matched within that party's own posted
// bills, never across parties.
export default function ScanScreen() {
  // Party dropdown (gates capture)
  const [party, setParty] = useState(null);
  const [showPartyDropdown, setShowPartyDropdown] = useState(false);
  const [partySearch, setPartySearch] = useState('');
  const [partyList, setPartyList] = useState([]);
  const [partyLoading, setPartyLoading] = useState(true);
  const filteredPartyList = partyList.filter(p =>
    p.label.toLowerCase().includes(partySearch.toLowerCase()),
  );
  const selectedParty = partyList.find(p => String(p.value) === String(party));

  // That party's open (un-scanned) bills — used for the manual fallback picker.
  const [billList, setBillList] = useState([]);
  const [billListLoading, setBillListLoading] = useState(false);
  const [showBillDropdown, setShowBillDropdown] = useState(false);
  const [billSearch, setBillSearch] = useState('');
  const filteredBillList = billList.filter(b =>
    (b.label || '').toLowerCase().includes(billSearch.toLowerCase()),
  );

  // Capture + upload state
  const [cropSource, setCropSource] = useState(null);
  const [showCrop, setShowCrop] = useState(false);
  const [file, setFile] = useState(null);
  const [extracting, setExtracting] = useState(false);
  const [status, setStatus] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [error, setError] = useState(null);
  const [queueId, setQueueId] = useState(null);

  // Extra attachments — plain files attached alongside the matched bill photo,
  // no OCR/crop involved. Added via the "Add Attachment" button before Submit.
  const [extraPhotos, setExtraPhotos] = useState([]); // [{ id, file, queueId, status }]

  // Match result
  const [matchedBill, setMatchedBill] = useState(null);   // from findBill()
  const [scannedBillNo, setScannedBillNo] = useState('');
  const [notFound, setNotFound] = useState(false);
  const [saving, setSaving] = useState(false);

  // ---- Create-new-bill (shown when the scanned bill isn't found) ----
  const [createCtx, setCreateCtx] = useState(null);      // { formId, registerId, canCreate, accounts, units }
  const [showCreate, setShowCreate] = useState(false);
  const [createAccount, setCreateAccount] = useState(null);
  const [showAccountDropdown, setShowAccountDropdown] = useState(false);
  const [accountSearch, setAccountSearch] = useState('');
  const [createQty, setCreateQty] = useState('1');
  const [createRate, setCreateRate] = useState('');
  const [createUnit, setCreateUnit] = useState(null);
  const [showUnitDropdown, setShowUnitDropdown] = useState(false);
  const [unitSearch, setUnitSearch] = useState('');
  const [createGst, setCreateGst] = useState(18);
  const [createHsn, setCreateHsn] = useState('');
  // Multi-line: when the scan reads more than one line item off the bill, we
  // post ALL of them as grid rows (each gets the one chosen account) instead of
  // collapsing to items[0]. Empty => single-line editable path below.
  const [createLines, setCreateLines] = useState([]); // [{ description, hsn, quantity, rate, unit, gstrate }]
  const [scannedUnitName, setScannedUnitName] = useState(null); // OCR unit text, resolved to unitId once units load
  const [creating, setCreating] = useState(false);
  const createAccounts = createCtx?.accounts || [];
  const createUnits = createCtx?.units || [];
  const selectedAccount = createAccounts.find(a => String(a.value) === String(createAccount));
  const selectedUnit = createUnits.find(u => String(u.value) === String(createUnit));
  const filteredAccounts = createAccounts.filter(a =>
    (a.label || '').toLowerCase().includes(accountSearch.toLowerCase()),
  );
  const filteredUnits = createUnits.filter(u =>
    (u.label || '').toLowerCase().includes(unitSearch.toLowerCase()),
  );
  const isMultiLine = createLines.length > 1;
  // Per-line taxable (qty × rate) for the multi-line preview + grand total.
  const lineTaxable = (ln) => numAmount(ln.quantity) * numAmount(ln.rate);
  // OCR line items carry the rate as `gst_rate` (underscore); fall back to the
  // header GST. Using the wrong field made GST read as 0, so the grand total
  // showed the taxable amount (e.g. 24747 instead of 29201).
  const lineGst = (ln) => (ln.gst_rate != null ? Number(ln.gst_rate) : createGst) || 0;
  const lineTotal = (ln) => lineTaxable(ln) * (1 + (lineGst(ln) / 100));
  const linesTaxable = createLines.reduce((s, ln) => s + lineTaxable(ln), 0);
  const linesGrandTotal = createLines.reduce((s, ln) => s + lineTotal(ln), 0);
  const createAmount = numAmount(createQty) * numAmount(createRate); // line taxable (single-line path)
  const createTotal = createAmount * (1 + createGst / 100);

  // Raw AI extraction — everything the model read off the document, shown
  // via ResultCard so the user can see/verify it, not just the matched bill.
  const [extractedData, setExtractedData] = useState(null);
  const [confidence, setConfidence] = useState(null);
  const [processingTime, setProcessingTime] = useState(0);

  useEffect(() => {
    loadPartyList();
  }, []);

  useEffect(() => {
    if (party) {
      loadBillList(party);
    } else {
      setBillList([]);
    }
  }, [party]);

  // When a scan resolves to "not found", prep the Create-New form: prefill the
  // taxable amount from the OCR total (assuming 18% — user can adjust) and load
  // the tenant's create context (form/register + account picker) once.
  useEffect(() => {
    if (notFound) {
      // Prefill the create line from the scanned line item when the OCR read
      // one (quantity/rate/unit/HSN/GST). Fall back to a single derived line
      // (qty 1 × taxable) for header-only scans.
      const ext = extractedData || {};
      // Keep only line items the OCR actually read (a rate/amount to post).
      const lines = (Array.isArray(ext.items) ? ext.items : []).filter(
        it => it && (it.rate != null || it.amount != null),
      );
      setCreateLines(lines.length > 1 ? lines : []);
      const item = lines.length ? lines[0] : null;
      if (item) {
        setCreateQty(item.quantity != null ? String(item.quantity) : '1');
        setCreateRate(
          item.rate != null ? String(item.rate)
          : item.amount != null ? String(item.amount) : '',
        );
        if (item.hsn) setCreateHsn(String(item.hsn));
        setScannedUnitName(item.unit || null);
        const g = item.gst_rate != null ? item.gst_rate : ext.gst_rate;
        if (g != null && GST_RATES.includes(Number(g))) setCreateGst(Number(g));
      } else {
        const total = numAmount(ext.amount);
        const taxable = numAmount(ext.taxable_amount) || (total ? +(total / 1.18).toFixed(2) : 0);
        setCreateQty('1');
        setCreateRate(taxable ? String(taxable) : '');
        if (ext.gst_rate != null && GST_RATES.includes(Number(ext.gst_rate))) setCreateGst(Number(ext.gst_rate));
      }
      loadCreateContext();
    }
  }, [notFound]); // eslint-disable-line react-hooks/exhaustive-deps

  // Mirror the OCR line items into the multi-line grid whenever the scan reads
  // more than one priced line — independent of the not-found timing or which
  // button opened the create form. This guarantees the create form shows every
  // line (e.g. CLIP + BOX STRAPING) and that handleCreate posts them all.
  useEffect(() => {
    const ocr = (Array.isArray(extractedData?.items) ? extractedData.items : [])
      .filter(it => it && (it.rate != null || it.amount != null));
    if (ocr.length > 1) setCreateLines(ocr);
  }, [extractedData]);

  // Resolve the scanned unit name (e.g. "PCS") to the tenant's unitId once the
  // units list has loaded — matched case-insensitively by label.
  useEffect(() => {
    if (scannedUnitName && !createUnit && createCtx?.units?.length) {
      const want = String(scannedUnitName).toLowerCase();
      const match = createCtx.units.find(u => (u.label || '').toLowerCase() === want)
        || createCtx.units.find(u => (u.label || '').toLowerCase().startsWith(want.slice(0, 3)));
      if (match) setCreateUnit(match.value);
    }
  }, [scannedUnitName, createCtx]); // eslint-disable-line react-hooks/exhaustive-deps

  async function loadPartyList() {
    setPartyLoading(true);
    try {
      const res = await purchaseBillService.fetchPartyList();
      if (res.success) setPartyList(res.data);
    } catch (e) {
      console.error('Load party error:', e);
    } finally {
      setPartyLoading(false);
    }
  }

  async function loadBillList(partyId) {
    setBillListLoading(true);
    try {
      const res = await purchaseBillService.fetchBillList(partyId);
      if (res.success) setBillList(res.data);
    } catch (e) {
      console.error('Load bill list error:', e);
    } finally {
      setBillListLoading(false);
    }
  }

  function resetScan() {
    setFile(null);
    setStatus(null);
    setError(null);
    setElapsed(0);
    setQueueId(null);
    setMatchedBill(null);
    setScannedBillNo('');
    setNotFound(false);
    setExtractedData(null);
    setConfidence(null);
    setProcessingTime(0);
    setExtraPhotos([]);
    setShowCreate(false);
    setCreateAccount(null);
    setShowAccountDropdown(false);
    setAccountSearch('');
    setCreateQty('1');
    setCreateRate('');
    setCreateUnit(null);
    setShowUnitDropdown(false);
    setUnitSearch('');
    setCreateGst(18);
    setCreateHsn('');
    setCreateLines([]);
    setScannedUnitName(null);
    setCreating(false);
  }

  function resetAll() {
    resetScan();
    setParty(null);
    setPartySearch('');
    setBillList([]);
  }

  // ---- Capture ----

  async function pickFromCamera() {
    if (!party) return;
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Camera Permission',
          message: 'This app needs camera access to scan purchase bills.',
          buttonPositive: 'OK',
        },
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert('Permission Denied', 'Camera permission is required to scan bills.');
        return;
      }
    }
    launchCamera({ mediaType: 'photo', quality: 0.85, includeBase64: false }, response => {
      if (response.didCancel) return;
      if (response.errorCode) {
        Alert.alert('Camera Error', response.errorMessage || 'Could not open camera');
        return;
      }
      const asset = response.assets?.[0];
      if (asset) {
        openCropFor({
          uri: asset.uri,
          name: asset.fileName || `BILL_${Date.now()}.jpg`,
          type: asset.type || 'image/jpeg',
        });
      }
    });
  }

  function pickFromGallery() {
    if (!party) return;
    launchImageLibrary({ mediaType: 'photo', quality: 0.85, includeBase64: false }, response => {
      if (response.didCancel) return;
      if (response.errorCode) {
        Alert.alert('Gallery Error', response.errorMessage || 'Could not open gallery');
        return;
      }
      const asset = response.assets?.[0];
      if (asset) {
        openCropFor({
          uri: asset.uri,
          name: asset.fileName || `BILL_${Date.now()}.jpg`,
          type: asset.type || 'image/jpeg',
        });
      }
    });
  }

  async function pickPDF() {
    if (!party) return;
    try {
      const [picked] = await pick({
        type: [types.pdf],
        copyTo: 'cachesDirectory',
      });
      if (picked) {
        const pdfFile = {
          uri: picked.fileCopyUri || picked.uri,
          name: picked.name || `BILL_${Date.now()}.pdf`,
          type: picked.type || 'application/pdf',
        };
        // PDFs skip the Crop & Adjust step (images only) and go straight to extraction.
        resetScan();
        setFile(pdfFile);
        startExtraction(pdfFile);
      }
    } catch (e) {
      if (isCancel(e)) return;
      console.warn('PDF picker error:', e);
    }
  }

  function openCropFor(image) {
    setCropSource(image);
    setShowCrop(true);
  }

  function handleCropCancel() {
    setShowCrop(false);
    setCropSource(null);
  }

  function handleCropConfirm(finalFile) {
    setShowCrop(false);
    setCropSource(null);
    resetScan();
    setFile(finalFile);
    startExtraction(finalFile);
  }

  function clearFile() {
    resetScan();
  }

  // ---- Additional attachments — plain upload, no crop/OCR, just files to
  // attach alongside the scanned+matched bill photo. Sits right before Submit.

  function addAttachmentPrompt() {
    Alert.alert(
      'Add Attachment',
      'Attach another file to this bill',
      [
        { text: 'Camera', onPress: () => captureExtraAttachment('camera') },
        { text: 'Gallery', onPress: () => captureExtraAttachment('gallery') },
        { text: 'PDF', onPress: () => captureExtraAttachment('pdf') },
      ],
      { cancelable: true },
    );
  }

  function captureExtraAttachment(source) {
    if (source === 'camera') {
      launchCamera({ mediaType: 'photo', quality: 0.85, includeBase64: false }, response => {
        if (response.didCancel || response.errorCode) return;
        const asset = response.assets?.[0];
        if (asset) {
          addExtraAttachment({
            uri: asset.uri,
            name: asset.fileName || `ATTACH_${Date.now()}.jpg`,
            type: asset.type || 'image/jpeg',
          });
        }
      });
    } else if (source === 'gallery') {
      launchImageLibrary({ mediaType: 'photo', quality: 0.85, includeBase64: false }, response => {
        if (response.didCancel || response.errorCode) return;
        const asset = response.assets?.[0];
        if (asset) {
          addExtraAttachment({
            uri: asset.uri,
            name: asset.fileName || `ATTACH_${Date.now()}.jpg`,
            type: asset.type || 'image/jpeg',
          });
        }
      });
    } else if (source === 'pdf') {
      pick({ type: [types.pdf], copyTo: 'cachesDirectory' })
        .then(([picked]) => {
          if (picked) {
            addExtraAttachment({
              uri: picked.fileCopyUri || picked.uri,
              name: picked.name || `ATTACH_${Date.now()}.pdf`,
              type: picked.type || 'application/pdf',
            });
          }
        })
        .catch(e => {
          if (!isCancel(e)) console.warn('PDF picker error:', e);
        });
    }
  }

  // Plain upload — no crop, no waiting for AI extraction. The upload endpoint
  // records the file (queue_id + file_path) synchronously; /save only needs
  // that file_path to attach the image, so there's no need to poll for OCR
  // completion on these supplementary attachments.
  async function addExtraAttachment(pickedFile) {
    const localId = `${Date.now()}_${Math.random().toString(36).slice(2)}`;
    setExtraPhotos(prev => [...prev, { id: localId, file: pickedFile, queueId: null, status: 'uploading' }]);
    try {
      const uploadResult = await uploadFile(
        pickedFile.uri,
        pickedFile.name,
        pickedFile.type,
        null,
        'MOBILE',
        null,
        'BIL',
      );
      setExtraPhotos(prev =>
        prev.map(p => (p.id === localId ? { ...p, queueId: uploadResult.queue_id, status: 'done' } : p)),
      );
    } catch (e) {
      setExtraPhotos(prev => prev.map(p => (p.id === localId ? { ...p, status: 'error' } : p)));
      Alert.alert('Attachment Failed', 'Could not upload this file. Please try again.');
    }
  }

  function removeExtraPhoto(id) {
    setExtraPhotos(prev => prev.filter(p => p.id !== id));
  }

  // ---- Extraction + match ----

  async function startExtraction(activeFile) {
    if (!activeFile || !party) return;

    setExtracting(true);
    setStatus('PENDING');
    setError(null);
    setElapsed(0);

    try {
      const uploadResult = await uploadFile(
        activeFile.uri,
        activeFile.name,
        activeFile.type,
        null,          // templateId — resolved by doc_type instead
        'MOBILE',
        null,
        'BIL',         // docType
      );
      setQueueId(uploadResult.queue_id);
      setStatus('PROCESSING');

      const extractionResult = await pollUntilDone(uploadResult.queue_id, (s, t) => {
        setStatus(s);
        setElapsed(t);
      });

      setStatus('DONE');
      const ext = extractionResult.extracted_data || {};
      setExtractedData(ext);
      setConfidence(extractionResult.confidence || null);
      setProcessingTime(extractionResult.processing_time || 0);
      const billNo = ext.bill_no || '';
      setScannedBillNo(billNo);

      if (billNo) {
        const found = await purchaseBillService.findBill({ partyId: party, billNo });
        if (found?.success && found.found) {
          setMatchedBill(found.data);
          setNotFound(false);
        } else {
          setMatchedBill(null);
          setNotFound(true);
        }
      } else {
        setMatchedBill(null);
        setNotFound(true);
      }
    } catch (e) {
      setStatus('FAILED');
      setError(e.message);
    } finally {
      setExtracting(false);
    }
  }

  // ---- Manual fallback pick ----

  async function pickBillManually(item) {
    // The bill-list item is lightweight (billNo/billDate/entryNo only) — fetch
    // the full detail so Matched Bill shows Supplier/GSTIN/Entry Date/Amount
    // too, same as the auto-matched (/find) path does.
    setShowBillDropdown(false);
    setBillSearch('');
    setNotFound(false);
    const res = await purchaseBillService.fetchBillDetail(item.value);
    if (res?.success && res.data) {
      setMatchedBill(res.data);
    } else {
      // Fallback to the partial data if the detail fetch fails, so the user
      // isn't left with nothing selected.
      setMatchedBill({
        uniqueId: item.value,
        billNo: item.billNo,
        billDate: item.billDate,
        entryNo: item.entryNo,
      });
    }
  }

  // ---- Save ----

  async function handleSave() {
    if (!matchedBill?.uniqueId || saving) return;
    setSaving(true);
    try {
      const extraQueueIds = extraPhotos.filter(p => p.status === 'done' && p.queueId).map(p => p.queueId);
      const res = await purchaseBillService.saveBillScan({
        uniqueId: matchedBill.uniqueId,
        billNo: matchedBill.billNo || scannedBillNo,
        queueIds: [queueId, ...extraQueueIds].filter(Boolean),
      });
      if (res.success) {
        Alert.alert('Success', 'Bill photo attached successfully');
        resetScan();
        loadBillList(party);
      } else {
        Alert.alert('Error', res.message || res.error || 'Failed to save');
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to save. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  // ---- Create new bill (fallback when scanned bill isn't found) ----

  async function loadCreateContext() {
    // Reload if we don't yet have a successful context (accounts present).
    // A prior failure leaves createCtx with loadError set → allow retry so a
    // transient network blip can't permanently hide the Create option.
    if (createCtx && createCtx.accounts && createCtx.accounts.length && !createCtx.loadError) return;
    try {
      const ctx = await purchaseBillService.fetchCreateContext(party);
      if (ctx.success) {
        setCreateCtx(ctx);
        // Default the account to the one used on this party's previous bill.
        if (ctx.suggestedAccount && !createAccount) setCreateAccount(ctx.suggestedAccount.value);
      } else {
        setCreateCtx({ canCreate: true, accounts: [], units: [], loadError: true });
      }
    } catch (e) {
      console.error('Load create context error:', e);
      setCreateCtx({ canCreate: true, accounts: [], units: [], loadError: true });
    }
  }

  // Resolve an OCR unit label (e.g. "PCS", "Mtr") to the tenant's unitId,
  // matched case-insensitively. Falls back to the single-line picker, then 0.
  function resolveUnitId(unitText) {
    const units = createCtx?.units || [];
    const want = String(unitText || '').trim().toLowerCase();
    if (want) {
      const m = units.find(u => (u.label || '').toLowerCase() === want)
        || units.find(u => (u.label || '').toLowerCase().startsWith(want.slice(0, 3)));
      if (m) return m.value;
    }
    return createUnit || 0;
  }

  async function handleCreate() {
    if (creating) return;
    if (!createAccount) {
      Alert.alert('Account required', 'Pick the expense/purchase account for this bill.');
      return;
    }
    // Build the grid rows. Multi-line: one row per scanned line item, all
    // sharing the chosen account. Single-line: the editable qty/rate form.
    //
    // Source the multi-line rows from the populated grid (createLines) when we
    // have it, but FALL BACK to the raw OCR line items when it's empty — e.g.
    // the create form was opened via the manual "Create New Bill" button, which
    // doesn't seed createLines. Without this fallback a genuinely multi-line
    // bill silently collapses to a single line (qty 1 × total taxable), which
    // is the "only one record saved" bug.
    const ocrLines = (Array.isArray(extractedData?.items) ? extractedData.items : [])
      .filter(it => it && (it.rate != null || it.amount != null));
    const sourceLines = createLines.length > 1 ? createLines
      : (ocrLines.length > 1 ? ocrLines : null);

    let items;
    if (sourceLines) {
      items = sourceLines.map(ln => ({
        debitId: createAccount,
        hsncode: (ln.hsn != null ? String(ln.hsn) : createHsn) || null,
        quantity: numAmount(ln.quantity) || 1,
        rate: numAmount(ln.rate) || numAmount(ln.amount),
        unitId: resolveUnitId(ln.unit),
        gstrate: ln.gst_rate != null ? Number(ln.gst_rate) : createGst,
      })).filter(it => it.rate > 0);
      if (!items.length) {
        Alert.alert('No line items', 'Could not read any priced line items from this bill.');
        return;
      }
    } else {
      const qty = numAmount(createQty);
      const rate = numAmount(createRate);
      if (!qty || !rate) {
        Alert.alert('Quantity & Rate required', 'Enter both quantity and rate for this bill.');
        return;
      }
      items = [{
        debitId: createAccount,
        hsncode: createHsn || null,
        quantity: qty,
        rate: rate,
        unitId: createUnit || 0,
        gstrate: createGst,
      }];
    }
    setCreating(true);
    try {
      const extraQueueIds = extraPhotos.filter(p => p.status === 'done' && p.queueId).map(p => p.queueId);
      const billDateIso = toIsoDate(extractedData?.bill_date);
      const res = await purchaseBillService.createBill({
        formId: createCtx?.formId,
        registerId: createCtx?.registerId,
        partyId: party,
        billNo: scannedBillNo || null,
        billDate: billDateIso,
        entryDate: billDateIso,
        rcm: false,
        tdsyn: 2,
        items,
        queueIds: [queueId, ...extraQueueIds].filter(Boolean),
        suggestedDebitId: createCtx?.suggestedAccount?.value ?? null,
      });
      if (res.success) {
        Alert.alert('Bill Created', `New purchase bill posted.\nEntry No: ${res.entryno}`);
        resetScan();
        loadBillList(party);
      } else {
        Alert.alert('Create Failed', res.message || res.error || 'Could not create the bill.');
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to create the bill. Please try again.');
    } finally {
      setCreating(false);
    }
  }

  const captureEnabled = !!party && !extracting;

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      {/* ---- Party (required first) ---- */}
      <Text style={styles.sectionLabel}>1. SELECT PARTY</Text>
      <View style={styles.fieldGroup}>
        <TouchableOpacity
          style={styles.dropdownInput}
          onPress={() => setShowPartyDropdown(!showPartyDropdown)}
          activeOpacity={0.7}
        >
          <Text style={selectedParty ? styles.dateText : styles.datePlaceholder}>
            {partyLoading ? 'Loading...' : selectedParty ? selectedParty.label : 'Select Party'}
          </Text>
          <Ionicons name={showPartyDropdown ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.text2} />
        </TouchableOpacity>
        {showPartyDropdown && (
          <View style={styles.dropdownList}>
            <TextInput
              style={styles.searchInput}
              value={partySearch}
              onChangeText={setPartySearch}
              placeholder="Search party..."
              placeholderTextColor={COLORS.text3}
              autoFocus
            />
            <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
              {filteredPartyList.map(item => (
                <TouchableOpacity
                  key={item.value}
                  style={[styles.dropdownItem, party === item.value && styles.dropdownItemSelected]}
                  onPress={() => {
                    setParty(item.value);
                    resetScan();
                    setShowPartyDropdown(false);
                    setPartySearch('');
                  }}
                >
                  <Text style={[styles.dropdownItemText, party === item.value && styles.dropdownItemTextSelected]}>
                    {item.label}
                  </Text>
                </TouchableOpacity>
              ))}
              {filteredPartyList.length === 0 && (
                <Text style={styles.dropdownEmpty}>No results found</Text>
              )}
            </ScrollView>
          </View>
        )}
        {selectedParty?.gstno ? (
          <Text style={styles.hintText}>GSTIN: {selectedParty.gstno}</Text>
        ) : null}
        {party && !billListLoading && (
          <Text style={styles.hintText}>{billList.length} bill(s) awaiting a photo</Text>
        )}
      </View>

      {/* ---- Capture ---- */}
      <Text style={styles.sectionLabel}>2. PHOTOGRAPH THE BILL</Text>
      <View style={styles.captureRow}>
        <TouchableOpacity
          style={[styles.captureBtn, !captureEnabled && styles.captureBtnDisabled]}
          onPress={pickFromCamera}
          activeOpacity={0.7}
          disabled={!captureEnabled}
        >
          <View style={[styles.captureBtnIcon, { backgroundColor: COLORS.accentDim }]}>
            <Ionicons name="camera" size={26} color={COLORS.accent} />
          </View>
          <Text style={styles.captureBtnText}>Camera</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.captureBtn, !captureEnabled && styles.captureBtnDisabled]}
          onPress={pickFromGallery}
          activeOpacity={0.7}
          disabled={!captureEnabled}
        >
          <View style={[styles.captureBtnIcon, { backgroundColor: COLORS.successDim }]}>
            <Ionicons name="images" size={26} color={COLORS.success} />
          </View>
          <Text style={styles.captureBtnText}>Gallery</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[styles.captureBtn, !captureEnabled && styles.captureBtnDisabled]}
          onPress={pickPDF}
          activeOpacity={0.7}
          disabled={!captureEnabled}
        >
          <View style={[styles.captureBtnIcon, { backgroundColor: COLORS.warnDim }]}>
            <Ionicons name="document" size={26} color={COLORS.warn} />
          </View>
          <Text style={styles.captureBtnText}>PDF</Text>
        </TouchableOpacity>
      </View>
      {!party && <Text style={styles.hintText}>Select a party first to enable capture.</Text>}

      {/* ---- Preview ---- */}
      {file && (
        <View style={styles.previewCard}>
          {file.type?.startsWith('image/') ? (
            <Image source={{ uri: file.uri }} style={styles.previewImage} resizeMode="contain" />
          ) : (
            <View style={styles.pdfPlaceholder}>
              <Ionicons name="document-text" size={40} color={COLORS.text2} />
            </View>
          )}
          <View style={styles.previewInfo}>
            <Text style={styles.previewName} numberOfLines={1}>{file.name}</Text>
            <TouchableOpacity onPress={clearFile}>
              <Text style={styles.removeBtn}>Remove</Text>
            </TouchableOpacity>
          </View>
        </View>
      )}

      {/* ---- Status ---- */}
      {status && status !== 'DONE' && (
        <View style={styles.statusSection}>
          <StatusBadge status={status} elapsed={elapsed} />
        </View>
      )}

      {error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
          <Text style={styles.errorText} selectable>{error}</Text>
        </View>
      )}

      {/* ---- Raw extraction — everything the AI read off the document ---- */}
      {status === 'DONE' && extractedData && (
        <View style={styles.resultSection}>
          <Text style={styles.sectionLabel}>EXTRACTED DATA</Text>
          <ResultCard
            data={extractedData}
            confidence={confidence}
            processingTime={processingTime}
            templateId={null}
          />
        </View>
      )}

      {/* ---- Match result ---- */}
      {status === 'DONE' && (
        <View style={styles.matchSection}>
          <Text style={styles.sectionLabel}>3. MATCHED BILL</Text>
          {matchedBill ? (
            <View style={styles.matchCard}>
              <View style={styles.matchHeaderRow}>
                <Ionicons name="checkmark-circle" size={20} color={COLORS.success} />
                <Text style={styles.matchTitle}>Bill No. {matchedBill.billNo}</Text>
              </View>

              <View style={styles.matchFieldsContainer}>
                {matchedBill.partyName ? (
                  <View style={styles.matchFieldGroup}>
                    <Text style={styles.fieldLabel}>Supplier</Text>
                    <View style={styles.dropdownInput}>
                      <Text style={styles.dateText} numberOfLines={1}>{matchedBill.partyName}</Text>
                      <Ionicons name="chevron-down" size={18} color={COLORS.text3} />
                    </View>
                  </View>
                ) : null}
                {matchedBill.partyGstin ? (
                  <View style={styles.matchFieldGroup}>
                    <Text style={styles.fieldLabel}>GSTIN</Text>
                    <View style={[styles.fieldInput, styles.readOnlyField]}>
                      <Text style={styles.readOnlyText}>{matchedBill.partyGstin}</Text>
                    </View>
                  </View>
                ) : null}
                {matchedBill.billDate ? (
                  <View style={styles.matchFieldGroup}>
                    <Text style={styles.fieldLabel}>Bill Date</Text>
                    <View style={[styles.fieldInput, styles.readOnlyField]}>
                      <Text style={styles.readOnlyText}>{formatDate(matchedBill.billDate)}</Text>
                    </View>
                  </View>
                ) : null}
                {matchedBill.entryNo ? (
                  <View style={styles.matchFieldGroup}>
                    <Text style={styles.fieldLabel}>Entry No</Text>
                    <View style={[styles.fieldInput, styles.readOnlyField]}>
                      <Text style={styles.readOnlyText}>{matchedBill.entryNo}</Text>
                    </View>
                  </View>
                ) : null}
                {matchedBill.entryDate ? (
                  <View style={styles.matchFieldGroup}>
                    <Text style={styles.fieldLabel}>Entry Date</Text>
                    <View style={[styles.fieldInput, styles.readOnlyField]}>
                      <Text style={styles.readOnlyText}>{formatDate(matchedBill.entryDate)}</Text>
                    </View>
                  </View>
                ) : null}
                {matchedBill.amount != null ? (
                  <View style={styles.matchFieldGroup}>
                    <Text style={styles.fieldLabel}>Amount</Text>
                    <View style={[styles.fieldInput, styles.readOnlyField]}>
                      <Text style={styles.readOnlyText}>₹{matchedBill.amount}</Text>
                    </View>
                  </View>
                ) : null}
              </View>
            </View>
          ) : (
            <View style={[styles.matchCard, styles.matchCardWarn]}>
              <View style={styles.matchHeaderRow}>
                <Ionicons name="warning" size={20} color={COLORS.warn} />
                <Text style={styles.matchTitle}>
                  {scannedBillNo ? `Bill No. "${scannedBillNo}" not found` : 'No bill number read'}
                </Text>
              </View>
              <Text style={styles.matchBody}>
                Pick the correct bill for this party manually below.
              </Text>
              <TouchableOpacity
                style={styles.dropdownInput}
                onPress={() => setShowBillDropdown(!showBillDropdown)}
                activeOpacity={0.7}
              >
                <Text style={styles.datePlaceholder}>
                  {billListLoading ? 'Loading...' : 'Select bill manually'}
                </Text>
                <Ionicons name="search" size={18} color={COLORS.text2} />
              </TouchableOpacity>
              {showBillDropdown && (
                <View style={styles.dropdownList}>
                  <TextInput
                    style={styles.searchInput}
                    value={billSearch}
                    onChangeText={setBillSearch}
                    placeholder="Type to search bill no..."
                    placeholderTextColor={COLORS.text3}
                    autoFocus
                  />
                  <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                    {filteredBillList.map(item => (
                      <TouchableOpacity
                        key={item.value}
                        style={styles.dropdownItem}
                        onPress={() => pickBillManually(item)}
                      >
                        <Text style={styles.dropdownItemText}>{item.label}</Text>
                      </TouchableOpacity>
                    ))}
                    {filteredBillList.length === 0 && (
                      <Text style={styles.dropdownEmpty}>No open bills found</Text>
                    )}
                  </ScrollView>
                </View>
              )}

              {/* ---- OR: create a brand-new bill from the scanned details ----
                   Always offered on a not-found scan; a failed context load must
                   not hide it (we retry the load when the form is opened). */}
              {true && (
                <>
                  <View style={styles.orDivider}>
                    <View style={styles.orLine} />
                    <Text style={styles.orText}>OR</Text>
                    <View style={styles.orLine} />
                  </View>

                  {!showCreate ? (
                    <TouchableOpacity
                      style={styles.createToggleBtn}
                      onPress={() => { setShowCreate(true); loadCreateContext(); }}
                      activeOpacity={0.7}
                    >
                      <Ionicons name="add-circle-outline" size={18} color={COLORS.accent} />
                      <Text style={styles.createToggleText}>Create New Bill from scan</Text>
                    </TouchableOpacity>
                  ) : (
                    <View style={styles.createForm}>
                      {/* Scanned summary (read-only) */}
                      <View style={styles.createSummary}>
                        <Text style={styles.createSummaryRow}>Party: <Text style={styles.createSummaryVal}>{selectedParty?.label || '—'}</Text></Text>
                        <Text style={styles.createSummaryRow}>Bill No: <Text style={styles.createSummaryVal}>{scannedBillNo || '—'}</Text></Text>
                        <Text style={styles.createSummaryRow}>Bill Date: <Text style={styles.createSummaryVal}>{extractedData?.bill_date || '—'}</Text></Text>
                      </View>

                      {/* Account picker */}
                      <Text style={styles.fieldLabel}>Account (Expense / Purchase) *</Text>
                      <TouchableOpacity
                        style={styles.dropdownInput}
                        onPress={() => setShowAccountDropdown(!showAccountDropdown)}
                        activeOpacity={0.7}
                      >
                        <Text style={selectedAccount ? styles.dateText : styles.datePlaceholder} numberOfLines={1}>
                          {!createCtx ? 'Loading...' : selectedAccount ? selectedAccount.label : 'Select account'}
                        </Text>
                        <Ionicons name={showAccountDropdown ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.text2} />
                      </TouchableOpacity>
                      {showAccountDropdown && (
                        <View style={styles.dropdownList}>
                          <TextInput
                            style={styles.searchInput}
                            value={accountSearch}
                            onChangeText={setAccountSearch}
                            placeholder="Search account..."
                            placeholderTextColor={COLORS.text3}
                            autoFocus
                          />
                          <ScrollView style={styles.dropdownScroll} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                            {filteredAccounts.map(item => (
                              <TouchableOpacity
                                key={item.value}
                                style={styles.dropdownItem}
                                onPress={() => {
                                  setCreateAccount(item.value);
                                  setShowAccountDropdown(false);
                                  setAccountSearch('');
                                }}
                              >
                                <Text style={styles.dropdownItemText}>{item.label}</Text>
                              </TouchableOpacity>
                            ))}
                            {filteredAccounts.length === 0 && (
                              <Text style={styles.dropdownEmpty}>No accounts</Text>
                            )}
                          </ScrollView>
                        </View>
                      )}
                      {/* Suggestion confidence + quick-pick alternatives from history */}
                      {createCtx?.suggestedAccount && (
                        <Text style={styles.suggestHint}>
                          Suggested from this supplier's history
                          {createCtx.suggestedAccount.confidence ? ` · ${createCtx.suggestedAccount.confidence} confidence` : ''}
                        </Text>
                      )}
                      {!!(createCtx?.accountAlternatives || []).length && (
                        <View style={styles.altRow}>
                          {createCtx.accountAlternatives.map(a => (
                            <TouchableOpacity
                              key={a.value}
                              style={[styles.altChip, String(createAccount) === String(a.value) && styles.altChipActive]}
                              onPress={() => setCreateAccount(a.value)}
                            >
                              <Text style={[styles.altChipText, String(createAccount) === String(a.value) && styles.altChipTextActive]} numberOfLines={1}>
                                {a.label}{a.pct != null ? ` (${a.pct}%)` : ''}
                              </Text>
                            </TouchableOpacity>
                          ))}
                        </View>
                      )}

                      {isMultiLine ? (
                        <>
                          {/* Multi-line: read-only preview of every scanned row.
                              All rows post under the single account chosen above. */}
                          <Text style={styles.fieldLabel}>Line Items ({createLines.length}) — from scan</Text>
                          <View style={styles.linesBox}>
                            {createLines.map((ln, i) => (
                              <View key={i} style={[styles.lineRow, i > 0 && styles.lineRowDivider]}>
                                <Text style={styles.lineDesc} numberOfLines={2}>
                                  {i + 1}. {ln.description || ln.hsn || 'Item'}
                                </Text>
                                <View style={styles.lineMetaRow}>
                                  <Text style={styles.lineMeta}>
                                    {numAmount(ln.quantity) || 1}{ln.unit ? ` ${ln.unit}` : ''} × ₹{numAmount(ln.rate) || numAmount(ln.amount)}
                                    {ln.hsn ? `  ·  HSN ${ln.hsn}` : ''}  ·  GST {ln.gst_rate != null ? Number(ln.gst_rate) : createGst}%
                                  </Text>
                                  <Text style={styles.lineAmt}>₹{lineTaxable(ln).toFixed(2)}</Text>
                                </View>
                              </View>
                            ))}
                          </View>
                          <View style={styles.totalRow}>
                            <Text style={styles.totalLabel}>Taxable ({createLines.length} rows)</Text>
                            <Text style={styles.totalSub}>₹{linesTaxable.toFixed(2)}</Text>
                          </View>
                          <View style={styles.totalRow}>
                            <Text style={styles.totalLabel}>Total (incl. GST)</Text>
                            <Text style={styles.totalValue}>₹{linesGrandTotal.toFixed(2)}</Text>
                          </View>
                        </>
                      ) : (
                      <>
                      {/* Quantity + Rate */}
                      <View style={styles.qtyRateRow}>
                        <View style={styles.qtyRateCol}>
                          <Text style={styles.fieldLabel}>Quantity *</Text>
                          <TextInput
                            style={styles.fieldInput}
                            value={createQty}
                            onChangeText={setCreateQty}
                            keyboardType="decimal-pad"
                            placeholder="0"
                            placeholderTextColor={COLORS.text3}
                          />
                        </View>
                        <View style={styles.qtyRateCol}>
                          <Text style={styles.fieldLabel}>Rate *</Text>
                          <TextInput
                            style={styles.fieldInput}
                            value={createRate}
                            onChangeText={setCreateRate}
                            keyboardType="decimal-pad"
                            placeholder="0.00"
                            placeholderTextColor={COLORS.text3}
                          />
                        </View>
                      </View>

                      {/* Unit picker */}
                      <Text style={styles.fieldLabel}>Unit</Text>
                      <TouchableOpacity
                        style={styles.dropdownInput}
                        onPress={() => setShowUnitDropdown(!showUnitDropdown)}
                        activeOpacity={0.7}
                      >
                        <Text style={selectedUnit ? styles.dateText : styles.datePlaceholder} numberOfLines={1}>
                          {!createCtx ? 'Loading...' : selectedUnit ? selectedUnit.label : 'Select unit (optional)'}
                        </Text>
                        <Ionicons name={showUnitDropdown ? 'chevron-up' : 'chevron-down'} size={18} color={COLORS.text2} />
                      </TouchableOpacity>
                      {showUnitDropdown && (
                        <View style={styles.dropdownList}>
                          <TextInput
                            style={styles.searchInput}
                            value={unitSearch}
                            onChangeText={setUnitSearch}
                            placeholder="Search unit..."
                            placeholderTextColor={COLORS.text3}
                            autoFocus
                          />
                          <ScrollView style={styles.dropdownScroll} nestedScrollEnabled keyboardShouldPersistTaps="handled">
                            {filteredUnits.map(item => (
                              <TouchableOpacity
                                key={item.value}
                                style={styles.dropdownItem}
                                onPress={() => {
                                  setCreateUnit(item.value);
                                  setShowUnitDropdown(false);
                                  setUnitSearch('');
                                }}
                              >
                                <Text style={styles.dropdownItemText}>{item.label}</Text>
                              </TouchableOpacity>
                            ))}
                            {filteredUnits.length === 0 && (
                              <Text style={styles.dropdownEmpty}>No units</Text>
                            )}
                          </ScrollView>
                        </View>
                      )}

                      {/* HSN (optional) */}
                      <Text style={styles.fieldLabel}>HSN / SAC (optional)</Text>
                      <TextInput
                        style={styles.fieldInput}
                        value={createHsn}
                        onChangeText={setCreateHsn}
                        placeholder="e.g. 48173090"
                        placeholderTextColor={COLORS.text3}
                      />

                      {/* GST % chips */}
                      <Text style={styles.fieldLabel}>GST %</Text>
                      <View style={styles.gstRow}>
                        {GST_RATES.map(g => (
                          <TouchableOpacity
                            key={g}
                            style={[styles.gstChip, createGst === g && styles.gstChipActive]}
                            onPress={() => setCreateGst(g)}
                          >
                            <Text style={[styles.gstChipText, createGst === g && styles.gstChipTextActive]}>{g}%</Text>
                          </TouchableOpacity>
                        ))}
                      </View>

                      {/* Amount + total breakdown */}
                      <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Taxable ({createQty || 0} × {createRate || 0})</Text>
                        <Text style={styles.totalSub}>₹{createAmount.toFixed(2)}</Text>
                      </View>
                      <View style={styles.totalRow}>
                        <Text style={styles.totalLabel}>Total (incl. {createGst}% GST)</Text>
                        <Text style={styles.totalValue}>₹{createTotal.toFixed(2)}</Text>
                      </View>
                      </>
                      )}

                      <TouchableOpacity
                        style={[styles.createBtn, creating && styles.submitBtnDisabled]}
                        onPress={handleCreate}
                        disabled={creating}
                        activeOpacity={0.8}
                      >
                        {creating ? (
                          <ActivityIndicator size="small" color={COLORS.black} />
                        ) : (
                          <Ionicons name="save" size={18} color={COLORS.black} />
                        )}
                        <Text style={styles.submitBtnText}>Create Bill</Text>
                      </TouchableOpacity>

                      <TouchableOpacity onPress={() => setShowCreate(false)} style={styles.createCancel}>
                        <Text style={styles.createCancelText}>Cancel</Text>
                      </TouchableOpacity>
                    </View>
                  )}
                </>
              )}
            </View>
          )}
        </View>
      )}

      {/* ---- Additional attachments (optional, no OCR) ---- */}
      {status === 'DONE' && matchedBill?.uniqueId && (
        <View style={styles.extraSection}>
          <Text style={styles.sectionLabel}>ADDITIONAL ATTACHMENTS (OPTIONAL)</Text>
          {extraPhotos.length > 0 && (
            <ScrollView horizontal style={styles.extraPhotoRow} showsHorizontalScrollIndicator={false}>
              {extraPhotos.map(p => (
                <View key={p.id} style={styles.extraThumb}>
                  {p.file.type?.startsWith('image/') ? (
                    <Image source={{ uri: p.file.uri }} style={styles.extraThumbImage} resizeMode="cover" />
                  ) : (
                    <View style={[styles.extraThumbImage, styles.pdfPlaceholder]}>
                      <Ionicons name="document-text" size={22} color={COLORS.text2} />
                    </View>
                  )}
                  {p.status === 'uploading' && (
                    <View style={styles.extraThumbOverlay}>
                      <ActivityIndicator size="small" color={COLORS.accent} />
                    </View>
                  )}
                  {p.status === 'error' && (
                    <View style={styles.extraThumbOverlay}>
                      <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
                    </View>
                  )}
                  <TouchableOpacity style={styles.extraThumbRemove} onPress={() => removeExtraPhoto(p.id)}>
                    <Ionicons name="close-circle" size={18} color={COLORS.danger} />
                  </TouchableOpacity>
                </View>
              ))}
            </ScrollView>
          )}
          <TouchableOpacity style={styles.addPhotoBtn} onPress={addAttachmentPrompt} activeOpacity={0.7}>
            <Ionicons name="add-circle-outline" size={18} color={COLORS.accent} />
            <Text style={styles.addPhotoBtnText}>Add Attachment</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ---- Submit ---- */}
      {status === 'DONE' && (
        <TouchableOpacity
          style={[styles.submitBtn, (!matchedBill?.uniqueId || saving || extraPhotos.some(p => p.status === 'uploading')) && styles.submitBtnDisabled]}
          onPress={handleSave}
          disabled={!matchedBill?.uniqueId || saving || extraPhotos.some(p => p.status === 'uploading')}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator size="small" color={COLORS.black} />
          ) : (
            <Ionicons name="checkmark-circle" size={20} color={COLORS.black} />
          )}
          <Text style={styles.submitBtnText}>Attach Photo</Text>
        </TouchableOpacity>
      )}

      <View style={{ height: 40 }} />

      <CropAdjustModal
        visible={showCrop}
        sourceFile={cropSource}
        onCancel={handleCropCancel}
        onConfirm={handleCropConfirm}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1, backgroundColor: COLORS.bg },
  content: { padding: SPACING.lg, paddingTop: SPACING.md },
  sectionLabel: {
    color: COLORS.text2,
    fontSize: FONT.sizes.xs,
    ...FONT.semibold,
    letterSpacing: 1,
    marginBottom: SPACING.md,
    textTransform: 'uppercase',
  },
  fieldGroup: { gap: SPACING.xs, marginBottom: SPACING.xl },
  hintText: {
    color: COLORS.text3,
    fontSize: FONT.sizes.xs,
    marginTop: SPACING.xs,
  },
  dropdownInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  dropdownList: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    marginTop: SPACING.xs,
    overflow: 'hidden',
  },
  dropdownScroll: { maxHeight: 180 },
  searchInput: {
    backgroundColor: COLORS.surface,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm,
    color: COLORS.text,
    fontSize: FONT.sizes.md,
  },
  dropdownItem: {
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dropdownItemSelected: { backgroundColor: COLORS.accentDim },
  dropdownItemText: { color: COLORS.text, fontSize: FONT.sizes.md },
  dropdownItemTextSelected: { color: COLORS.accent, ...FONT.semibold },
  dropdownEmpty: {
    color: COLORS.text3,
    fontSize: FONT.sizes.sm,
    textAlign: 'center',
    paddingVertical: SPACING.md,
  },
  dateText: { color: COLORS.text, fontSize: FONT.sizes.md },
  datePlaceholder: { color: COLORS.text3, fontSize: FONT.sizes.md },
  captureRow: { flexDirection: 'row', gap: 12, marginBottom: SPACING.sm },
  captureBtn: { flex: 1, alignItems: 'center', gap: 8 },
  captureBtnDisabled: { opacity: 0.4 },
  captureBtnIcon: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnText: { color: COLORS.text2, fontSize: FONT.sizes.sm, ...FONT.medium },
  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accent,
    overflow: 'hidden',
    marginTop: SPACING.lg,
    marginBottom: SPACING.lg,
  },
  previewImage: { width: '100%', height: 180, backgroundColor: COLORS.surface2 },
  pdfPlaceholder: {
    width: '100%',
    height: 100,
    backgroundColor: COLORS.surface2,
    justifyContent: 'center',
    alignItems: 'center',
  },
  previewInfo: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    padding: SPACING.md,
  },
  previewName: { color: COLORS.text2, fontSize: FONT.sizes.sm, fontFamily: 'monospace', flex: 1, marginRight: 12 },
  removeBtn: {
    color: COLORS.danger,
    fontSize: FONT.sizes.sm,
    ...FONT.semibold,
    backgroundColor: COLORS.dangerDim,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  statusSection: { marginBottom: SPACING.lg },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.dangerDim,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.lg,
    gap: 8,
  },
  errorText: { color: COLORS.danger, fontSize: FONT.sizes.sm, ...FONT.medium, flex: 1 },
  resultSection: { marginBottom: SPACING.lg },
  matchSection: { marginBottom: SPACING.lg },
  matchCard: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.success,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    gap: SPACING.xs,
  },
  matchCardWarn: { borderColor: COLORS.warn },
  matchHeaderRow: { flexDirection: 'row', alignItems: 'center', gap: 8, marginBottom: SPACING.xs },
  matchTitle: { color: COLORS.text, fontSize: FONT.sizes.lg, ...FONT.bold, flex: 1 },
  matchBody: { color: COLORS.text2, fontSize: FONT.sizes.md, lineHeight: 20 },
  matchFieldsContainer: { gap: SPACING.md, marginTop: SPACING.xs },
  matchFieldGroup: { gap: SPACING.xs },
  fieldLabel: { color: COLORS.text2, fontSize: FONT.sizes.sm, ...FONT.medium },
  fieldInput: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    color: COLORS.text,
    fontSize: FONT.sizes.md,
  },
  readOnlyField: {
    backgroundColor: COLORS.surface2,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  readOnlyText: { color: COLORS.text2, fontSize: FONT.sizes.md },
  submitBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: { color: COLORS.black, fontSize: FONT.sizes.md, ...FONT.bold },
  submitBtnDisabled: { opacity: 0.5 },
  extraSection: { marginBottom: SPACING.lg },
  extraPhotoRow: { marginBottom: SPACING.sm },
  extraThumb: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.md,
    marginRight: 10,
    overflow: 'hidden',
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  extraThumbImage: { width: '100%', height: '100%' },
  extraThumbOverlay: {
    position: 'absolute',
    top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: 'rgba(0,0,0,0.4)',
    justifyContent: 'center',
    alignItems: 'center',
  },
  extraThumbRemove: {
    position: 'absolute',
    top: 2,
    right: 2,
    backgroundColor: COLORS.surface,
    borderRadius: 9,
  },
  addPhotoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.accent,
    borderStyle: 'dashed',
    borderRadius: RADIUS.md,
    paddingVertical: 10,
  },
  addPhotoBtnText: { color: COLORS.accent, fontSize: FONT.sizes.sm, ...FONT.semibold },

  // ---- Create-new-bill form ----
  orDivider: { flexDirection: 'row', alignItems: 'center', gap: 10, marginVertical: SPACING.md },
  orLine: { flex: 1, height: 1, backgroundColor: COLORS.border },
  orText: { color: COLORS.text3, fontSize: FONT.sizes.xs, ...FONT.semibold },
  createToggleBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 6,
    borderWidth: 1,
    borderColor: COLORS.accent,
    borderStyle: 'dashed',
    borderRadius: RADIUS.md,
    paddingVertical: 12,
  },
  createToggleText: { color: COLORS.accent, fontSize: FONT.sizes.md, ...FONT.semibold },
  createForm: { gap: SPACING.sm, marginTop: SPACING.xs },
  createSummary: {
    backgroundColor: COLORS.surface2,
    borderRadius: RADIUS.md,
    padding: SPACING.md,
    gap: 4,
    marginBottom: SPACING.xs,
  },
  createSummaryRow: { color: COLORS.text2, fontSize: FONT.sizes.sm },
  createSummaryVal: { color: COLORS.text, ...FONT.semibold },
  suggestHint: { color: COLORS.text3, fontSize: FONT.sizes.xs, marginTop: SPACING.xs },
  altRow: { flexDirection: 'row', flexWrap: 'wrap', gap: 8, marginTop: SPACING.xs },
  altChip: {
    paddingHorizontal: 12, paddingVertical: 7, borderRadius: RADIUS.md,
    borderWidth: 1, borderColor: COLORS.border, backgroundColor: COLORS.surface, maxWidth: '100%',
  },
  altChipActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentDim },
  altChipText: { color: COLORS.text2, fontSize: FONT.sizes.xs, ...FONT.medium },
  altChipTextActive: { color: COLORS.accent, ...FONT.semibold },
  gstRow: { flexDirection: 'row', gap: 8, flexWrap: 'wrap' },
  gstChip: {
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    backgroundColor: COLORS.surface,
  },
  gstChipActive: { borderColor: COLORS.accent, backgroundColor: COLORS.accentDim },
  gstChipText: { color: COLORS.text2, fontSize: FONT.sizes.sm, ...FONT.medium },
  gstChipTextActive: { color: COLORS.accent, ...FONT.semibold },
  totalRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    backgroundColor: COLORS.surface2,
    borderRadius: RADIUS.md,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    marginTop: SPACING.xs,
  },
  totalLabel: { color: COLORS.text2, fontSize: FONT.sizes.sm, ...FONT.medium },
  totalValue: { color: COLORS.text, fontSize: FONT.sizes.lg, ...FONT.bold },
  linesBox: {
    backgroundColor: COLORS.surface2,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    paddingHorizontal: SPACING.md,
    paddingVertical: SPACING.xs,
    marginTop: SPACING.xs,
  },
  lineRow: { paddingVertical: SPACING.sm },
  lineRowDivider: { borderTopWidth: 1, borderTopColor: COLORS.border },
  lineDesc: { color: COLORS.text, fontSize: FONT.sizes.sm, ...FONT.semibold },
  lineMetaRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginTop: 2,
  },
  lineMeta: { color: COLORS.text2, fontSize: FONT.sizes.xs, flex: 1, marginRight: SPACING.sm },
  lineAmt: { color: COLORS.text, fontSize: FONT.sizes.sm, ...FONT.semibold },
  totalSub: { color: COLORS.text2, fontSize: FONT.sizes.md, ...FONT.semibold },
  qtyRateRow: { flexDirection: 'row', gap: 12 },
  qtyRateCol: { flex: 1 },
  createBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginTop: SPACING.sm,
  },
  createCancel: { alignItems: 'center', paddingVertical: SPACING.sm },
  createCancelText: { color: COLORS.text3, fontSize: FONT.sizes.sm },
});
