import React, { useRef, useState } from 'react';
import { ScrollView, View, StyleSheet, Dimensions, Text } from 'react-native';

const { width: SCREEN_WIDTH } = Dimensions.get('window');

const SyncScrollView = ({
  children,
  headerContent,
  totalWidth,
  maxHeight = 350,
}) => {
  const horizontalScrollRef = useRef(null);

  return (
    <View style={[styles.container, { maxHeight }]}>
      {/* Horizontal ScrollView containing both header and data */}
      <ScrollView
        ref={horizontalScrollRef}
        horizontal={true}
        showsHorizontalScrollIndicator={true}
        style={styles.horizontalScroll}
      >
        <View style={{ width: totalWidth }}>
          {/* Fixed Header */}
          <View style={styles.headerContainer}>{headerContent}</View>

          {/* Data Content (this will scroll vertically) */}
          <ScrollView
            style={styles.verticalScroll}
            showsVerticalScrollIndicator={true}
            nestedScrollEnabled={true}
          >
            {children}
          </ScrollView>
        </View>
      </ScrollView>
    </View>
  );
};

const styles = StyleSheet.create({
  container: {
    borderWidth: 1,
    borderColor: '#ddd',
    borderRadius: 8,
    backgroundColor: '#fff',
    overflow: 'hidden',
  },
  horizontalScroll: {
    flex: 1,
  },
  headerContainer: {
    backgroundColor: '#3498db',
  },
  verticalScroll: {
    flex: 1,
    maxHeight: 280,
  },
});

export default SyncScrollView;
