/**
 * Image manipulation helpers for the LR "Crop & Adjust" screen.
 *
 * Bakes a manual rotation (multiples of 90°) and a crop rectangle into a new
 * JPEG file before upload. The backend applies EXIF-orientation auto-rotation,
 * but EXIF is often missing/wrong (gallery, WhatsApp, etc.), so we re-encode the
 * pixels upright here and tighten the frame to just the LR.
 *
 * Native deps (added to package.json):
 *   - @react-native-community/image-editor   (crop)        ← "react-native-image-editor"
 *   - @bam.tech/react-native-image-resizer    (rotate)
 *
 * Both are lazy-required so the screen still works (uploading the original) if a
 * native rebuild hasn't been run yet.
 */
import { Image, NativeModules, TurboModuleRegistry } from 'react-native';

/** Promise wrapper around Image.getSize. */
export function getImageSize(uri) {
  return new Promise((resolve, reject) => {
    Image.getSize(uri, (width, height) => resolve({ width, height }), reject);
  });
}

// Returns true if a native module with the given name is registered.
// Uses TurboModuleRegistry.get (non-throwing) and NativeModules so we can
// detect availability without triggering an invariant violation. The
// image-editor v4+ entry file calls TurboModuleRegistry.getEnforcing at
// module load time, which throws an Invariant Violation that escapes the
// surrounding try/catch on Hermes — so we must avoid the require entirely
// when the module isn't registered.
function hasNativeModule(name) {
  try {
    if (TurboModuleRegistry && typeof TurboModuleRegistry.get === 'function') {
      if (TurboModuleRegistry.get(name)) return true;
    }
  } catch (e) {}
  return Boolean(NativeModules && NativeModules[name]);
}

function loadEditor() {
  if (!hasNativeModule('RNCImageEditor')) {
    console.warn('[imageManipulation] RNCImageEditor not registered in native binary; skipping crop');
    return null;
  }
  try {
    const mod = require('@react-native-community/image-editor');
    return mod.default || mod.ImageEditor || mod;
  } catch (e) {
    console.warn('[imageManipulation] image-editor require failed:', e?.message);
    return null;
  }
}

function loadResizer() {
  // The Bam image-resizer registers under "ImageResizer" on Android/iOS.
  if (!hasNativeModule('ImageResizer')) {
    console.warn('[imageManipulation] ImageResizer not registered in native binary; skipping rotation');
    return null;
  }
  try {
    const mod = require('@bam.tech/react-native-image-resizer');
    return mod.default || mod;
  } catch (e) {
    try {
      const legacy = require('react-native-image-resizer');
      return legacy.default || legacy;
    } catch (e2) {
      console.warn('[imageManipulation] image-resizer require failed:', e?.message);
      return null;
    }
  }
}

function normalizeRotation(rotation) {
  return (((Math.round(rotation / 90) * 90) % 360) + 360) % 360;
}

function isFullFrame(crop) {
  if (!crop) return true;
  return (
    crop.x <= 0.001 &&
    crop.y <= 0.001 &&
    crop.width >= 0.999 &&
    crop.height >= 0.999
  );
}

function outputName(name) {
  if (!name) return `LR_${Date.now()}.jpg`;
  return name.replace(/\.[^.]+$/, '') + '_edited.jpg';
}

/**
 * Apply rotation + crop and return a new file descriptor { uri, name, type }.
 *
 * @param {{uri:string,name?:string,type?:string}} file source image
 * @param {{rotation?:number, crop?:{x:number,y:number,width:number,height:number}}} opts
 *   rotation: clockwise degrees (0/90/180/270)
 *   crop: rectangle as fractions (0..1) of the ROTATED image (display space)
 */
export async function processImage(file, opts = {}) {
  const rotation = normalizeRotation(opts.rotation || 0);
  const crop = opts.crop;
  const fullFrame = isFullFrame(crop);

  // Nothing to do — return the original untouched.
  if (rotation === 0 && fullFrame) return file;

  let workingUri = file.uri;
  let dims = await getImageSize(workingUri);

  // 1) Rotation (re-encode upright)
  if (rotation !== 0) {
    const Resizer = loadResizer();
    if (Resizer) {
      const maxSide = Math.max(dims.width, dims.height);
      const r = await Resizer.createResizedImage(
        workingUri,
        maxSide,
        maxSide,
        'JPEG',
        95,
        rotation,
        undefined,
        false,
      );
      workingUri = r.uri || r.path;
      if (r.width && r.height) {
        dims = { width: r.width, height: r.height };
      } else {
        // Resizer didn't report dims — derive from rotation.
        const swapped = rotation === 90 || rotation === 270;
        dims = swapped
          ? { width: dims.height, height: dims.width }
          : dims;
      }
    } else {
      console.warn('[imageManipulation] rotation requested but no resizer; skipping');
    }
  }

  // 2) Crop (offset/size are in the rotated image's pixel space)
  if (!fullFrame) {
    const Editor = loadEditor();
    if (Editor && typeof Editor.cropImage === 'function') {
      const offset = {
        x: Math.max(0, Math.round(crop.x * dims.width)),
        y: Math.max(0, Math.round(crop.y * dims.height)),
      };
      const size = {
        width: Math.min(
          dims.width - offset.x,
          Math.max(1, Math.round(crop.width * dims.width)),
        ),
        height: Math.min(
          dims.height - offset.y,
          Math.max(1, Math.round(crop.height * dims.height)),
        ),
      };
      if (size.width > 0 && size.height > 0) {
        const res = await Editor.cropImage(workingUri, {
          offset,
          size,
          format: 'jpeg',
          quality: 0.9,
        });
        workingUri = typeof res === 'string' ? res : res.uri || res.path;
      }
    } else {
      console.warn('[imageManipulation] crop requested but no editor; skipping');
    }
  }

  return {
    uri: workingUri,
    name: outputName(file.name),
    type: 'image/jpeg',
  };
}
