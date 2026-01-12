import { ref, computed, watch, type Ref } from "vue";
import type { CropSettings } from "./useSettings";

// A5 vertical format: 148mm x 210mm
export const A5_ASPECT_RATIO = 148 / 210; // 0.7048

export function useCropOverlay(
  videoRef: Ref<HTMLVideoElement | undefined>,
  crop: Ref<CropSettings>
) {
  const videoBounds = ref({ x: 0, y: 0, width: 0, height: 0 });
  const videoLoaded = ref(false);

  // Get effective aspect ratio based on crop rotation
  const getEffectiveAspectRatio = (cropRotation: number) => {
    return cropRotation === 90 ? 1 / A5_ASPECT_RATIO : A5_ASPECT_RATIO;
  };

  // Calculate where video is actually rendered within container (accounting for object-fit: contain)
  const updateVideoBounds = () => {
    if (!videoRef.value) return;

    const video = videoRef.value;
    const container = video.parentElement;
    if (!container) return;

    const videoAspect = video.videoWidth / video.videoHeight;
    if (!videoAspect || !Number.isFinite(videoAspect)) return;

    const containerAspect = container.clientWidth / container.clientHeight;

    if (videoAspect > containerAspect) {
      // Letterboxed (black bars top/bottom)
      const renderedHeight = container.clientWidth / videoAspect;
      const offsetY = (container.clientHeight - renderedHeight) / 2;
      videoBounds.value = {
        x: 0,
        y: offsetY,
        width: container.clientWidth,
        height: renderedHeight,
      };
    } else {
      // Pillarboxed (black bars left/right)
      const renderedWidth = container.clientHeight * videoAspect;
      const offsetX = (container.clientWidth - renderedWidth) / 2;
      videoBounds.value = {
        x: offsetX,
        y: 0,
        width: renderedWidth,
        height: container.clientHeight,
      };
    }

    videoLoaded.value = true;
  };

  // Calculate crop dimensions from scale and A5 aspect ratio
  const cropDimensions = computed(() => {
    const bounds = videoBounds.value;
    if (bounds.width === 0 || bounds.height === 0) {
      return { width: 0, height: 0 };
    }

    const effectiveRatio = getEffectiveAspectRatio(crop.value.rotation);

    // Calculate maximum A5 crop that fits in video bounds
    let maxWidth, maxHeight;
    if (bounds.width / bounds.height > effectiveRatio) {
      // Video is wider - constrained by height
      maxHeight = bounds.height;
      maxWidth = maxHeight * effectiveRatio;
    } else {
      // Video is taller - constrained by width
      maxWidth = bounds.width;
      maxHeight = maxWidth / effectiveRatio;
    }

    // Apply scale
    return {
      width: maxWidth * crop.value.scale,
      height: maxHeight * crop.value.scale,
    };
  });

  // Calculate crop overlay position and size
  const cropOverlayStyle = computed(() => {
    if (!videoLoaded.value) {
      return { display: "none" };
    }

    const bounds = videoBounds.value;
    const dims = cropDimensions.value;

    // Convert center position (0.0-1.0) to absolute pixels
    const centerX = bounds.x + crop.value.x * bounds.width;
    const centerY = bounds.y + crop.value.y * bounds.height;

    // Position crop rectangle centered at that point
    return {
      left: `${centerX - dims.width / 2}px`,
      top: `${centerY - dims.height / 2}px`,
      width: `${dims.width}px`,
      height: `${dims.height}px`,
    };
  });

  // Watch for video metadata load
  watch(videoRef, (video) => {
    if (video) {
      video.addEventListener("loadedmetadata", updateVideoBounds, {
        once: true,
      });
    }
  });

  return {
    videoBounds,
    videoLoaded,
    cropDimensions,
    cropOverlayStyle,
    updateVideoBounds,
  };
}
