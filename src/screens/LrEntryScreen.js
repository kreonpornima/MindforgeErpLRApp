import React, { useState } from 'react';
import { View, Text, TouchableOpacity, StyleSheet } from 'react-native';
import {
  SafeAreaView,
  useSafeAreaInsets,
} from 'react-native-safe-area-context';
import Ionicons from 'react-native-vector-icons/Ionicons';
import LrHomeScreen from '../lrService/screens/LrHomeScreen';
import ScanScreen from '../lrService/screens/ScanScreen';
import { COLORS } from '../lrService/theme';

export default function LrEntryScreen({ navigation }) {
  const [selectedTemplate, setSelectedTemplate] = useState(null);
  const [templateName, setTemplateName] = useState('');
  const insets = useSafeAreaInsets();

  function handleSelectTemplate(id, name) {
    setSelectedTemplate(id);
    setTemplateName(name);
  }

  function handleBack() {
    if (selectedTemplate !== null || templateName) {
      setSelectedTemplate(null);
      setTemplateName('');
    } else {
      navigation.goBack();
    }
  }

  return (
    <SafeAreaView style={styles.container} edges={['top', 'left', 'right']}>
      {/* Header */}
      <View style={styles.header}>
        <TouchableOpacity onPress={handleBack} style={styles.backBtn}>
          <Ionicons name="arrow-back" size={24} color="#fff" />
        </TouchableOpacity>
        <Text style={styles.headerTitle}>
          {templateName ? templateName : 'LR Entry'}
        </Text>
        <View style={{ width: 40 }} />
      </View>

      {/* Content */}
      <View style={[styles.content, { paddingBottom: insets.bottom }]}>
        {selectedTemplate === null && templateName === '' ? (
          // <LrHomeScreen onSelectTemplate={handleSelectTemplate} />
          <ScanScreen templateId={'4'} templateName={'LR Entry'} />
        ) : (
          <ScanScreen
            templateId={selectedTemplate}
            templateName={templateName}
          />
        )}
      </View>
    </SafeAreaView>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.accent,
  },
  header: {
    backgroundColor: COLORS.accent,
    flexDirection: 'row',
    alignItems: 'center',
    paddingHorizontal: 12,
    paddingVertical: 14,
  },
  backBtn: {
    width: 40,
    alignItems: 'flex-start',
  },
  headerTitle: {
    flex: 1,
    textAlign: 'center',
    color: '#fff',
    fontSize: 18,
    fontWeight: '700',
  },
  content: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
});
