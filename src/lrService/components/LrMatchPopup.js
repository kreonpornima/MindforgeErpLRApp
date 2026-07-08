import React from 'react';
import {
  Modal,
  View,
  Text,
  TouchableOpacity,
  StyleSheet,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, FONT, RADIUS, SPACING } from '../theme';

/**
 * Duplicate-LR decision popups, driven by client_data.lr_match_status:
 *   A  same_lr_saved          → block save, allow open
 *   B  different_lr_saved      → warn, require a decision
 *   C  saved_but_scan_missing  → info, ask user to verify
 *
 * Props: visible, status, cd, onOpenExisting, onDiscard, onKeepExisting,
 *        onReplaceScanned, onCancel
 */
export default function LrMatchPopup({
  visible,
  status,
  cd,
  onOpenExisting,
  onDiscard,
  onKeepExisting,
  onReplaceScanned,
  onCancel,
}) {
  const isPopup =
    status === 'same_lr_saved' ||
    status === 'different_lr_saved' ||
    status === 'saved_but_scan_missing';

  if (!isPopup) return null;

  const data = cd || {};
  const existing = data.existing_lr_no || '—';
  const scanned = data.scanned_lr_no || '—';

  let icon = 'checkmark-circle';
  let iconColor = COLORS.success;
  let title = 'Already saved';
  if (status === 'different_lr_saved') {
    icon = 'warning';
    iconColor = COLORS.warn;
    title = 'LR number mismatch';
  } else if (status === 'saved_but_scan_missing') {
    icon = 'information-circle';
    iconColor = COLORS.accent;
    title = 'LR already on file';
  }

  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onCancel}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Ionicons name={icon} size={24} color={iconColor} />
            <Text style={styles.title}>{title}</Text>
          </View>

          {/* Body */}
          {status === 'same_lr_saved' && (
            <Text style={styles.body}>
              LR <Text style={styles.strong}>{existing}</Text>
              {data.existing_lr_date ? ` dated ${data.existing_lr_date}` : ''} is
              already attached to invoice{' '}
              <Text style={styles.strong}>{data.invoice_number || '—'}</Text>
              {data.party_name ? ` for party ${data.party_name}` : ''}.{'\n'}
              You scanned the same LR again — nothing new to save.
            </Text>
          )}

          {status === 'different_lr_saved' && (
            <Text style={styles.body}>
              Invoice{' '}
              <Text style={styles.strong}>{data.invoice_number || '—'}</Text>
              {data.party_name ? ` (${data.party_name})` : ''} is currently saved
              with LR <Text style={styles.strong}>{existing}</Text>
              {data.existing_lr_date ? ` dated ${data.existing_lr_date}` : ''}.
              {'\n'}But the LR you just scanned shows{' '}
              <Text style={styles.strong}>{scanned}</Text> — a different number.
              {'\n\n'}What do you want to do?
            </Text>
          )}

          {status === 'saved_but_scan_missing' && (
            <Text style={styles.body}>
              Invoice{' '}
              <Text style={styles.strong}>{data.invoice_number || '—'}</Text>{' '}
              already has LR <Text style={styles.strong}>{existing}</Text> saved.
              {'\n'}The scan didn't capture an LR number for verification.
            </Text>
          )}

          {/* Actions */}
          <View style={styles.actions}>
            {status === 'different_lr_saved' ? (
              <>
                {/* Default focus: Open existing LR (verify before deciding) */}
                <Btn
                  label="Open existing LR"
                  variant="primary"
                  onPress={onOpenExisting}
                />
                <Btn
                  label={`Keep existing (${existing})`}
                  variant="secondary"
                  onPress={onKeepExisting}
                />
                <Btn
                  label={`Replace with scanned (${scanned})`}
                  variant="warn"
                  onPress={onReplaceScanned}
                />
                <Btn label="Cancel" variant="ghost" onPress={onCancel} />
              </>
            ) : (
              <>
                <Btn
                  label="Open existing LR"
                  variant="primary"
                  onPress={onOpenExisting}
                />
                <Btn
                  label="Discard scan"
                  variant="secondary"
                  onPress={onDiscard}
                />
              </>
            )}
          </View>
        </View>
      </View>
    </Modal>
  );
}

function Btn({ label, variant, onPress }) {
  const map = {
    primary: [styles.btnPrimary, styles.btnPrimaryText],
    secondary: [styles.btnSecondary, styles.btnSecondaryText],
    warn: [styles.btnWarn, styles.btnWarnText],
    ghost: [styles.btnGhost, styles.btnGhostText],
  };
  const [boxStyle, textStyle] = map[variant] || map.secondary;
  return (
    <TouchableOpacity
      style={[styles.btn, boxStyle]}
      onPress={onPress}
      activeOpacity={0.8}
    >
      <Text style={[styles.btnText, textStyle]}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  backdrop: {
    flex: 1,
    backgroundColor: 'rgba(0,0,0,0.6)',
    justifyContent: 'center',
    padding: SPACING.xl,
  },
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: SPACING.md,
  },
  headerRow: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 10,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT.sizes.xl,
    ...FONT.bold,
    flex: 1,
  },
  body: {
    color: COLORS.text2,
    fontSize: FONT.sizes.md,
    lineHeight: 21,
  },
  strong: {
    color: COLORS.text,
    ...FONT.bold,
  },
  actions: {
    gap: 10,
    marginTop: SPACING.xs,
  },
  btn: {
    paddingVertical: 13,
    paddingHorizontal: SPACING.md,
    borderRadius: RADIUS.md,
    alignItems: 'center',
    justifyContent: 'center',
  },
  btnText: {
    fontSize: FONT.sizes.md,
    ...FONT.bold,
  },
  btnPrimary: {
    backgroundColor: COLORS.accent,
  },
  btnPrimaryText: {
    color: COLORS.black,
  },
  btnSecondary: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  btnSecondaryText: {
    color: COLORS.text,
  },
  btnWarn: {
    backgroundColor: COLORS.warnDim,
    borderWidth: 1,
    borderColor: COLORS.warn,
  },
  btnWarnText: {
    color: COLORS.warn,
  },
  btnGhost: {
    backgroundColor: 'transparent',
  },
  btnGhostText: {
    color: COLORS.text3,
    ...FONT.semibold,
  },
});
