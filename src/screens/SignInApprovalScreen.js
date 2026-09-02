// =============================================================
// "Are you trying to sign in?" — number-match approval screen.
// Opened by a signin_approval push (see pushService). Shows the 3
// candidate numbers; the user taps the one displayed on the web
// login page. Tapping submits to /2fa/respond; the web page then
// flips to Approved on its own.
// =============================================================
import React, { useState } from 'react';
import {
  View, Text, TouchableOpacity, StyleSheet, ActivityIndicator, Alert, ScrollView,
} from 'react-native';
import { COLORS } from '../utils/constants';
import { respondToChallenge } from '../services/pushService';

function formatTime(ts) {
  const n = parseInt(ts, 10);
  if (!n) return 'Just now';
  try { return new Date(n).toLocaleString(); } catch (e) { return 'Just now'; }
}

export default function SignInApprovalScreen({ route, navigation }) {
  const { challengeId, options = [], ip = '', userName = '', ts = '' } = route.params || {};
  const [busy, setBusy] = useState(false);
  const [result, setResult] = useState(null); // 'approved' | 'denied' | 'error'

  const submit = async (selected) => {
    if (busy || result) return;
    setBusy(true);
    try {
      const r = await respondToChallenge(challengeId, selected);
      if (r && r.ok && r.approved) setResult('approved');
      else if (r && (r.status === 'expired' || r.error === 'expired')) setResult('expired');
      else setResult('denied');
    } catch (e) {
      setResult('error');
      Alert.alert('Network error', 'Could not reach the server. Please try again.');
    } finally {
      setBusy(false);
    }
  };

  const deny = () => submit(-1); // any non-matching value → server marks denied

  if (result) {
    const ok = result === 'approved';
    return (
      <View style={[styles.container, styles.center]}>
        <View style={[styles.resultIcon, { backgroundColor: ok ? '#DCFCE7' : '#FEE2E2' }]}>
          <Text style={{ fontSize: 44 }}>{ok ? '✅' : '🚫'}</Text>
        </View>
        <Text style={styles.resultTitle}>
          {ok ? 'Sign-in approved' : result === 'expired' ? 'Request expired' : 'Sign-in denied'}
        </Text>
        <Text style={styles.resultSub}>
          {ok
            ? 'You can return to your computer — you are now signed in.'
            : result === 'expired'
            ? 'The request timed out. Start the sign-in again on your computer.'
            : 'No access was granted. If this wasn’t you, your password may be compromised — change it.'}
        </Text>
        <TouchableOpacity style={styles.doneBtn} onPress={() => navigation.goBack()}>
          <Text style={styles.doneBtnTxt}>Done</Text>
        </TouchableOpacity>
      </View>
    );
  }

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <View style={styles.lock}><Text style={{ fontSize: 30 }}>🔒</Text></View>
      <Text style={styles.title}>Are you trying to sign in?</Text>
      {!!userName && <Text style={styles.account}>{userName}</Text>}

      <View style={styles.infoCard}>
        <Row label="Where" value={ip ? `IP ${ip}` : 'Web sign-in'} />
        <Row label="Time" value={formatTime(ts)} />
      </View>

      <Text style={styles.prompt}>Tap the number shown on your other device</Text>

      <View style={styles.numbersRow}>
        {options.map((n, i) => (
          <TouchableOpacity
            key={i}
            style={styles.numCircle}
            activeOpacity={0.7}
            disabled={busy}
            onPress={() => submit(n)}
          >
            <Text style={styles.numTxt}>{n}</Text>
          </TouchableOpacity>
        ))}
      </View>

      {busy && <ActivityIndicator size="large" color={COLORS.primary} style={{ marginTop: 8 }} />}

      <TouchableOpacity style={styles.denyBtn} onPress={deny} disabled={busy}>
        <Text style={styles.denyTxt}>No, it’s not me</Text>
      </TouchableOpacity>
      <Text style={styles.hint}>
        If you didn’t start this sign-in, tap “No, it’s not me” and change your password.
      </Text>
    </ScrollView>
  );
}

function Row({ label, value }) {
  return (
    <View style={styles.row}>
      <Text style={styles.rowLabel}>{label}</Text>
      <Text style={styles.rowValue}>{value}</Text>
    </View>
  );
}

const styles = StyleSheet.create({
  container: { flexGrow: 1, backgroundColor: COLORS.white, padding: 24, alignItems: 'center' },
  center: { justifyContent: 'center' },
  lock: {
    width: 64, height: 64, borderRadius: 20, backgroundColor: '#EEF2FF',
    alignItems: 'center', justifyContent: 'center', marginTop: 24, marginBottom: 16,
  },
  title: { fontSize: 22, fontWeight: '700', color: COLORS.darkGray, textAlign: 'center' },
  account: { fontSize: 14, color: COLORS.gray, marginTop: 6 },
  infoCard: {
    width: '100%', backgroundColor: COLORS.veryLightGray, borderRadius: 14,
    padding: 14, marginTop: 22, borderWidth: 1, borderColor: COLORS.lightGray,
  },
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingVertical: 6 },
  rowLabel: { color: COLORS.gray, fontSize: 13 },
  rowValue: { color: COLORS.darkGray, fontSize: 13, fontWeight: '600', flexShrink: 1, textAlign: 'right' },
  prompt: { marginTop: 28, fontSize: 15, color: COLORS.darkGray, textAlign: 'center', fontWeight: '600' },
  numbersRow: { flexDirection: 'row', justifyContent: 'center', marginTop: 22, gap: 18 },
  numCircle: {
    width: 84, height: 84, borderRadius: 42, borderWidth: 2, borderColor: COLORS.primary,
    alignItems: 'center', justifyContent: 'center', backgroundColor: '#EEF2FF',
  },
  numTxt: { fontSize: 30, fontWeight: '800', color: COLORS.primary },
  denyBtn: { marginTop: 34, paddingVertical: 12, paddingHorizontal: 22 },
  denyTxt: { color: COLORS.danger, fontSize: 15, fontWeight: '700' },
  hint: { color: COLORS.gray, fontSize: 12, textAlign: 'center', marginTop: 4, lineHeight: 18 },
  resultIcon: {
    width: 96, height: 96, borderRadius: 48, alignItems: 'center', justifyContent: 'center', marginBottom: 20,
  },
  resultTitle: { fontSize: 22, fontWeight: '700', color: COLORS.darkGray, textAlign: 'center' },
  resultSub: { fontSize: 14, color: COLORS.gray, textAlign: 'center', marginTop: 10, lineHeight: 20, paddingHorizontal: 10 },
  doneBtn: {
    marginTop: 30, backgroundColor: COLORS.primary, borderRadius: 12,
    paddingVertical: 14, paddingHorizontal: 50,
  },
  doneBtnTxt: { color: COLORS.white, fontWeight: '700', fontSize: 16 },
});
