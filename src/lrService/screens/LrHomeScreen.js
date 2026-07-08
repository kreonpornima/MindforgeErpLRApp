import React, { useState, useEffect } from 'react';
import {
  View,
  Text,
  TouchableOpacity,
  ScrollView,
  StyleSheet,
  ActivityIndicator,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, FONT, RADIUS, SPACING, TEMPLATE_ICONS } from '../theme';
import { getTemplates } from '../services/api';

export default function LrHomeScreen({ onSelectTemplate }) {
  const [templates, setTemplates] = useState([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    loadTemplates();
  }, []);

  async function loadTemplates() {
    try {
      const t = await getTemplates();
      setTemplates(t);
    } catch (e) {
      console.warn('Failed to load templates:', e.message);
    } finally {
      setLoading(false);
    }
  }

  console.log('templates===', templates);

  if (loading) {
    return (
      <View style={styles.loadingContainer}>
        <ActivityIndicator size="large" color={COLORS.accent} />
      </View>
    );
  }

  return (
    <ScrollView style={styles.screen} contentContainerStyle={styles.content}>
      <Text style={styles.title}>What would you like to scan?</Text>
      <Text style={styles.subtitle}>
        Select a document type to begin extraction
      </Text>

      <View style={styles.grid}>
        {/* Auto Detect Card */}
        {/* <TouchableOpacity
          style={[styles.card, { borderColor: COLORS.accent }]}
          onPress={() => onSelectTemplate(null, 'Auto Detect')}
          activeOpacity={0.7}
        >
          <View
            style={[styles.iconWrap, { backgroundColor: COLORS.accentDim }]}
          >
            <Ionicons name="sparkles" size={32} color={COLORS.accent} />
          </View>
          <Text style={styles.cardTitle}>Auto Detect</Text>
          <Text style={styles.cardDesc}>AI identifies the document type</Text>
        </TouchableOpacity> */}

        {/* Template Cards */}
        {templates.map(t => {
          const icon = TEMPLATE_ICONS[t.TemplateID] || TEMPLATE_ICONS.default;
          return (
            <TouchableOpacity
              key={t.TemplateID}
              style={styles.card}
              onPress={() => onSelectTemplate(t.TemplateID, t.Name)}
              activeOpacity={0.7}
            >
              <View
                style={[styles.iconWrap, { backgroundColor: icon.bgColor }]}
              >
                <Ionicons name={icon.name} size={32} color={icon.color} />
              </View>
              <Text style={styles.cardTitle}>{t.Name}</Text>
              {t.Description ? (
                <Text style={styles.cardDesc} numberOfLines={2}>
                  {t.Description}
                </Text>
              ) : null}
            </TouchableOpacity>
          );
        })}
      </View>

      <View style={{ height: 40 }} />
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
  },
  loadingContainer: {
    flex: 1,
    backgroundColor: COLORS.bg,
    justifyContent: 'center',
    alignItems: 'center',
  },
  title: {
    color: COLORS.text,
    fontSize: FONT.sizes.xxl,
    ...FONT.bold,
    marginBottom: 4,
  },
  subtitle: {
    color: COLORS.text2,
    fontSize: FONT.sizes.md,
    ...FONT.regular,
    marginBottom: SPACING.xl,
  },
  grid: {
    flexDirection: 'row',
    flexWrap: 'wrap',
    gap: 12,
  },
  card: {
    width: '47%',
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.lg,
    borderWidth: 1,
    borderColor: COLORS.border,
    padding: SPACING.lg,
    gap: 10,
  },
  iconWrap: {
    width: 56,
    height: 56,
    borderRadius: RADIUS.md,
    justifyContent: 'center',
    alignItems: 'center',
  },
  cardTitle: {
    color: COLORS.text,
    fontSize: FONT.sizes.md,
    ...FONT.bold,
  },
  cardDesc: {
    color: COLORS.text3,
    fontSize: FONT.sizes.xs,
    ...FONT.regular,
    lineHeight: 16,
  },
});
