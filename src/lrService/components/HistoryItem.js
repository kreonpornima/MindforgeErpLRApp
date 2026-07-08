import React from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, FONT, RADIUS, SPACING } from '../theme';

export default function HistoryItem({ item, onPress }) {
  const status = (item.status || '').toUpperCase();
  const lr = item.extracted_data?.lr_number || '';

  const iconName =
    status === 'DONE' ? 'checkmark-circle' :
    status === 'FAILED' ? 'close-circle' : 'time';

  const iconColor =
    status === 'DONE' ? COLORS.success :
    status === 'FAILED' ? COLORS.danger : COLORS.warn;

  const iconBg =
    status === 'DONE' ? COLORS.successDim :
    status === 'FAILED' ? COLORS.dangerDim : COLORS.warnDim;

  const statusColor =
    status === 'DONE' ? COLORS.success :
    status === 'FAILED' ? COLORS.danger : COLORS.warn;

  const statusBg =
    status === 'DONE' ? COLORS.successDim :
    status === 'FAILED' ? COLORS.dangerDim : COLORS.warnDim;

  return (
    <TouchableOpacity
      style={styles.container}
      onPress={() => onPress && onPress(item)}
      activeOpacity={0.7}
    >
      <View style={[styles.icon, { backgroundColor: iconBg }]}>
        <Ionicons name={iconName} size={18} color={iconColor} />
      </View>

      <View style={styles.body}>
        <Text style={styles.name} numberOfLines={1}>{item.file_name}</Text>
        <Text style={styles.meta} numberOfLines={1}>
          {lr ? `LR: ${lr}` : item.created_at || ''}
        </Text>
      </View>

      <View style={[styles.statusBadge, { backgroundColor: statusBg }]}>
        <Text style={[styles.statusText, { color: statusColor }]}>{status}</Text>
      </View>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flexDirection: 'row',
    alignItems: 'center',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    padding: 14,
    marginBottom: SPACING.sm,
    gap: 12,
  },
  icon: {
    width: 38,
    height: 38,
    borderRadius: 10,
    justifyContent: 'center',
    alignItems: 'center',
  },
  body: {
    flex: 1,
    minWidth: 0,
  },
  name: {
    color: COLORS.text,
    fontSize: FONT.sizes.md,
    ...FONT.semibold,
  },
  meta: {
    color: COLORS.text2,
    fontSize: FONT.sizes.xs,
    fontFamily: 'monospace',
    marginTop: 2,
  },
  statusBadge: {
    paddingHorizontal: 8,
    paddingVertical: 3,
    borderRadius: 6,
  },
  statusText: {
    fontSize: FONT.sizes.xs,
    ...FONT.bold,
  },
});
