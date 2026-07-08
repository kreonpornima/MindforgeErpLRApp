import React, { useEffect, useState } from 'react';
import {
  View,
  Text,
  StyleSheet,
  ActivityIndicator,
  TouchableOpacity,
  Alert,
  Platform,
} from 'react-native';
import Pdf from 'react-native-pdf';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import RNFS from 'react-native-fs';
import Share from 'react-native-share';
import { COLORS, SIZES, FONTS } from '../utils/constants';
import { buildDefaultPdfUrl } from '../config/api';

const PdfReportScreen = ({ navigation, route }) => {
  const [status, setStatus] = useState('loading'); // 'loading' | 'ready' | 'error'
  const [errorMsg, setErrorMsg] = useState('');
  const [pdfPath, setPdfPath] = useState(null);

  useEffect(() => {
    fetchAndSavePdf();
  }, []);

  const fetchAndSavePdf = async () => {
    try {
      setStatus('loading');
      setErrorMsg('');
      setPdfPath(null);

      const PDF_API_URL = route?.params?.pdfUrl || await buildDefaultPdfUrl();

      const response = await fetch(PDF_API_URL, {
        method: 'GET',
        headers: { 'Content-Type': 'application/json' },
      });

      if (!response.ok) {
        throw new Error(`HTTP error! status: ${response.status}`);
      }

      const json = await response.json();
      const base64Pdf = json?.data?.pdf;
      if (!base64Pdf) {
        throw new Error('PDF data not found in response');
      }

      const filePath = `${RNFS.CachesDirectoryPath}/report_${Date.now()}.pdf`;
      await RNFS.writeFile(filePath, base64Pdf, 'base64');

      setPdfPath(filePath);
      setStatus('ready');
    } catch (err) {
      console.error('PdfReportScreen error:', err);
      setErrorMsg(err.message || 'Failed to load report');
      setStatus('error');
    }
  };

  const sharePdf = async () => {
    if (!pdfPath) return;
    try {
      await Share.open({
        url: `file://${pdfPath}`,
        type: 'application/pdf',
        title: 'Report',
        failOnCancel: false,
      });
    } catch (err) {
      Alert.alert('Error', 'Could not share the PDF. Please try again.');
    }
  };

  const renderBody = () => {
    if (status === 'loading') {
      return (
        <View style={styles.centerBox}>
          <ActivityIndicator size="large" color={COLORS.primary} />
          <Text style={styles.statusText}>Fetching report…</Text>
        </View>
      );
    }

    if (status === 'error') {
      return (
        <View style={styles.centerBox}>
          <Icon name="alert-circle-outline" size={56} color={COLORS.secondary} />
          <Text style={styles.errorTitle}>Failed to load report</Text>
          <Text style={styles.errorMsg}>{errorMsg}</Text>
          <TouchableOpacity style={styles.retryBtn} onPress={fetchAndSavePdf}>
            <Icon name="refresh" size={18} color={COLORS.white} />
            <Text style={styles.retryBtnText}>Retry</Text>
          </TouchableOpacity>
        </View>
      );
    }

    // status === 'ready'
    return (
      <View style={styles.pdfContainer}>
        <Pdf
          source={{ uri: `file://${pdfPath}`, cache: false }}
          style={styles.pdf}
          onError={err => {
            console.error('PDF render error:', err);
            setErrorMsg('Could not render PDF');
            setStatus('error');
          }}
          trustAllCerts={Platform.OS === 'android'}
        />

        {/* Share FAB */}
        <TouchableOpacity style={styles.shareFab} onPress={sharePdf} activeOpacity={0.85}>
          <Icon name="share-variant" size={24} color={COLORS.white} />
        </TouchableOpacity>
      </View>
    );
  };

  return (
    <View style={styles.safeArea}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity style={styles.backBtn} onPress={() => navigation.goBack()}>
          <Icon name="arrow-left" size={24} color={COLORS.white} />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>PDF Report</Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Body */}
      <View style={styles.body}>{renderBody()}</View>
    </View>
  );
};

const styles = StyleSheet.create({
  safeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
    paddingTop: Platform.OS === 'android' ? 30 : 44,
  },
  header: {
    backgroundColor: COLORS.primary,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.medium,
    paddingVertical: SIZES.medium,
  },
  backBtn: {
    width: 40,
    height: 40,
    justifyContent: 'center',
    alignItems: 'center',
  },
  headerTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  body: {
    flex: 1,
    backgroundColor: '#F8F9FB',
    borderTopLeftRadius: 24,
    borderTopRightRadius: 24,
    overflow: 'hidden',
  },
  centerBox: {
    flex: 1,
    justifyContent: 'center',
    alignItems: 'center',
    paddingHorizontal: SIZES.extraLarge * 1.5,
  },
  statusText: {
    marginTop: SIZES.medium,
    fontSize: SIZES.medium,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
  },
  errorTitle: {
    marginTop: SIZES.medium,
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.darkGray,
  },
  errorMsg: {
    marginTop: SIZES.base,
    fontSize: SIZES.small,
    fontFamily: FONTS.regular,
    color: COLORS.gray,
    textAlign: 'center',
  },
  retryBtn: {
    marginTop: SIZES.extraLarge,
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.primary,
    paddingHorizontal: SIZES.extraLarge,
    paddingVertical: SIZES.medium,
    borderRadius: 12,
    gap: 8,
  },
  retryBtnText: {
    fontSize: SIZES.medium,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  // PDF viewer
  pdfContainer: {
    flex: 1,
  },
  pdf: {
    flex: 1,
    width: '100%',
    backgroundColor: '#F8F9FB',
  },
  // Share FAB
  shareFab: {
    position: 'absolute',
    bottom: 28,
    right: 24,
    width: 56,
    height: 56,
    borderRadius: 28,
    backgroundColor: COLORS.primary,
    justifyContent: 'center',
    alignItems: 'center',
    shadowColor: '#000',
    shadowOffset: { width: 0, height: 4 },
    shadowOpacity: 0.3,
    shadowRadius: 6,
    elevation: 8,
  },
});

export default PdfReportScreen;
