import React, { useEffect, useRef } from 'react';
import { View, Text, Animated, StyleSheet } from 'react-native';
import { COLORS, FONT, RADIUS } from '../theme';

export default function StatusBadge({ status, elapsed }) {
  const pulseAnim = useRef(new Animated.Value(1)).current;

  useEffect(() => {
    if (status === 'PROCESSING' || status === 'PENDING') {
      const loop = Animated.loop(
        Animated.sequence([
          Animated.timing(pulseAnim, {
            toValue: 0.3,
            duration: 600,
            useNativeDriver: true,
          }),
          Animated.timing(pulseAnim, {
            toValue: 1,
            duration: 600,
            useNativeDriver: true,
          }),
        ]),
      );
      loop.start();
      return () => loop.stop();
    } else {
      pulseAnim.setValue(1);
    }
  }, [status]);

  const dotColor =
    status === 'DONE'
      ? COLORS.success
      : status === 'FAILED'
      ? COLORS.danger
      : status === 'PROCESSING'
      ? COLORS.accent
      : COLORS.warn;

  const label =
    status === 'DONE'
      ? 'Extraction Complete'
      : status === 'FAILED'
      ? 'Extraction Failed'
      : status === 'PROCESSING'
      ? 'Reading Document...'
      : 'Queued';

  const messages = [
    'AI is reading the document...',
    'Extracting fields...',
    'Matching template...',
    'Almost there...',
  ];
  const progressMsg = elapsed
    ? messages[Math.min(Math.floor(elapsed / 12), messages.length - 1)]
    : label;

  return (
    <View style={styles.container}>
      <View style={styles.row}>
        <Animated.View
          style={[
            styles.dot,
            { backgroundColor: dotColor, opacity: pulseAnim },
          ]}
        />
        <Text style={styles.label}>
          {status === 'DONE' || status === 'FAILED' ? label : progressMsg}
        </Text>
        {elapsed > 0 && status !== 'DONE' && (
          <Text style={styles.time}>{elapsed}s</Text>
        )}
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  container: {
    paddingVertical: 14,
    paddingHorizontal: 16,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
  },
  dot: {
    width: 10,
    height: 10,
    borderRadius: 5,
    marginRight: 10,
  },
  label: {
    flex: 1,
    color: COLORS.text,
    fontSize: FONT.sizes.md,
    ...FONT.semibold,
  },
  time: {
    color: COLORS.text2,
    fontSize: FONT.sizes.xs,
    fontFamily: 'monospace',
  },
});
