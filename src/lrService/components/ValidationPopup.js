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
 * A themed info/validation popup that matches LrMatchPopup's look — used in place
 * of the plain native Alert for scan-time validations (e.g. "no invoice / e-way
 * could be read — select the invoice manually").
 *
 * Props: visible, title, message, icon, iconColor, onClose
 */
export default function ValidationPopup({
  visible,
  title = 'Notice',
  message = '',
  icon = 'information-circle',
  iconColor = COLORS.accent,
  onClose,
}) {
  return (
    <Modal
      visible={visible}
      transparent
      animationType="fade"
      onRequestClose={onClose}
    >
      <View style={styles.backdrop}>
        <View style={styles.card}>
          <View style={styles.headerRow}>
            <Ionicons name={icon} size={24} color={iconColor} />
            <Text style={styles.title}>{title}</Text>
          </View>

          <Text style={styles.body}>{message}</Text>

          <View style={styles.actions}>
            <TouchableOpacity
              style={[styles.btn, styles.btnPrimary]}
              onPress={onClose}
              activeOpacity={0.8}
            >
              <Text style={[styles.btnText, styles.btnPrimaryText]}>OK</Text>
            </TouchableOpacity>
          </View>
        </View>
      </View>
    </Modal>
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
});
