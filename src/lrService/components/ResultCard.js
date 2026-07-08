import React, { useState } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
} from 'react-native';
import {
  COLORS,
  FONT,
  RADIUS,
  SPACING,
  TEMPLATE_PRIORITY_FIELDS,
  LR_PRIORITY_FIELDS,
} from '../theme';

function formatKey(key) {
  return key.replace(/_/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
}

function ConfidenceBadge({ level }) {
  const l = (level || 'medium').toLowerCase();
  const color =
    l === 'high'
      ? COLORS.success
      : l === 'medium'
      ? COLORS.warn
      : COLORS.danger;
  const bgColor =
    l === 'high'
      ? COLORS.successDim
      : l === 'medium'
      ? COLORS.warnDim
      : COLORS.dangerDim;

  return (
    <View style={[styles.badge, { backgroundColor: bgColor }]}>
      <Text style={[styles.badgeText, { color }]}>{l.toUpperCase()}</Text>
    </View>
  );
}

function DataRow({ label, value, highlight }) {
  return (
    <View style={styles.dataRow}>
      <Text style={styles.dataLabel}>{label}</Text>
      <Text style={[styles.dataValue, highlight && styles.dataValueHighlight]}>
        {value !== null && value !== undefined ? String(value) : '—'}
      </Text>
    </View>
  );
}

export default function ResultCard({
  data,
  confidence,
  processingTime,
  templateId,
}) {
  const [showJson, setShowJson] = useState(false);
  const [showData, setShowData] = useState(true);

  console.log('json==', JSON.stringify(data, null, 2));

  if (!data) return null;

  const priorityFields =
    TEMPLATE_PRIORITY_FIELDS[templateId] || LR_PRIORITY_FIELDS;

  const priorityEntries = priorityFields
    .filter(k => data[k] !== undefined && data[k] !== null)
    .map(k => ({ key: k, value: data[k], highlight: true }));

  const otherEntries = Object.keys(data)
    .filter(
      k =>
        !priorityFields.includes(k) &&
        !k.startsWith('_') &&
        data[k] !== null &&
        typeof data[k] !== 'object',
    )
    .map(k => ({ key: k, value: data[k], highlight: false }));

  return (
    <View style={styles.card}>
      {/* Header */}
      <View style={styles.header}>
        <Text style={styles.title}>Extracted Data</Text>
        <View style={styles.headerRight}>
          <ConfidenceBadge level={confidence} />
          <TouchableOpacity
            style={styles.toggleBtn}
            onPress={() => setShowData(!showData)}
            activeOpacity={0.7}
          >
            <Text style={styles.toggleBtnText}>
              {showData ? 'Hide' : 'View'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>

      {processingTime > 0 && (
        <Text style={styles.subtext}>Processed in {processingTime}s</Text>
      )}

      {showData && (
        <>
          {/* Divider */}
          <View style={styles.divider} />

          {/* Priority Fields (highlighted) */}
          {priorityEntries.map(entry => (
            <DataRow
              key={entry.key}
              label={formatKey(entry.key)}
              value={entry.value}
              highlight
            />
          ))}

          {priorityEntries.length > 0 && otherEntries.length > 0 && (
            <View style={styles.divider} />
          )}

          {/* Other Fields */}
          {otherEntries.map(entry => (
            <DataRow
              key={entry.key}
              label={formatKey(entry.key)}
              value={entry.value}
            />
          ))}
        </>
      )}

      {/* JSON Toggle */}
      <TouchableOpacity
        style={styles.jsonToggle}
        onPress={() => setShowJson(!showJson)}
        activeOpacity={0.7}
      >
        <Text style={styles.jsonToggleText}>
          {showJson ? 'Hide JSON' : 'Show Full JSON'}
        </Text>
      </TouchableOpacity>

      {showJson && (
        <ScrollView horizontal style={styles.jsonScroll}>
          <Text style={styles.jsonText} selectable>
            {JSON.stringify(data, null, 2)}
          </Text>
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  card: {
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
  },
  header: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
  },
  headerRight: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: 8,
  },
  toggleBtn: {
    backgroundColor: COLORS.accentDim,
    paddingHorizontal: 12,
    paddingVertical: 4,
    borderRadius: RADIUS.sm,
  },
  toggleBtnText: {
    color: COLORS.accent,
    fontSize: FONT.sizes.xs,
    ...FONT.semibold,
  },
  title: {
    color: COLORS.text,
    fontSize: FONT.sizes.lg,
    ...FONT.bold,
  },
  badge: {
    paddingHorizontal: 10,
    paddingVertical: 3,
    borderRadius: 6,
  },
  badgeText: {
    fontSize: FONT.sizes.xs,
    ...FONT.bold,
    letterSpacing: 0.5,
  },
  subtext: {
    color: COLORS.text3,
    fontSize: FONT.sizes.xs,
    marginTop: 4,
  },
  divider: {
    height: 1,
    backgroundColor: COLORS.border,
    marginVertical: SPACING.md,
  },
  dataRow: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'flex-start',
    paddingVertical: 10,
    borderBottomWidth: 1,
    borderBottomColor: COLORS.border,
  },
  dataLabel: {
    color: COLORS.text2,
    fontSize: FONT.sizes.sm,
    ...FONT.medium,
    textTransform: 'uppercase',
    letterSpacing: 0.3,
    width: '42%',
  },
  dataValue: {
    color: COLORS.text,
    fontSize: FONT.sizes.md,
    ...FONT.semibold,
    fontFamily: 'monospace',
    width: '55%',
    textAlign: 'right',
  },
  dataValueHighlight: {
    color: COLORS.accent,
    fontSize: FONT.sizes.lg,
  },
  jsonToggle: {
    alignSelf: 'center',
    marginTop: SPACING.lg,
    backgroundColor: COLORS.accentDim,
    paddingHorizontal: 16,
    paddingVertical: 8,
    borderRadius: RADIUS.sm,
  },
  jsonToggleText: {
    color: COLORS.accent,
    fontSize: FONT.sizes.sm,
    ...FONT.semibold,
  },
  jsonScroll: {
    marginTop: SPACING.md,
    backgroundColor: COLORS.bg,
    borderRadius: RADIUS.sm,
    padding: SPACING.md,
    maxHeight: 250,
  },
  jsonText: {
    color: COLORS.text2,
    fontSize: 11,
    fontFamily: 'monospace',
    lineHeight: 18,
  },
});
