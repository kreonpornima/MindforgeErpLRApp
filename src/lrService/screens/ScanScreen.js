import React, { useState, useEffect, useCallback, useRef } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  Image,
  ScrollView,
  StyleSheet,
  Alert,
  ActivityIndicator,
  RefreshControl,
  Platform,
  PermissionsAndroid,
  TextInput,
} from 'react-native';
import DatePicker from 'react-native-date-picker';
import { launchCamera, launchImageLibrary } from 'react-native-image-picker';
import { pick, types, isCancel } from '@react-native-documents/picker';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, FONT, RADIUS, SPACING } from '../theme';
import { uploadFile, getHistory, pollUntilDone } from '../services/api';
import { lrService } from '../../services/lrService';
import StatusBadge from '../components/StatusBadge';
import ResultCard from '../components/ResultCard';
import HistoryItem from '../components/HistoryItem';
import CropAdjustModal from '../components/CropAdjustModal';
import LrMatchPopup from '../components/LrMatchPopup';
import ValidationPopup from '../components/ValidationPopup';

export default function ScanScreen({
  templateId = null,
  templateName = 'Document',
}) {
  // State
  const [file, setFile] = useState(null);
  const [history, setHistory] = useState([]);
  const [refreshing, setRefreshing] = useState(false);

  // Crop & Adjust step (shown after capture/pick, before upload)
  const [cropSource, setCropSource] = useState(null);
  const [showCrop, setShowCrop] = useState(false);

  // Duplicate-LR decision tree (client_data.lr_match_status):
  //   fresh | same_lr_saved | different_lr_saved | saved_but_scan_missing
  const [lrMatchStatus, setLrMatchStatus] = useState(null);
  const [lrMatchData, setLrMatchData] = useState(null);
  const [showLrPopup, setShowLrPopup] = useState(false);
  // Themed scan-time validation popup (replaces the plain native Alert). null = hidden.
  const [validation, setValidation] = useState(null);
  // Set true once the user picks "Replace with scanned" in popup B — unblocks Submit.
  const [replaceWithScanned, setReplaceWithScanned] = useState(false);
  // Queue ids the user has discarded/ignored locally.
  const ignoredQueueRef = useRef(new Set());

  // How the party was matched — always from the invoice (eway_bill | invoice)
  const [partyMatchedVia, setPartyMatchedVia] = useState(null);

  // Party dropdown (Case 36)
  const [party, setParty] = useState(null);
  const [showPartyDropdown, setShowPartyDropdown] = useState(false);
  const [partySearch, setPartySearch] = useState('');
  const [partyList, setPartyList] = useState([]);
  const [partyLoading, setPartyLoading] = useState(false);
  const filteredPartyList = partyList.filter(p =>
    p.label.toLowerCase().includes(partySearch.toLowerCase()),
  );
  const selectedParty = partyList.find(p => String(p.value) === String(party));

  // Invoice dropdown (Case 37)
  const [selectedUniqueId, setSelectedUniqueId] = useState(null);
  const [invoiceNumber, setInvoiceNumber] = useState('');
  const [invoiceSearch, setInvoiceSearch] = useState('');
  const [showInvoiceDropdown, setShowInvoiceDropdown] = useState(false);
  const [invoiceList, setInvoiceList] = useState([]);
  const [invoiceLoading, setInvoiceLoading] = useState(false);
  const filteredInvoiceList = invoiceList.filter(inv =>
    inv.label.toLowerCase().includes(invoiceSearch.toLowerCase()),
  );

  // Invoice detail fields (Case 38)
  const [detailLoading, setDetailLoading] = useState(false);
  const [invoiceDate, setInvoiceDate] = useState('');
  const [transporter, setTransporter] = useState('');
  const [ewayBill, setEwayBill] = useState('');

  // LR fields (editable)
  const [lrNo, setLrNo] = useState('');
  const [lrDate, setLrDate] = useState(new Date());
  const [showDatePicker, setShowDatePicker] = useState(false);

  // Save state
  const [saving, setSaving] = useState(false);

  // Pending extraction fill (applied once invoice list arrives after party set)
  const [pendingFill, setPendingFill] = useState(null);

  // Load party list on mount (Case 36)
  useEffect(() => {
    loadPartyList();
  }, []);

  // Load invoices when party changes (Case 37)
  useEffect(() => {
    if (party) {
      loadInvoiceList(party);
    } else {
      setInvoiceList([]);
      resetInvoiceFields();
    }
  }, [party]);

  // After invoice list (re)loads, apply any pending extraction fill. Also
  // re-runs when pendingFill itself changes — if the resolved party was
  // already selected (e.g. re-scanning for the same party), the [party]
  // effect never re-fires and invoiceList/invoiceLoading never change, so
  // this must not rely solely on those two to notice the new pending fill.
  useEffect(() => {
    if (!pendingFill) return;
    if (invoiceLoading) return; // wait until load actually finishes
    applyExtractionFill(pendingFill);
    setPendingFill(null);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [invoiceList, invoiceLoading, pendingFill]);

  async function loadPartyList() {
    setPartyLoading(true);
    try {
      const res = await lrService.fetchPartyList();
      if (res.success) setPartyList(res.data);
    } catch (e) {
      console.error('Load party error:', e);
    } finally {
      setPartyLoading(false);
    }
  }

  async function loadInvoiceList(partyId) {
    setInvoiceLoading(true);
    try {
      const res = await lrService.fetchInvoiceList(partyId);
      if (res.success) setInvoiceList(res.data);
    } catch (e) {
      console.error('Load invoice error:', e);
    } finally {
      setInvoiceLoading(false);
    }
  }

  async function loadInvoiceDetail(uniqueId) {
    setDetailLoading(true);
    try {
      const res = await lrService.fetchInvoiceDetail(uniqueId);
      if (res.success && res.data) {
        setInvoiceDate(res.data.invDate);
        setTransporter(res.data.transport);
        setEwayBill(res.data.ewayBillNo);
        // Keep the SCANNED LR no/date. Only adopt the invoice's own LR if it
        // already has one attached. For un-LR'd invoices (the normal case here),
        // do NOT overwrite what the user just scanned with a blank value.
        if (res.data.lrNo) {
          setLrNo(res.data.lrNo);
          // Adopt the LR's own saved date too. Safe for the scan flow: every
          // caller awaits this before re-applying the freshly-scanned OCR date,
          // so a live scan still wins. Leaving it on today's date meant picking
          // an already-LR'd invoice showed the wrong LR date.
          if (res.data.lrDate) {
            const d = parseDateString(res.data.lrDate);
            if (d) setLrDate(d);
          }
        }
      }
    } catch (e) {
      console.error('Load invoice detail error:', e);
    } finally {
      setDetailLoading(false);
    }
  }

  function resetInvoiceFields() {
    setSelectedUniqueId(null);
    setInvoiceNumber('');
    setInvoiceDate('');
    setTransporter('');
    setEwayBill('');
    setLrNo('');
    setLrDate(new Date());
  }

  /**
   * Accepts the full extraction response:
   *   { extracted_data, entry, client_data, confidence, processing_time }
   * The PARTY is resolved only from the e-way bill / invoice number → its linked
   * invoice's party (see resolveInvoice). The OCR'd party name is never used.
   * When a party is resolved, the field fill is deferred until invoiceList
   * arrives (see useEffect below).
   */
  // Resolve the invoice (and its LINKED PARTY) from the E-way bill FIRST, then
  // fall back to the Invoice number. The party is ALWAYS taken from the matched
  // invoice — the OCR'd party name is never used.
  async function resolveInvoice({ ewayBillNo, invoiceNo }) {
    try {
      if (ewayBillNo) {
        const r = await lrService.findInvoice({ ewayBillNo, invoiceNo: '' });
        if (r?.success && r.found && r.data?.partyId) return r;
      }
      if (invoiceNo) {
        const r = await lrService.findInvoice({ ewayBillNo: '', invoiceNo });
        if (r?.success && r.found && r.data?.partyId) return r;
      }
    } catch (e) {
      console.warn('findInvoice failed:', e?.message);
    }
    return { success: true, found: false };
  }

  async function fillFormFromExtraction(result) {
    if (!result) return;

    // Legacy callsite may pass extracted_data directly — normalize it
    const fullResult =
      result.extracted_data || result.client_data || result.entry
        ? result
        : { extracted_data: result };

    const cd = fullResult.client_data || {};
    const ext = fullResult.extracted_data || {};

    // Party is resolved ONLY from the E-way bill / Invoice number → its linked
    // party. The OCR'd party name (cd.party_id / fuzzy / gstin) is NOT used.
    const ewayNo = cd.eway_bill_no || ext.eway_bill_no || '';
    const invNo = cd.invoice_number || ext.invoice_number || '';

    const found = await resolveInvoice({ ewayBillNo: ewayNo, invoiceNo: invNo });
    if (found?.success && found.found && found.data?.partyId) {
      const d = found.data;
      setPartyMatchedVia(found.matchedVia || 'invoice');
      resetInvoiceFields();
      // Ensure the matched party's LABEL always shows — inject it (with its DB
      // name) into the list if it isn't already there. Label/value come from the
      // DB-matched invoice's party, never from OCR.
      if (d.partyName) {
        setPartyList(prev =>
          prev.some(p => String(p.value) === String(d.partyId))
            ? prev
            : [{ label: d.partyName, value: d.partyId }, ...prev],
        );
      }
      setParty(d.partyId);
      if (d.partyName) setPartySearch(d.partyName);
      // [party] effect loads invoices; pendingFill effect then selects the
      // resolved invoice directly (by uniqueId — no text matching).
      setPendingFill({ ...fullResult, resolvedInvoice: d });
      return;
    }

    // No invoice match → leave Party for manual selection (never from OCR);
    // still fill the non-party fields from the extraction.
    setPartyMatchedVia(null);
    applyExtractionFill(fullResult);
  }

  async function applyExtractionFill(fullResult) {
    if (!fullResult) return;
    const ext = fullResult.extracted_data || {};
    const entry = fullResult.entry || {};
    const cd = fullResult.client_data || {};
    console.log('[DBG applyExtractionFill]', {
      ext_lr_date: ext.lr_date,
      entry_lr_date: entry.lr_date,
      cd_lr_date: cd.lr_date,
      cd_existing_lr_date: cd.existing_lr_date,
      resolved: !!fullResult.resolvedInvoice,
    });

    // LR number / date come from extraction (the user is *assigning* an LR here).
    // Prefer the freshly scanned LR; fall back to any existing LR on file so the
    // user can review it (e.g. saved_but_scan_missing).
    const lrNumber =
      cd.lr_no ||
      cd.scanned_lr_no ||
      cd.existing_lr_no ||
      entry.lr_number ||
      ext.lr_number;
    // LR DATE = the date printed on the LR document (OCR), e.g. "23/07/2026".
    // The freshly-scanned OCR date (entry/extracted) MUST win over any
    // existing_lr_date already saved on the invoice (last-resort fallback only),
    // otherwise re-scanning an invoice that already has an LR shows the old date.
    const lrDateStr =
      entry.lr_date || ext.lr_date || cd.lr_date || cd.existing_lr_date;

    // Direct path: invoice already resolved from the eway/invoice number — select
    // it by uniqueId (no fragile text matching) and pull its DB detail.
    const resolved = fullResult.resolvedInvoice || null;
    if (resolved) {
      setInvoiceList(prev =>
        prev.some(i => i.value === resolved.uniqueId)
          ? prev
          : [
              {
                label: resolved.invNo,
                value: resolved.uniqueId,
                invId: resolved.invId,
                invNo: resolved.invNo,
                invDate: resolved.invDate,
                transport: resolved.transport,
                ewayBillNo: resolved.ewayBillNo,
                uniqueId: resolved.uniqueId,
              },
              ...prev,
            ],
      );
      setSelectedUniqueId(resolved.uniqueId);
      setInvoiceNumber(String(resolved.invNo || ''));
      await loadInvoiceDetail(resolved.uniqueId);
      if (lrNumber) setLrNo(String(lrNumber));
      // LR Date = the date read from the LR document (OCR). Picker still overrides.
      if (lrDateStr) {
        const d = parseDateString(lrDateStr);
        if (d) setLrDate(d);
      }
      return;
    }

    const invNo = cd.invoice_number || ext.invoice_number || '';
    let invoiceMatched = false;
    if (invNo) {
      // Use the OCR invoice number ONLY as a lookup key — never display it.
      // The shown Invoice No always comes from the matched DB invoice.
      const match = findInvoiceMatch(invoiceList, String(invNo));
      if (match) {
        setSelectedUniqueId(match.value);
        setInvoiceNumber(match.label); // DB invoice no
        // loadInvoiceDetail overwrites date/transport/eway/lr with DB values —
        // wait for it so we can re-apply the extracted LR on top.
        await loadInvoiceDetail(match.value);
        invoiceMatched = true;
      }
    }

    // If no invoice DB match, fill the rest from client_data / entry / extracted
    if (!invoiceMatched) {
      const invDate = cd.invoice_date || ext.invoice_date || ext.eway_bill_date;
      if (invDate) setInvoiceDate(String(invDate));

      const eway = cd.eway_bill_no || ext.eway_bill_no;
      if (eway) setEwayBill(String(eway));

      if (ext.transporter_name) setTransporter(String(ext.transporter_name));
    }

    // Always apply the LR NUMBER + LR DATE from extraction last. LR Date comes
    // from the LR document (OCR); the picker still allows a manual override.
    if (lrNumber) setLrNo(String(lrNumber));
    if (lrDateStr) {
      const d = parseDateString(lrDateStr);
      if (d) setLrDate(d);
    }
  }

  function parseDateString(str) {
    if (!str) return null;
    const s = String(str).trim();

    // DD/MM/YYYY or DD-MM-YYYY
    const dmy = s.match(/^(\d{1,2})[\/\-](\d{1,2})[\/\-](\d{4})$/);
    if (dmy) {
      const d = new Date(
        parseInt(dmy[3]),
        parseInt(dmy[2]) - 1,
        parseInt(dmy[1]),
      );
      if (!isNaN(d.getTime())) return d;
    }

    // YYYY-MM-DD
    const ymd = s.match(/^(\d{4})[\/\-](\d{1,2})[\/\-](\d{1,2})$/);
    if (ymd) {
      const d = new Date(
        parseInt(ymd[1]),
        parseInt(ymd[2]) - 1,
        parseInt(ymd[3]),
      );
      if (!isNaN(d.getTime())) return d;
    }

    // Fallback
    const fallback = new Date(s);
    return isNaN(fallback.getTime()) ? null : fallback;
  }

  function resetForm() {
    setParty(null);
    setPartySearch('');
    setInvoiceList([]);
    setPartyMatchedVia(null);
    resetInvoiceFields();
  }

  function findInvoiceMatch(list, invNo) {
    if (!invNo || !list.length) return null;
    const normalized = invNo.replace(/^0+/, '').toLowerCase().trim();
    // Exact match first
    const exact = list.find(inv => inv.label === invNo || inv.invNo === invNo);
    if (exact) return exact;
    // Normalized match (strip leading zeros, case-insensitive)
    return list.find(inv => {
      const label = (inv.label || '').replace(/^0+/, '').toLowerCase().trim();
      const no = (inv.invNo || '').replace(/^0+/, '').toLowerCase().trim();
      return (
        label === normalized ||
        no === normalized ||
        label.includes(normalized) ||
        normalized.includes(label) ||
        no.includes(normalized) ||
        normalized.includes(no)
      );
    });
  }

  async function handleSave(addMore = false) {
    if (saving) return;
    setSaving(true);
    let uniqueId = selectedUniqueId;

    // If no invoice selected via dropdown, resolve it DIRECTLY from the e-way
    // bill or invoice number — and take the linked party from the matched
    // invoice. No dependence on the OCR party name / no cross-party scan.
    if (!uniqueId && (ewayBill || invoiceNumber)) {
      // Cheap: try the already-loaded list first.
      let match = findInvoiceMatch(invoiceList, invoiceNumber);
      if (match) {
        uniqueId = match.value;
        setSelectedUniqueId(match.value);
        setInvoiceNumber(match.label);
      } else {
        // Prefer the e-way/invoice → linked-party match. If that finds no party,
        // fall back to a plain match just to obtain the invoice (uniqueId).
        let found = await resolveInvoice({
          ewayBillNo: ewayBill,
          invoiceNo: invoiceNumber,
        });
        if (!found?.found) {
          found = await lrService.findInvoice({
            ewayBillNo: ewayBill,
            invoiceNo: invoiceNumber,
          });
        }
        if (found?.success && found.found && found.data) {
          uniqueId = found.data.uniqueId;
          setSelectedUniqueId(found.data.uniqueId);
          setInvoiceNumber(String(found.data.invNo || invoiceNumber));
          if (found.data.partyId) setParty(found.data.partyId);
        }
      }
    }

    if (!uniqueId) {
      setSaving(false);
      Alert.alert(
        'Invoice Not Found',
        'Could not match the invoice number. Please select a party and invoice from the dropdowns.',
      );
      return;
    }
    if (!lrNo.trim()) {
      setSaving(false);
      Alert.alert('Error', 'Please enter LR Number');
      return;
    }

    const formattedDate =
      lrDate.getFullYear() +
      '-' +
      String(lrDate.getMonth() + 1).padStart(2, '0') +
      '-' +
      String(lrDate.getDate()).padStart(2, '0');

    // Save-time duplicate check — covers the manual party+invoice path where the
    // scan-time gate (lr_match_status) never ran. Re-verify the invoice's current
    // LR against the DB; if one exists, confirm before overwriting. (Skipped when
    // the user already approved a replace via the scan-time popup.)
    if (!replaceWithScanned) {
      let existingLr = '';
      try {
        const det = await lrService.fetchInvoiceDetail(uniqueId);
        existingLr = (det?.data?.lrNo || '').trim();
      } catch (e) {
        /* if the check itself fails, fall through to the normal save */
      }
      if (existingLr) {
        setSaving(false);
        Alert.alert(
          'LR Already Exists',
          `This invoice already has LR No: ${existingLr}.\nSaving will overwrite it. Continue?`,
          [
            { text: 'Cancel', style: 'cancel' },
            {
              text: 'Replace',
              style: 'destructive',
              onPress: () => doSaveLR(uniqueId, formattedDate, addMore),
            },
          ],
        );
        return;
      }
    }

    doSaveLR(uniqueId, formattedDate, addMore);
  }

  // Performs the actual LR save (separated so the duplicate-confirm dialog can
  // trigger it after the user approves an overwrite).
  async function doSaveLR(uniqueId, formattedDate, addMore) {
    setSaving(true);
    try {
      const res = await lrService.saveLR({
        uniqueId: uniqueId,
        lrNo: lrNo.trim(),
        lrDate: formattedDate,
        queueId: lrMatchData?.queue_id,
      });

      if (res.success) {
        Alert.alert('Success', 'LR saved successfully');
        if (addMore) {
          // Keep party selected, reset invoice fields for next entry
          resetInvoiceFields();
          loadInvoiceList(party);
        } else {
          resetForm();
        }
      } else {
        Alert.alert('Error', res.message || res.error || 'Failed to save LR');
      }
    } catch (e) {
      Alert.alert('Error', 'Failed to save LR. Please try again.');
    } finally {
      setSaving(false);
    }
  }

  // Extraction state
  const [extracting, setExtracting] = useState(false);
  const [status, setStatus] = useState(null);
  const [elapsed, setElapsed] = useState(0);
  const [result, setResult] = useState(null);
  const [error, setError] = useState(null);

  // History hidden for now
  // useEffect(() => {
  //   loadHistory();
  // }, []);

  async function loadHistory() {
    // History API disabled for now
    // try {
    //   const h = await getHistory(10, null, templateId);
    //   setHistory(h);
    // } catch (e) {
    //   console.warn('Failed to load history:', e.message);
    // }
  }

  const onRefresh = useCallback(async () => {
    setRefreshing(true);
    // await loadHistory();
    setRefreshing(false);
  }, []);

  // ---- File Selection ----

  async function pickFromCamera() {
    if (Platform.OS === 'android') {
      const granted = await PermissionsAndroid.request(
        PermissionsAndroid.PERMISSIONS.CAMERA,
        {
          title: 'Camera Permission',
          message: 'This app needs camera access to scan documents.',
          buttonPositive: 'OK',
        },
      );
      if (granted !== PermissionsAndroid.RESULTS.GRANTED) {
        Alert.alert(
          'Permission Denied',
          'Camera permission is required to scan documents.',
        );
        return;
      }
    }
    launchCamera(
      { mediaType: 'photo', quality: 0.85, includeBase64: false },
      response => {
        if (response.didCancel) return;
        if (response.errorCode) {
          Alert.alert(
            'Camera Error',
            response.errorMessage || 'Could not open camera',
          );
          return;
        }
        const asset = response.assets?.[0];
        if (asset) {
          openCropFor({
            uri: asset.uri,
            name: asset.fileName || `DOC_${Date.now()}.jpg`,
            type: asset.type || 'image/jpeg',
          });
        }
      },
    );
  }

  function pickFromGallery() {
    launchImageLibrary(
      { mediaType: 'photo', quality: 0.85, includeBase64: false },
      response => {
        if (response.didCancel) return;
        if (response.errorCode) {
          Alert.alert(
            'Gallery Error',
            response.errorMessage || 'Could not open gallery',
          );
          return;
        }
        const asset = response.assets?.[0];
        if (asset) {
          openCropFor({
            uri: asset.uri,
            name: asset.fileName || `DOC_${Date.now()}.jpg`,
            type: asset.type || 'image/jpeg',
          });
        }
      },
    );
  }

  async function pickPDF() {
    try {
      const [picked] = await pick({
        type: [types.pdf],
        copyTo: 'cachesDirectory',
      });

      if (picked) {
        setFile({
          uri: picked.fileCopyUri || picked.uri,
          name: picked.name || `DOC_${Date.now()}.pdf`,
          type: picked.type || 'application/pdf',
        });
        clearResults();
      }
    } catch (e) {
      if (isCancel(e)) return;
      console.warn('Document picker error:', e);
    }
  }

  function clearFile() {
    setFile(null);
    clearResults();
  }

  function clearResults() {
    setStatus(null);
    setResult(null);
    setError(null);
    setElapsed(0);
    setLrMatchStatus(null);
    setLrMatchData(null);
    setShowLrPopup(false);
    setReplaceWithScanned(false);
  }

  // Scan-time duplicate check (read-only, general.php case 63): if the same
  // LR No + Transporter already exists, surface it through the SAME "Already
  // saved" popup (no separate "Already Exists" alert).
  // Returns true when the LR is already entered (a match was found or the
  // extraction already flagged one), so callers can suppress a contradictory
  // "Invoice not found" validation.
  async function checkDuplicateAfterScan(extractionResult) {
    const cd = extractionResult?.client_data || {};
    const ext = extractionResult?.extracted_data || {};
    const lrNo = cd.lr_no || cd.scanned_lr_no || ext.lr_number || '';
    const transport = ext.transporter_name || cd.transport || transporter || '';
    if (!lrNo || !transport) return false;
    // If the extraction already flagged a match, its popup is showing — don't
    // double it. Read status from cd (state may not be committed yet).
    const cdStatus =
      cd.lr_match_status || (cd.lr_already_assigned ? 'same_lr_saved' : 'fresh');
    if (cdStatus && cdStatus !== 'fresh') return true;
    const res = await lrService.checkDuplicateLR({
      lrno: String(lrNo),
      transport: String(transport),
    });
    if (res?.dup && res.data) {
      const d = res.data;
      setLrMatchData({
        invoice_number: d.invoice_number,
        existing_lr_no: d.existing_lr_no || lrNo,
        existing_lr_date: d.existing_lr_date,
        party_name: d.party_name,
        scanned_lr_no: String(lrNo),
        // ids so "Open existing LR" can load the party + invoice
        party_id: d.party_id,
        uniqueid: d.uniqueid,
        inv_id: d.inv_id,
        _source: 'dupcheck',
      });
      setLrMatchStatus('same_lr_saved'); // shows "Already saved" + blocks Submit
      setShowLrPopup(true);
      return true;
    }
    return false;
  }

  // ---- Crop & Adjust ----

  // Images go through the Crop & Adjust step before upload; PDFs do not.
  function openCropFor(image) {
    setCropSource(image);
    setShowCrop(true);
  }

  function handleCropCancel() {
    setShowCrop(false);
    setCropSource(null);
  }

  // Confirmed from the crop screen → set the (cropped/rotated) file, then
  // continue straight into the existing upload + extraction flow.
  function handleCropConfirm(finalFile) {
    setShowCrop(false);
    setCropSource(null);
    setFile(finalFile);
    clearResults();
    startExtraction(finalFile);
  }

  // ---- LR match decision tree (client_data.lr_match_status) ----

  /**
   * Maps the extraction response to one of the four cases. Backwards compatible:
   *   - client_data null            → manual pick flow (no popup, submit enabled)
   *   - lr_match_status missing     → fall back to the old lr_already_assigned flag
   */
  function applyLrMatch(cd) {
    setReplaceWithScanned(false);
    if (!cd) {
      setLrMatchStatus(null);
      setLrMatchData(null);
      setShowLrPopup(false);
      return;
    }
    let status = cd.lr_match_status;
    if (!status) {
      status = cd.lr_already_assigned ? 'same_lr_saved' : 'fresh';
    }
    setLrMatchData(cd);
    setLrMatchStatus(status);
    // Auto-open the popup for every non-fresh case (unless already discarded).
    const ignored = cd.queue_id && ignoredQueueRef.current.has(cd.queue_id);
    setShowLrPopup(status !== 'fresh' && !ignored);
  }

  // "Open existing LR" — load the existing LR into the form for editing. (When a
  // dedicated LR Update Entry screen exists, navigate there with
  // party_id={cd.party_id} & entryno={cd.invoice_number} instead.)
  function handleOpenExistingLr() {
    const cd = lrMatchData;
    setShowLrPopup(false);
    if (cd && cd._source === 'dupcheck' && cd.party_id != null && cd.uniqueid != null) {
      // Matched via the LR+Transport check (the scan never resolved the invoice,
      // since the LR'd bill is hidden). Load its Party + Invoice the same way a
      // scan match does — pendingFill selects the invoice by uniqueId after the
      // party's invoice list loads.
      resetInvoiceFields();
      setPartyList(prev =>
        prev.some(p => String(p.value) === String(cd.party_id))
          ? prev
          : [{ label: cd.party_name || String(cd.party_id), value: cd.party_id }, ...prev],
      );
      setParty(cd.party_id);
      if (cd.party_name) setPartySearch(cd.party_name);
      setPendingFill({
        client_data: { lr_no: cd.existing_lr_no, lr_date: cd.existing_lr_date },
        resolvedInvoice: {
          uniqueId: cd.uniqueid,
          invId: cd.inv_id,
          invNo: cd.invoice_number,
        },
      });
    } else if (cd) {
      // mfms-resolved case — party/invoice already filled; just load the LR.
      if (cd.existing_lr_no) setLrNo(String(cd.existing_lr_no));
      // LR Date = the date printed on the LR document (OCR), falling back to the
      // date already saved against the invoice. This branch used to leave the
      // picker on today's date, so opening an already-assigned LR silently
      // replaced the real LR date with today.
      // `result` is the component-level extraction state (set by startExtraction);
      // extractionResult is only in scope inside the extraction/dup-check helpers.
      const ext = result?.extracted_data || {};
      const lrDateStr = ext.lr_date || cd.lr_date || cd.existing_lr_date;
      if (lrDateStr) {
        const d = parseDateString(lrDateStr);
        if (d) setLrDate(d);
      }
    }
    // Now editing the existing record → clear gating so edits can be saved.
    setLrMatchStatus(null);
    setReplaceWithScanned(false);
  }

  // "Discard scan" — ignore this queue item locally and return to capture.
  function handleDiscardScan() {
    if (lrMatchData?.queue_id) {
      ignoredQueueRef.current.add(lrMatchData.queue_id);
    }
    setShowLrPopup(false);
    clearFile();
    resetForm();
  }

  // Popup B — "Keep existing": cancel the save, leave the existing LR untouched.
  function handleKeepExisting() {
    if (lrMatchData?.queue_id) {
      ignoredQueueRef.current.add(lrMatchData.queue_id);
    }
    setShowLrPopup(false);
    setReplaceWithScanned(false);
    // Submit stays disabled (different_lr_saved without an approved replace).
  }

  // Popup B — "Replace with scanned": stage the scanned LR no and unblock Submit.
  function handleReplaceScanned() {
    const cd = lrMatchData;
    setShowLrPopup(false);
    if (cd?.scanned_lr_no) setLrNo(String(cd.scanned_lr_no));
    setReplaceWithScanned(true);
  }

  // Popup B — "Cancel": close without deciding (banner keeps a Review action).
  function handleCancelPopup() {
    setShowLrPopup(false);
  }

  // Submit gating per the decision tree.
  function isSubmitBlocked() {
    switch (lrMatchStatus) {
      case 'same_lr_saved':
      case 'saved_but_scan_missing':
        return true;
      case 'different_lr_saved':
        return !replaceWithScanned;
      default:
        return false; // fresh / null
    }
  }

  // ---- Extraction ----

  async function startExtraction(overrideFile) {
    const activeFile = overrideFile || file;
    if (!activeFile) return;

    const traceId = Math.random().toString(36).slice(2, 8).toUpperCase();
    const t0 = Date.now();

    console.log('╔══════════════════════════════════════════');
    console.log(`║ 🚀 EXTRACT DATA CLICKED  [trace=${traceId}]`);
    console.log('╠──────────────────────────────────────────');
    console.log(`║   file.name   : ${activeFile.name}`);
    console.log(`║   file.type   : ${activeFile.type}`);
    console.log(`║   file.uri    : ${activeFile.uri}`);
    console.log(`║   templateId  : ${templateId}`);
    console.log('╚══════════════════════════════════════════');

    setExtracting(true);
    setStatus('PENDING');
    setResult(null);
    setError(null);
    setElapsed(0);

    try {
      console.log(`[${traceId}] ▶ STEP 1/2  uploadFile() …`);
      const uploadResult = await uploadFile(
        activeFile.uri,
        activeFile.name,
        activeFile.type,
        templateId,
      );
      console.log(
        `[${traceId}] ✅ STEP 1/2  upload OK  queue_id=${uploadResult.queue_id}  (${Date.now() - t0}ms)`,
      );

      setStatus('PROCESSING');

      console.log(`[${traceId}] ▶ STEP 2/2  pollUntilDone(qid=${uploadResult.queue_id}) …`);
      const extractionResult = await pollUntilDone(
        uploadResult.queue_id,
        (s, t) => {
          setStatus(s);
          setElapsed(t);
        },
      );
      console.log(
        `[${traceId}] ✅ STEP 2/2  extraction DONE  (${Date.now() - t0}ms total)`,
      );
      console.log(`[${traceId}]   extracted_data:`, JSON.stringify(extractionResult.extracted_data, null, 2));
      console.log(`[${traceId}]   client_data   :`, JSON.stringify(extractionResult.client_data, null, 2));
      console.log(`[${traceId}]   entry         :`, JSON.stringify(extractionResult.entry, null, 2));
      console.log(`[${traceId}]   confidence    : ${extractionResult.confidence}`);
      console.log(`[${traceId}]   processing_ms : ${extractionResult.processing_time}`);

      setStatus('DONE');
      setResult(extractionResult);

      // Duplicate-LR decision tree (4 cases via client_data.lr_match_status).
      const cd = extractionResult.client_data
        ? {
            ...extractionResult.client_data,
            queue_id:
              extractionResult.client_data.queue_id || uploadResult.queue_id,
          }
        : null;
      applyLrMatch(cd);

      fillFormFromExtraction(extractionResult);
      // Scan-time duplicate check (same LR No + Transporter, general.php case 63).
      // Run it FIRST and await its result: if the LR is already entered against an
      // invoice, that invoice EXISTS, so the "Invoice not found" validation below
      // must be suppressed. (This is the path that fired the contradictory pair —
      // the "Already saved" popup here is separate from the extraction match.)
      const dupFound = await checkDuplicateAfterScan(extractionResult);
      // Validation: the scanned invoice/eway was not found in the ERP (no posted
      // bill). Skip it when the LR is already attached to an invoice — either via
      // the extraction match (non-fresh) OR the duplicate check above — because
      // that proves the invoice exists and the not-found flag is a spurious
      // secondary lookup (e.g. the e-way-bill number treated as an invoice no).
      const effLrStatus =
        cd?.lr_match_status || (cd?.lr_already_assigned ? 'same_lr_saved' : 'fresh');
      if (cd && cd.invoice_not_found && effLrStatus === 'fresh' && !dupFound) {
        const msg =
          cd.validation_message ||
          'This invoice is not created in the system. Please create the invoice first, then scan again.';
        // "No invoice/e-way could be read" is informational (pick manually);
        // anything else is a genuine not-in-system warning.
        const couldNotRead = /could be read/i.test(msg);
        setValidation({
          title: couldNotRead ? 'Select invoice manually' : 'Invoice not found',
          message: msg,
          icon: couldNotRead ? 'information-circle' : 'alert-circle',
          iconColor: couldNotRead ? COLORS.accent : COLORS.warn,
        });
      }
      // loadHistory();
    } catch (e) {
      console.log(`[${traceId}] 💥 EXTRACT FAILED  ${e.message}  (${Date.now() - t0}ms)`);
      setStatus('FAILED');
      setError(e.message);
    } finally {
      setExtracting(false);
    }
  }

  function viewHistoryItem(item) {
    if (item.status === 'DONE' && item.extracted_data) {
      setResult({
        extracted_data: item.extracted_data,
        confidence: item.confidence,
        processing_time: item.processing_time,
      });
      setStatus('DONE');
      setError(null);
      fillFormFromExtraction(item.extracted_data);
    }
  }

  // ---- Render ----

  const submitBlocked = isSubmitBlocked();

  return (
    <ScrollView
      style={styles.screen}
      contentContainerStyle={styles.content}
      refreshControl={
        <RefreshControl
          refreshing={refreshing}
          onRefresh={onRefresh}
          tintColor={COLORS.accent}
          colors={[COLORS.accent]}
        />
      }
    >
      {/* ---- Capture Buttons ---- */}
      <Text style={styles.sectionLabel}>CAPTURE DOCUMENT</Text>
      <View style={styles.captureRow}>
        <TouchableOpacity
          style={styles.captureBtn}
          onPress={pickFromCamera}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.captureBtnIcon,
              { backgroundColor: COLORS.accentDim },
            ]}
          >
            <Ionicons name="camera" size={26} color={COLORS.accent} />
          </View>
          <Text style={styles.captureBtnText}>Camera</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.captureBtn}
          onPress={pickFromGallery}
          activeOpacity={0.7}
        >
          <View
            style={[
              styles.captureBtnIcon,
              { backgroundColor: COLORS.successDim },
            ]}
          >
            <Ionicons name="images" size={26} color={COLORS.success} />
          </View>
          <Text style={styles.captureBtnText}>Gallery</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={styles.captureBtn}
          onPress={pickPDF}
          activeOpacity={0.7}
        >
          <View
            style={[styles.captureBtnIcon, { backgroundColor: COLORS.warnDim }]}
          >
            <Ionicons name="document" size={26} color={COLORS.warn} />
          </View>
          <Text style={styles.captureBtnText}>PDF</Text>
        </TouchableOpacity>
      </View>

      {/* ---- File Preview ---- */}
      {file && (
        <View style={styles.previewCard}>
          {file.type?.startsWith('image/') ? (
            <Image
              source={{ uri: file.uri }}
              style={styles.previewImage}
              resizeMode="contain"
            />
          ) : (
            <View style={styles.pdfPlaceholder}>
              <Ionicons name="document-text" size={40} color={COLORS.text2} />
            </View>
          )}
          <View style={styles.previewInfo}>
            <Text style={styles.previewName} numberOfLines={1}>
              {file.name}
            </Text>
            <View style={styles.previewActions}>
              {file.type?.startsWith('image/') && (
                <TouchableOpacity onPress={() => openCropFor(file)}>
                  <Text style={styles.editBtn}>Crop & Rotate</Text>
                </TouchableOpacity>
              )}
              <TouchableOpacity onPress={clearFile}>
                <Text style={styles.removeBtn}>Remove</Text>
              </TouchableOpacity>
            </View>
          </View>
        </View>
      )}

      {/* ---- Extract Button ---- */}
      {file && (
        <TouchableOpacity
          style={[styles.extractBtn, extracting && styles.extractBtnDisabled]}
          onPress={() => startExtraction()}
          disabled={extracting}
          activeOpacity={0.8}
        >
          {extracting ? (
            <View style={styles.extractBtnInner}>
              <ActivityIndicator size="small" color={COLORS.black} />
              <Text style={styles.extractBtnText}> Processing...</Text>
            </View>
          ) : (
            <View style={styles.extractBtnInner}>
              <Ionicons name="scan" size={20} color={COLORS.black} />
              <Text style={styles.extractBtnText}> Extract Data</Text>
            </View>
          )}
        </TouchableOpacity>
      )}

      {/* ---- Status ---- */}
      {status && status !== 'DONE' && (
        <View style={styles.statusSection}>
          <StatusBadge status={status} elapsed={elapsed} />
        </View>
      )}

      {/* ---- Error ---- */}
      {error && (
        <View style={styles.errorBox}>
          <Ionicons name="alert-circle" size={18} color={COLORS.danger} />
          <ScrollView style={{ flex: 1 }}>
            <Text style={styles.errorText} selectable>
              {error}
            </Text>
          </ScrollView>
        </View>
      )}

      {/* ---- LR Match Banner (non-fresh cases) ---- */}
      {lrMatchStatus && lrMatchStatus !== 'fresh' && (
        <View
          style={[
            styles.dupBanner,
            replaceWithScanned && styles.dupBannerOk,
          ]}
        >
          <View style={styles.dupHeaderRow}>
            <Ionicons
              name={
                lrMatchStatus === 'different_lr_saved'
                  ? 'warning'
                  : lrMatchStatus === 'saved_but_scan_missing'
                  ? 'information-circle'
                  : 'checkmark-circle'
              }
              size={20}
              color={
                lrMatchStatus === 'different_lr_saved'
                  ? COLORS.warn
                  : COLORS.accent
              }
            />
            <Text style={styles.dupTitle}>
              {lrMatchStatus === 'same_lr_saved'
                ? 'Already saved'
                : lrMatchStatus === 'different_lr_saved'
                ? replaceWithScanned
                  ? 'Will replace on submit'
                  : 'LR number mismatch'
                : 'LR already on file'}
            </Text>
          </View>
          <Text style={styles.dupBody}>
            {lrMatchStatus === 'same_lr_saved' &&
              `This LR is already attached to invoice ${
                lrMatchData?.invoice_number || '—'
              }. Nothing new to save.`}
            {lrMatchStatus === 'different_lr_saved' &&
              (replaceWithScanned
                ? `On submit, LR ${lrMatchData?.existing_lr_no} will be replaced with the scanned LR ${lrMatchData?.scanned_lr_no}.`
                : `Invoice ${lrMatchData?.invoice_number} is saved with LR ${lrMatchData?.existing_lr_no}, but the scan shows ${lrMatchData?.scanned_lr_no}.`)}
            {lrMatchStatus === 'saved_but_scan_missing' &&
              `Invoice ${lrMatchData?.invoice_number} already has LR ${lrMatchData?.existing_lr_no}. The scan didn't capture an LR number.`}
          </Text>
          <TouchableOpacity
            style={styles.dupReviewBtn}
            onPress={() => setShowLrPopup(true)}
            activeOpacity={0.8}
          >
            <Text style={styles.dupReviewText}>Review options</Text>
          </TouchableOpacity>
        </View>
      )}

      {/* ---- Result ---- */}
      {status === 'DONE' && result && (
        <View style={styles.resultSection}>
          <ResultCard
            data={result.extracted_data}
            confidence={result.confidence}
            processingTime={result.processing_time}
            templateId={templateId}
          />
        </View>
      )}

      {/* ---- History (hidden for now) ---- */}
      {/* {history.length > 0 && (
        <View style={styles.historySection}>
          <Text style={styles.sectionLabel}>RECENT EXTRACTIONS</Text>
          {history.map(item => (
            <HistoryItem
              key={item.queue_id}
              item={item}
              onPress={viewHistoryItem}
            />
          ))}
        </View>
      )} */}

      {/* ---- LR Fields ---- */}
      <Text style={styles.sectionLabel}>LR DETAILS</Text>
      <View style={styles.fieldsContainer}>
        {/* Party Dropdown */}
        <View style={styles.fieldGroup}>
          <View style={styles.fieldLabelRow}>
            <Text style={styles.fieldLabel}>Party</Text>
            {selectedParty &&
              (partyMatchedVia === 'eway_bill' ||
                partyMatchedVia === 'invoice') && (
                <View style={styles.matchBadgeGstin}>
                  <Ionicons
                    name="checkmark-circle"
                    size={12}
                    color={COLORS.success}
                  />
                  <Text style={styles.matchBadgeGstinText}>
                    {partyMatchedVia === 'eway_bill'
                      ? 'From E-way bill'
                      : 'From invoice'}
                  </Text>
                </View>
              )}
          </View>
          <TouchableOpacity
            style={styles.dropdownInput}
            onPress={() => {
              setShowPartyDropdown(!showPartyDropdown);
              setShowInvoiceDropdown(false);
            }}
            activeOpacity={0.7}
          >
            <Text
              style={selectedParty ? styles.dateText : styles.datePlaceholder}
            >
              {partyLoading
                ? 'Loading...'
                : selectedParty
                ? selectedParty.label
                : 'Select Party'}
            </Text>
            <Ionicons
              name={showPartyDropdown ? 'chevron-up' : 'chevron-down'}
              size={18}
              color={COLORS.text2}
            />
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
                    style={[
                      styles.dropdownItem,
                      party === item.value && styles.dropdownItemSelected,
                    ]}
                    onPress={() => {
                      setParty(item.value);
                      setPartyMatchedVia(null);
                      setShowPartyDropdown(false);
                      setPartySearch('');
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        party === item.value && styles.dropdownItemTextSelected,
                      ]}
                    >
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
        </View>

        {/* Invoice Number (Searchable) */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>Invoice Number</Text>
          <TouchableOpacity
            style={styles.dropdownInput}
            onPress={() => {
              setShowInvoiceDropdown(!showInvoiceDropdown);
              setShowPartyDropdown(false);
            }}
            activeOpacity={0.7}
          >
            <Text
              style={invoiceNumber ? styles.dateText : styles.datePlaceholder}
            >
              {invoiceLoading
                ? 'Loading...'
                : invoiceNumber || 'Select Invoice'}
            </Text>
            <Ionicons name="search" size={18} color={COLORS.text2} />
          </TouchableOpacity>
          {showInvoiceDropdown && (
            <View style={styles.dropdownList}>
              <TextInput
                style={styles.searchInput}
                value={invoiceSearch}
                onChangeText={setInvoiceSearch}
                placeholder="Type to search..."
                placeholderTextColor={COLORS.text3}
                autoFocus
              />
              <ScrollView style={styles.dropdownScroll} nestedScrollEnabled>
                {filteredInvoiceList.map(item => (
                  <TouchableOpacity
                    key={item.value}
                    style={[
                      styles.dropdownItem,
                      selectedUniqueId === item.value &&
                        styles.dropdownItemSelected,
                    ]}
                    onPress={() => {
                      setInvoiceNumber(item.label);
                      setSelectedUniqueId(item.value);
                      setShowInvoiceDropdown(false);
                      setInvoiceSearch('');
                      loadInvoiceDetail(item.value);
                    }}
                  >
                    <Text
                      style={[
                        styles.dropdownItemText,
                        selectedUniqueId === item.value &&
                          styles.dropdownItemTextSelected,
                      ]}
                    >
                      {item.label}
                    </Text>
                  </TouchableOpacity>
                ))}
                {filteredInvoiceList.length === 0 && (
                  <Text style={styles.dropdownEmpty}>No results found</Text>
                )}
              </ScrollView>
            </View>
          )}
        </View>

        {/* LR No */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>LR No</Text>
          <TextInput
            style={styles.fieldInput}
            value={lrNo}
            onChangeText={setLrNo}
            placeholder="Enter LR number"
            placeholderTextColor={COLORS.text3}
          />
        </View>

        {/* LR Date */}
        <View style={styles.fieldGroup}>
          <Text style={styles.fieldLabel}>LR Date</Text>
          <TouchableOpacity
            style={styles.dateInput}
            onPress={() => setShowDatePicker(true)}
            activeOpacity={0.7}
          >
            <Text style={lrDate ? styles.dateText : styles.datePlaceholder}>
              {lrDate
                ? // Format with LOCAL date parts (not toLocaleDateString, which on
                  // Hermes renders in UTC and shows the previous day, e.g. a local
                  // 23/07 appearing as 22/07 in IST). Matches the saved value.
                  `${String(lrDate.getDate()).padStart(2, '0')}/${String(
                    lrDate.getMonth() + 1,
                  ).padStart(2, '0')}/${lrDate.getFullYear()}`
                : 'Select date'}
            </Text>
            <Ionicons name="calendar-outline" size={18} color={COLORS.text2} />
          </TouchableOpacity>
        </View>

        {/* Invoice Date (read-only from API) */}
        {invoiceDate ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Invoice Date</Text>
            <View style={[styles.fieldInput, styles.readOnlyField]}>
              <Text style={styles.readOnlyText}>{invoiceDate}</Text>
            </View>
          </View>
        ) : null}

        {/* Transporter (read-only from API) */}
        {transporter ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Transporter</Text>
            <View style={[styles.fieldInput, styles.readOnlyField]}>
              <Text style={styles.readOnlyText}>{transporter}</Text>
            </View>
          </View>
        ) : null}

        {/* Eway Bill (read-only from API) */}
        {ewayBill ? (
          <View style={styles.fieldGroup}>
            <Text style={styles.fieldLabel}>Eway Bill No</Text>
            <View style={[styles.fieldInput, styles.readOnlyField]}>
              <Text style={styles.readOnlyText}>{ewayBill}</Text>
            </View>
          </View>
        ) : null}

        {/* Loading indicator for detail */}
        {detailLoading && (
          <View style={styles.detailLoadingRow}>
            <ActivityIndicator size="small" color={COLORS.accent} />
            <Text style={styles.detailLoadingText}>
              Loading invoice details...
            </Text>
          </View>
        )}
      </View>

      {/* Date Pickers */}
      <DatePicker
        modal
        open={showDatePicker}
        date={lrDate}
        mode="date"
        onConfirm={date => {
          setShowDatePicker(false);
          setLrDate(date);
        }}
        onCancel={() => setShowDatePicker(false)}
      />

      {/* ---- Submit Buttons ---- */}
      <View style={styles.submitRow}>
        <TouchableOpacity
          style={[
            styles.submitBtn,
            (saving || submitBlocked) && styles.submitBtnDisabled,
          ]}
          onPress={() => handleSave(false)}
          disabled={saving || submitBlocked}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator size="small" color={COLORS.black} />
          ) : (
            <Ionicons name="checkmark-circle" size={20} color={COLORS.black} />
          )}
          <Text style={styles.submitBtnText}>Submit</Text>
        </TouchableOpacity>

        <TouchableOpacity
          style={[
            styles.submitBtn,
            styles.submitAddMoreBtn,
            (saving || submitBlocked) && styles.submitBtnDisabled,
          ]}
          onPress={() => handleSave(true)}
          disabled={saving || submitBlocked}
          activeOpacity={0.8}
        >
          {saving ? (
            <ActivityIndicator size="small" color={COLORS.accent} />
          ) : (
            <Ionicons name="add-circle" size={20} color={COLORS.accent} />
          )}
          <Text style={[styles.submitBtnText, styles.submitAddMoreText]}>
            Submit & Add More
          </Text>
        </TouchableOpacity>
      </View>

      <View style={{ height: 40 }} />

      {/* ---- Crop & Adjust step (images only) ---- */}
      <CropAdjustModal
        visible={showCrop}
        sourceFile={cropSource}
        onCancel={handleCropCancel}
        onConfirm={handleCropConfirm}
      />

      {/* ---- LR match decision popups (A / B / C) ---- */}
      <LrMatchPopup
        visible={showLrPopup}
        status={lrMatchStatus}
        cd={lrMatchData}
        onOpenExisting={handleOpenExistingLr}
        onDiscard={handleDiscardScan}
        onKeepExisting={handleKeepExisting}
        onReplaceScanned={handleReplaceScanned}
        onCancel={handleCancelPopup}
      />

      {/* ---- Themed scan-time validation popup (replaces native Alert) ---- */}
      <ValidationPopup
        visible={!!validation}
        title={validation?.title}
        message={validation?.message}
        icon={validation?.icon}
        iconColor={validation?.iconColor}
        onClose={() => setValidation(null)}
      />
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  content: {
    padding: SPACING.lg,
    paddingTop: SPACING.md,
  },
  sectionLabel: {
    color: COLORS.text2,
    fontSize: FONT.sizes.xs,
    ...FONT.semibold,
    letterSpacing: 1,
    marginBottom: SPACING.md,
    textTransform: 'uppercase',
  },
  fieldsContainer: {
    marginBottom: SPACING.xl,
    gap: SPACING.md,
  },
  fieldGroup: {
    gap: SPACING.xs,
  },
  fieldLabel: {
    color: COLORS.text2,
    fontSize: FONT.sizes.sm,
    ...FONT.medium,
  },
  fieldLabelRow: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
  },
  matchBadgeGstin: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.successDim,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  matchBadgeGstinText: {
    color: COLORS.success,
    fontSize: FONT.sizes.xs,
    ...FONT.semibold,
  },
  matchBadgeFuzzy: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 4,
    backgroundColor: COLORS.warnDim,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
  },
  matchBadgeFuzzyText: {
    color: COLORS.warn,
    fontSize: FONT.sizes.xs,
    ...FONT.semibold,
  },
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
  dateInput: {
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
  dateText: {
    color: COLORS.text,
    fontSize: FONT.sizes.md,
  },
  datePlaceholder: {
    color: COLORS.text3,
    fontSize: FONT.sizes.md,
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
  dropdownScroll: {
    maxHeight: 180,
  },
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
  dropdownItemSelected: {
    backgroundColor: COLORS.accentDim,
  },
  dropdownItemText: {
    color: COLORS.text,
    fontSize: FONT.sizes.md,
  },
  dropdownItemTextSelected: {
    color: COLORS.accent,
    ...FONT.semibold,
  },
  dropdownEmpty: {
    color: COLORS.text3,
    fontSize: FONT.sizes.sm,
    textAlign: 'center',
    paddingVertical: SPACING.md,
  },
  autoFillContainer: {
    position: 'relative',
  },
  autoFillInput: {
    paddingRight: 60,
  },
  autoFillBadge: {
    position: 'absolute',
    right: SPACING.sm,
    top: 0,
    bottom: 0,
    justifyContent: 'center',
  },
  autoFillBadgeText: {
    color: COLORS.accent,
    fontSize: FONT.sizes.xs,
    ...FONT.semibold,
    backgroundColor: COLORS.accentDim,
    paddingHorizontal: 8,
    paddingVertical: 2,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
  captureRow: {
    flexDirection: 'row',
    gap: 12,
    marginBottom: SPACING.xl,
  },
  captureBtn: {
    flex: 1,
    alignItems: 'center',
    gap: 8,
  },
  captureBtnIcon: {
    width: 64,
    height: 64,
    borderRadius: RADIUS.lg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  captureBtnText: {
    color: COLORS.text2,
    fontSize: FONT.sizes.sm,
    ...FONT.medium,
  },
  previewCard: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.accent,
    overflow: 'hidden',
    marginBottom: SPACING.lg,
  },
  previewImage: {
    width: '100%',
    height: 180,
    backgroundColor: COLORS.surface2,
  },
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
  previewName: {
    color: COLORS.text2,
    fontSize: FONT.sizes.sm,
    fontFamily: 'monospace',
    flex: 1,
    marginRight: 12,
  },
  previewActions: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  editBtn: {
    color: COLORS.accent,
    fontSize: FONT.sizes.sm,
    ...FONT.semibold,
    backgroundColor: COLORS.accentDim,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
    overflow: 'hidden',
  },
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
  dupBanner: {
    backgroundColor: COLORS.surface,
    borderWidth: 1,
    borderColor: COLORS.border,
    borderRadius: RADIUS.lg,
    padding: SPACING.lg,
    marginBottom: SPACING.lg,
    gap: SPACING.sm,
  },
  dupBannerOk: {
    borderColor: COLORS.success,
    backgroundColor: COLORS.successDim,
  },
  dupHeaderRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  dupTitle: {
    color: COLORS.text,
    fontSize: FONT.sizes.lg,
    ...FONT.bold,
  },
  dupBody: {
    color: COLORS.text2,
    fontSize: FONT.sizes.md,
    lineHeight: 20,
  },
  dupReviewBtn: {
    alignSelf: 'flex-start',
    marginTop: SPACING.xs,
    backgroundColor: COLORS.accentDim,
    paddingHorizontal: 14,
    paddingVertical: 8,
    borderRadius: RADIUS.md,
  },
  dupReviewText: {
    color: COLORS.accent,
    fontSize: FONT.sizes.sm,
    ...FONT.semibold,
  },
  extractBtn: {
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    paddingVertical: 16,
    alignItems: 'center',
    marginBottom: SPACING.lg,
  },
  extractBtnDisabled: {
    opacity: 0.5,
  },
  extractBtnInner: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  extractBtnText: {
    color: COLORS.black,
    fontSize: FONT.sizes.lg,
    ...FONT.bold,
  },
  statusSection: {
    marginBottom: SPACING.lg,
  },
  errorBox: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.dangerDim,
    padding: SPACING.md,
    borderRadius: RADIUS.md,
    marginBottom: SPACING.lg,
    gap: 8,
  },
  errorText: {
    color: COLORS.danger,
    fontSize: FONT.sizes.sm,
    ...FONT.medium,
    flex: 1,
  },
  resultSection: {
    marginBottom: SPACING.xl,
  },
  historySection: {
    marginTop: SPACING.lg,
  },
  submitRow: {
    flexDirection: 'row',
    gap: 12,
    marginTop: SPACING.xl,
  },
  submitBtn: {
    flex: 1,
    backgroundColor: COLORS.accent,
    borderRadius: RADIUS.lg,
    paddingVertical: 14,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
  },
  submitBtnText: {
    color: COLORS.black,
    fontSize: FONT.sizes.md,
    ...FONT.bold,
  },
  submitAddMoreBtn: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  submitAddMoreText: {
    color: COLORS.accent,
  },
  submitBtnDisabled: {
    opacity: 0.5,
  },
  readOnlyField: {
    backgroundColor: COLORS.surface2,
    borderColor: COLORS.border,
    justifyContent: 'center',
  },
  readOnlyText: {
    color: COLORS.text2,
    fontSize: FONT.sizes.md,
  },
  detailLoadingRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
    paddingVertical: SPACING.sm,
  },
  detailLoadingText: {
    color: COLORS.text3,
    fontSize: FONT.sizes.sm,
  },
});
