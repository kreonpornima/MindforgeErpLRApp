import React, { useEffect, useRef, useState } from 'react';
import {
  Modal,
  View,
  Text,
  Image,
  TouchableOpacity,
  StyleSheet,
  PanResponder,
  ActivityIndicator,
  Alert,
} from 'react-native';
import Ionicons from 'react-native-vector-icons/Ionicons';
import { COLORS, FONT, RADIUS, SPACING } from '../theme';
import { processImage } from '../services/imageManipulation';

const FULL_CROP = { x: 0, y: 0, width: 1, height: 1 };
const MIN_SIZE = 0.1; // minimum crop dimension as a fraction
const HANDLE = 28; // visual size for corner handles (px)
const CORNER_GRAB_RADIUS = 44; // pane-space pixels: treat a touch this close to a corner as a corner drag

function clamp(v, min, max) {
  return Math.max(min, Math.min(max, v));
}

/**
 * Compute the on-screen rectangle (within the pane) that the rotated image
 * occupies, using "contain" fitting.
 */
function getDisplayRect(pane, img, rotation) {
  if (!pane || !img || !pane.width || !pane.height) return null;
  const swapped = rotation === 90 || rotation === 270;
  const aw = swapped ? img.height : img.width;
  const ah = swapped ? img.width : img.height;
  const aspect = aw / ah;
  let dw;
  let dh;
  if (pane.width / pane.height > aspect) {
    dh = pane.height;
    dw = dh * aspect;
  } else {
    dw = pane.width;
    dh = dw / aspect;
  }
  return {
    left: (pane.width - dw) / 2,
    top: (pane.height - dh) / 2,
    width: dw,
    height: dh,
  };
}

/**
 * Full-screen "Crop & Adjust" step shown after capture/pick and before upload.
 *
 * Props:
 *   visible      bool
 *   sourceFile   { uri, name, type }
 *   onCancel()   discard the scan
 *   onConfirm(finalFile)  finalFile = { uri, name, type } ready to upload
 */
export default function CropAdjustModal({
  visible,
  sourceFile,
  onCancel,
  onConfirm,
}) {
  const [imgDims, setImgDims] = useState(null);
  const [loading, setLoading] = useState(true);
  const [processing, setProcessing] = useState(false);
  const [rotation, setRotation] = useState(0);
  const [crop, setCrop] = useState(FULL_CROP);
  const [pane, setPane] = useState(null);

  // Refs for PanResponder closures (avoid stale state).
  const cropRef = useRef(FULL_CROP);
  const rectRef = useRef(null);
  const startCrop = useRef(FULL_CROP);

  const setCropSafe = next => {
    cropRef.current = next;
    setCrop(next);
  };

  // Load image dimensions when opened.
  useEffect(() => {
    if (!visible) return;
    if (!sourceFile?.uri) {
      setImgDims(null);
      setLoading(true);
      return;
    }
    setLoading(true);
    setRotation(0);
    setCropSafe(FULL_CROP);
    Image.getSize(
      sourceFile.uri,
      (w, h) => {
        setImgDims({ width: w, height: h });
        setLoading(false);
      },
      () => {
        setImgDims(null);
        setLoading(false);
      },
    );
  }, [visible, sourceFile?.uri]);

  const displayRect = getDisplayRect(pane, imgDims, rotation);
  rectRef.current = displayRect;

  // ---- Gesture: a single pane-level PanResponder ----
  //
  // We attach ONE responder to the pane View. At grant time we decide which
  // mode the user intends ('tl'/'tr'/'bl'/'br'/'body') based on where they
  // touched relative to the current crop box. This avoids the nested
  // parent/child PanResponder resolution that misbehaves inside <Modal> on
  // some Android devices (the per-handle approach left the box undraggable).
  const dragMode = useRef(null);

  const paneResponder = useRef(
    PanResponder.create({
      onStartShouldSetPanResponder: () => true,
      onStartShouldSetPanResponderCapture: () => true,
      onMoveShouldSetPanResponder: () => true,
      onMoveShouldSetPanResponderCapture: () => true,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: e => {
        const rect = rectRef.current;
        if (!rect) {
          dragMode.current = null;
          return;
        }
        const lx = e.nativeEvent.locationX;
        const ly = e.nativeEvent.locationY;
        const c = cropRef.current;
        const corners = {
          tl: {
            x: rect.left + c.x * rect.width,
            y: rect.top + c.y * rect.height,
          },
          tr: {
            x: rect.left + (c.x + c.width) * rect.width,
            y: rect.top + c.y * rect.height,
          },
          bl: {
            x: rect.left + c.x * rect.width,
            y: rect.top + (c.y + c.height) * rect.height,
          },
          br: {
            x: rect.left + (c.x + c.width) * rect.width,
            y: rect.top + (c.y + c.height) * rect.height,
          },
        };
        let best = null;
        let bestDist = CORNER_GRAB_RADIUS;
        for (const k of ['tl', 'tr', 'bl', 'br']) {
          const dx = lx - corners[k].x;
          const dy = ly - corners[k].y;
          const d = Math.hypot(dx, dy);
          if (d < bestDist) {
            bestDist = d;
            best = k;
          }
        }
        if (best) {
          dragMode.current = best;
        } else {
          const insideBox =
            lx >= corners.tl.x &&
            lx <= corners.br.x &&
            ly >= corners.tl.y &&
            ly <= corners.br.y;
          dragMode.current = insideBox ? 'body' : null;
        }
        startCrop.current = { ...cropRef.current };
      },
      onPanResponderMove: (e, g) => {
        const rect = rectRef.current;
        const mode = dragMode.current;
        if (!rect || !mode) return;
        const dfx = g.dx / rect.width;
        const dfy = g.dy / rect.height;
        const s = startCrop.current;

        if (mode === 'body') {
          setCropSafe({
            x: clamp(s.x + dfx, 0, 1 - s.width),
            y: clamp(s.y + dfy, 0, 1 - s.height),
            width: s.width,
            height: s.height,
          });
          return;
        }

        let { x, y, width, height } = s;
        if (mode === 'tl' || mode === 'bl') {
          const nx = clamp(x + dfx, 0, x + width - MIN_SIZE);
          width += x - nx;
          x = nx;
        } else {
          width = clamp(width + dfx, MIN_SIZE, 1 - x);
        }
        if (mode === 'tl' || mode === 'tr') {
          const ny = clamp(y + dfy, 0, y + height - MIN_SIZE);
          height += y - ny;
          y = ny;
        } else {
          height = clamp(height + dfy, MIN_SIZE, 1 - y);
        }
        setCropSafe({ x, y, width, height });
      },
      onPanResponderRelease: () => {
        dragMode.current = null;
      },
      onPanResponderTerminate: () => {
        dragMode.current = null;
      },
    }),
  ).current;

  // ---- Actions ----

  function rotateBy(deg) {
    setRotation(r => (((r + deg) % 360) + 360) % 360);
    setCropSafe(FULL_CROP); // aspect changes — reset selection
  }

  function reset() {
    setRotation(0);
    setCropSafe(FULL_CROP);
  }

  /**
   * "Auto-detect LR": best-effort heuristic that snaps the crop box to the
   * central region where the LR paper usually sits. (A native edge detector
   * could replace this to snap to the largest bright rectangle.)
   */
  function autoDetect() {
    setCropSafe({ x: 0.08, y: 0.08, width: 0.84, height: 0.84 });
  }

  async function confirm() {
    if (processing) return;
    setProcessing(true);
    try {
      const out = await processImage(sourceFile, { rotation, crop });
      onConfirm(out);
    } catch (e) {
      console.warn('Crop/rotate failed:', e?.message);
      Alert.alert(
        'Could not edit image',
        'Uploading the original photo instead.',
      );
      onConfirm(sourceFile);
    } finally {
      setProcessing(false);
    }
  }

  // ---- Render ----

  const swapped = rotation === 90 || rotation === 270;
  let imgStyle = null;
  let boxStyle = null;
  if (displayRect) {
    const imgW = swapped ? displayRect.height : displayRect.width;
    const imgH = swapped ? displayRect.width : displayRect.height;
    imgStyle = {
      position: 'absolute',
      left: pane.width / 2 - imgW / 2,
      top: pane.height / 2 - imgH / 2,
      width: imgW,
      height: imgH,
      transform: [{ rotate: `${rotation}deg` }],
    };
    boxStyle = {
      position: 'absolute',
      left: displayRect.left + crop.x * displayRect.width,
      top: displayRect.top + crop.y * displayRect.height,
      width: crop.width * displayRect.width,
      height: crop.height * displayRect.height,
    };
  }

  return (
    <Modal
      visible={visible}
      animationType="slide"
      onRequestClose={onCancel}
      transparent={false}
    >
      <View style={styles.container}>
        {/* Header */}
        <View style={styles.header}>
          <Text style={styles.headerTitle}>Crop & Adjust</Text>
        </View>

        {/* Preview pane */}
        <View
          style={styles.pane}
          onLayout={e => setPane(e.nativeEvent.layout)}
          {...paneResponder.panHandlers}
        >
          {loading ? (
            <ActivityIndicator size="large" color={COLORS.accent} />
          ) : !sourceFile?.uri || !imgDims ? (
            <Text style={styles.errorText}>Could not load image</Text>
          ) : (
            <>
              <Image
                source={{ uri: sourceFile.uri }}
                style={imgStyle}
                resizeMode="stretch"
                pointerEvents="none"
              />
              {/* Crop box overlay — purely visual; all gestures handled by paneResponder */}
              {boxStyle && (
                <View pointerEvents="none" style={[styles.cropBox, boxStyle]}>
                  <View style={[styles.gridV, { left: '33.33%' }]} />
                  <View style={[styles.gridV, { left: '66.66%' }]} />
                  <View style={[styles.gridH, { top: '33.33%' }]} />
                  <View style={[styles.gridH, { top: '66.66%' }]} />
                  <View style={[styles.handle, styles.handleTL]} />
                  <View style={[styles.handle, styles.handleTR]} />
                  <View style={[styles.handle, styles.handleBL]} />
                  <View style={[styles.handle, styles.handleBR]} />
                </View>
              )}
            </>
          )}
        </View>

        {/* Hint */}
        <Text style={styles.hint}>
          Make sure text reads left-to-right before uploading
        </Text>

        {/* Rotation controls */}
        <View style={styles.rotRow}>
          <RotBtn icon="arrow-undo" label="90°" onPress={() => rotateBy(-90)} />
          <RotBtn icon="sync" label="180°" onPress={() => rotateBy(180)} />
          <RotBtn icon="arrow-redo" label="90°" onPress={() => rotateBy(90)} />
          <RotBtn icon="refresh" label="Reset" onPress={reset} />
        </View>

        {/* Auto-detect */}
        <TouchableOpacity
          style={styles.autoBtn}
          onPress={autoDetect}
          activeOpacity={0.8}
        >
          <Ionicons name="scan-outline" size={18} color={COLORS.accent} />
          <Text style={styles.autoBtnText}>Auto-detect LR</Text>
        </TouchableOpacity>

        {/* Bottom actions */}
        <View style={styles.actions}>
          <TouchableOpacity
            style={[styles.actionBtn, styles.cancelBtn]}
            onPress={onCancel}
            disabled={processing}
            activeOpacity={0.8}
          >
            <Text style={styles.cancelText}>Cancel</Text>
          </TouchableOpacity>
          <TouchableOpacity
            style={[
              styles.actionBtn,
              styles.confirmBtn,
              processing && styles.btnDisabled,
            ]}
            onPress={confirm}
            disabled={processing}
            activeOpacity={0.8}
          >
            {processing ? (
              <ActivityIndicator size="small" color={COLORS.black} />
            ) : (
              <Ionicons
                name="cloud-upload"
                size={18}
                color={COLORS.black}
              />
            )}
            <Text style={styles.confirmText}>
              {processing ? ' Processing…' : ' Confirm & Upload'}
            </Text>
          </TouchableOpacity>
        </View>
      </View>
    </Modal>
  );
}

function RotBtn({ icon, label, onPress }) {
  return (
    <TouchableOpacity style={styles.rotBtn} onPress={onPress} activeOpacity={0.7}>
      <Ionicons name={icon} size={22} color={COLORS.text} />
      <Text style={styles.rotBtnText}>{label}</Text>
    </TouchableOpacity>
  );
}

const styles = StyleSheet.create({
  container: {
    flex: 1,
    backgroundColor: COLORS.bg,
  },
  header: {
    paddingVertical: SPACING.md,
    paddingHorizontal: SPACING.lg,
    backgroundColor: COLORS.accent,
  },
  headerTitle: {
    color: COLORS.white,
    fontSize: FONT.sizes.xl,
    ...FONT.bold,
    textAlign: 'center',
  },
  pane: {
    flex: 1,
    margin: SPACING.lg,
    backgroundColor: COLORS.black,
    borderRadius: RADIUS.md,
    overflow: 'hidden',
    justifyContent: 'center',
    alignItems: 'center',
  },
  errorText: {
    color: COLORS.danger,
    fontSize: FONT.sizes.md,
  },
  cropBox: {
    borderWidth: 2,
    borderColor: COLORS.accent,
    backgroundColor: 'rgba(77,171,247,0.08)',
    zIndex: 10,
    elevation: 10,
  },
  gridV: {
    position: 'absolute',
    top: 0,
    bottom: 0,
    width: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  gridH: {
    position: 'absolute',
    left: 0,
    right: 0,
    height: StyleSheet.hairlineWidth,
    backgroundColor: 'rgba(255,255,255,0.4)',
  },
  handle: {
    position: 'absolute',
    width: HANDLE,
    height: HANDLE,
    borderColor: COLORS.accent,
    backgroundColor: 'rgba(77,171,247,0.25)',
  },
  handleTL: {
    top: -2,
    left: -2,
    borderTopWidth: 4,
    borderLeftWidth: 4,
  },
  handleTR: {
    top: -2,
    right: -2,
    borderTopWidth: 4,
    borderRightWidth: 4,
  },
  handleBL: {
    bottom: -2,
    left: -2,
    borderBottomWidth: 4,
    borderLeftWidth: 4,
  },
  handleBR: {
    bottom: -2,
    right: -2,
    borderBottomWidth: 4,
    borderRightWidth: 4,
  },
  hint: {
    color: COLORS.warn,
    fontSize: FONT.sizes.sm,
    ...FONT.medium,
    textAlign: 'center',
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.sm,
  },
  rotRow: {
    flexDirection: 'row',
    justifyContent: 'space-around',
    paddingHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
  },
  rotBtn: {
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: SPACING.sm,
    paddingHorizontal: SPACING.md,
    backgroundColor: COLORS.surface,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.border,
    minWidth: 64,
    gap: 2,
  },
  rotBtnText: {
    color: COLORS.text2,
    fontSize: FONT.sizes.xs,
    ...FONT.medium,
  },
  autoBtn: {
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    gap: 8,
    marginHorizontal: SPACING.lg,
    marginBottom: SPACING.md,
    paddingVertical: SPACING.sm + 2,
    backgroundColor: COLORS.accentDim,
    borderRadius: RADIUS.md,
    borderWidth: 1,
    borderColor: COLORS.accent,
  },
  autoBtnText: {
    color: COLORS.accent,
    fontSize: FONT.sizes.md,
    ...FONT.semibold,
  },
  actions: {
    flexDirection: 'row',
    gap: 12,
    paddingHorizontal: SPACING.lg,
    paddingBottom: SPACING.xl,
  },
  actionBtn: {
    flex: 1,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'center',
    paddingVertical: 14,
    borderRadius: RADIUS.lg,
  },
  cancelBtn: {
    backgroundColor: COLORS.surface2,
    borderWidth: 1,
    borderColor: COLORS.border,
  },
  cancelText: {
    color: COLORS.text,
    fontSize: FONT.sizes.md,
    ...FONT.semibold,
  },
  confirmBtn: {
    backgroundColor: COLORS.accent,
  },
  confirmText: {
    color: COLORS.black,
    fontSize: FONT.sizes.md,
    ...FONT.bold,
  },
  btnDisabled: {
    opacity: 0.6,
  },
});
