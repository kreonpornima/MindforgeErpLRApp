import React, { useCallback, useMemo, useState } from 'react';
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  StyleSheet,
  Alert,
  BackHandler,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import Icon from 'react-native-vector-icons/MaterialCommunityIcons';
import { useFocusEffect } from '@react-navigation/native';
import { COLORS, SIZES, FONTS } from '../../utils/constants';
import DynamicFieldRenderer from './DynamicFieldRenderer';
import FORM_SCHEMA from './formSchema';

/**
 * Generic screen that can render ANY form described by FORM_SCHEMA.
 *
 * To swap the form, just edit `formSchema.js` (or replace it with an
 * API response) – the screen needs no changes.
 */
const DynamicFormScreen = ({ navigation, route }) => {
  // Allow callers to pass a different schema via route params
  // (falls back to the bundled sample schema).
  const schema = route?.params?.schema || FORM_SCHEMA;

  // Sort by `sequence` once so the order is always honored.
  const orderedFields = useMemo(
    () =>
      [...(schema.fields || [])].sort(
        (a, b) => (a.sequence || 0) - (b.sequence || 0),
      ),
    [schema],
  );

  const [formData, setFormData] = useState({});

  /* ----------------------------- back ------------------------------- */
  useFocusEffect(
    useCallback(() => {
      const sub = BackHandler.addEventListener('hardwareBackPress', () => {
        navigation.goBack();
        return true;
      });
      return () => sub.remove();
    }, [navigation]),
  );

  /* --------------------- value change + dependencies ---------------- */
  const handleFieldChange = (fieldId, value) => {
    setFormData(prev => {
      const next = { ...prev, [fieldId]: value };

      // When a parent dropdown changes, clear all dependent dropdowns
      // that resolve their options from this field.
      orderedFields.forEach(f => {
        if (f.typeId === 4 && f.dependsOn === fieldId) {
          next[f.id] = undefined;
        }
      });
      return next;
    });
  };

  /* ----------------------------- validation -------------------------- */
  const validate = () => {
    const errors = [];

    orderedFields.forEach(f => {
      if (!f.required) return;
      const v = formData[f.id];

      const isEmpty =
        v === undefined ||
        v === null ||
        v === '' ||
        (Array.isArray(v) && v.length === 0);

      if (isEmpty) {
        errors.push(f.label);
        return;
      }

      // Email basic check
      if (f.typeId === 7 && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(v)) {
        errors.push(`${f.label} (invalid email)`);
      }
      // Mobile length check
      if (f.typeId === 9) {
        const expected = f.maxLength || 10;
        if (String(v).length !== expected) {
          errors.push(`${f.label} (must be ${expected} digits)`);
        }
      }
    });

    return errors;
  };

  /* ----------------------------- submit ----------------------------- */
  const handleSubmit = () => {
    const errors = validate();
    if (errors.length > 0) {
      Alert.alert(
        'Validation Error',
        `Please fix the following:\n\n• ${errors.join('\n• ')}`,
      );
      return;
    }
    Alert.alert(
      'Form Submitted',
      JSON.stringify(formData, null, 2),
      [{ text: 'OK' }],
      { cancelable: true },
    );
    console.log('Dynamic Form data =>', formData);
  };

  const handleReset = () => {
    setFormData({});
  };

  /* ------------------------------------------------------------------ */

  return (
    <SafeAreaView style={styles.topSafeArea} edges={['top']}>
      <SafeAreaView style={styles.container} edges={['bottom']}>
        {/* Header */}
        <View style={styles.header}>
          <TouchableOpacity
            style={styles.backButton}
            onPress={() => navigation.goBack()}
          >
            <Icon name="arrow-left" size={24} color={COLORS.white} />
          </TouchableOpacity>
          <Text style={styles.headerTitle}>{schema.title || 'Dynamic Form'}</Text>
          <View style={styles.headerRight} />
        </View>

        <ScrollView
          style={styles.scrollView}
          contentContainerStyle={styles.scrollContent}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}
        >
          {schema.subtitle ? (
            <Text style={styles.subtitle}>{schema.subtitle}</Text>
          ) : null}

          {orderedFields.map(field => (
            <DynamicFieldRenderer
              key={field.id}
              field={field}
              value={formData[field.id]}
              formData={formData}
              onChange={handleFieldChange}
            />
          ))}

          <View style={styles.buttonRow}>
            <TouchableOpacity
              style={[styles.button, styles.resetButton]}
              onPress={handleReset}
            >
              <Icon name="refresh" size={20} color={COLORS.darkGray} />
              <Text style={[styles.buttonText, { color: COLORS.darkGray }]}>
                Reset
              </Text>
            </TouchableOpacity>

            <TouchableOpacity
              style={[styles.button, styles.submitButton]}
              onPress={handleSubmit}
            >
              <Icon name="content-save" size={20} color={COLORS.white} />
              <Text style={styles.buttonText}>Submit</Text>
            </TouchableOpacity>
          </View>
        </ScrollView>
      </SafeAreaView>
    </SafeAreaView>
  );
};

const styles = StyleSheet.create({
  topSafeArea: {
    flex: 1,
    backgroundColor: COLORS.primary,
  },
  container: {
    flex: 1,
    backgroundColor: COLORS.white,
  },
  header: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: SIZES.medium,
    paddingVertical: SIZES.medium,
    backgroundColor: COLORS.primary,
  },
  backButton: {
    padding: SIZES.small,
  },
  headerTitle: {
    fontSize: SIZES.large,
    fontFamily: FONTS.bold,
    color: COLORS.white,
  },
  headerRight: {
    width: 40,
  },
  scrollView: {
    flex: 1,
  },
  scrollContent: {
    padding: SIZES.medium,
    paddingBottom: 200,
  },
  subtitle: {
    fontSize: SIZES.small,
    color: COLORS.gray,
    fontFamily: FONTS.regular,
    marginBottom: SIZES.medium,
    textAlign: 'center',
  },
  buttonRow: {
    flexDirection: 'row',
    gap: SIZES.medium,
    marginTop: SIZES.large,
  },
  button: {
    flex: 1,
    flexDirection: 'row',
    justifyContent: 'center',
    alignItems: 'center',
    gap: SIZES.small,
    height: 50,
    borderRadius: SIZES.base,
  },
  submitButton: {
    backgroundColor: COLORS.primary,
  },
  resetButton: {
    backgroundColor: COLORS.lightGray,
    borderWidth: 1,
    borderColor: COLORS.gray,
  },
  buttonText: {
    color: COLORS.white,
    fontFamily: FONTS.bold,
    fontSize: SIZES.medium,
  },
});

export default DynamicFormScreen;
