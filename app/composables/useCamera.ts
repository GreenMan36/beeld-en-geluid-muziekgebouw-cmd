import { useUserMedia, usePermission } from '@vueuse/core'
import { ref, computed } from 'vue'
import type { CropSettings } from './useSettings'
import { A5_ASPECT_RATIO } from './useCropOverlay'

// Singleton state to share camera across all components
const sharedVideoRef = ref<HTMLVideoElement>()
const sharedCanvasRef = ref<HTMLCanvasElement>()
let cameraInstance: ReturnType<typeof createCameraInstance> | null = null

function createCameraInstance() {
  const { settings } = useSettings()
  
  const cameraPermission = usePermission('camera')
  
  const constraints = computed(() => ({
    video: settings.value.cameraDeviceId 
      ? { deviceId: { exact: settings.value.cameraDeviceId } }
      : true
  }))
  
  const { stream, enabled: cameraEnabled, start: startCamera, stop: stopCamera } = useUserMedia({
    constraints,
    autoSwitch: true,
  })

  const getAvailableCameras = async () => {
    try {
      const devices = await navigator.mediaDevices.enumerateDevices()
      return devices.filter(device => device.kind === 'videoinput')
    } catch (error) {
      console.error('Error enumerating devices:', error)
      return []
    }
  }

  const capturePhoto = (crop: CropSettings): string | null => {
    if (!sharedVideoRef.value || !sharedCanvasRef.value) return null

    const video = sharedVideoRef.value
    const canvas = sharedCanvasRef.value
    const ctx = canvas.getContext('2d')
    if (!ctx) return null

    const videoWidth = video.videoWidth
    const videoHeight = video.videoHeight
    
    // Get effective aspect ratio based on crop rotation
    // rotation=90 means landscape (wider), rotation=0 means portrait (taller)
    const effectiveRatio = crop.rotation === 90 ? 1 / A5_ASPECT_RATIO : A5_ASPECT_RATIO
    const videoAspect = videoWidth / videoHeight
    
    // Calculate maximum crop that fits in video with effective aspect ratio
    let maxCropWidth, maxCropHeight
    if (videoAspect > effectiveRatio) {
      // Video is wider - constrained by height
      maxCropHeight = videoHeight
      maxCropWidth = maxCropHeight * effectiveRatio
    } else {
      // Video is taller - constrained by width
      maxCropWidth = videoWidth
      maxCropHeight = maxCropWidth / effectiveRatio
    }
    
    // Apply scale
    const cropWidth = maxCropWidth * crop.scale
    const cropHeight = maxCropHeight * crop.scale
    
    // Calculate top-left corner from center position
    const centerX = crop.x * videoWidth
    const centerY = crop.y * videoHeight
    const cropX = centerX - cropWidth / 2
    const cropY = centerY - cropHeight / 2

    // Set canvas size - just use the crop dimensions directly (no rotation)
    canvas.width = Math.round(cropWidth)
    canvas.height = Math.round(cropHeight)
    
    // Draw the cropped region - no rotation needed
    ctx.drawImage(
      video,
      cropX, cropY, cropWidth, cropHeight,
      0, 0, canvas.width, canvas.height
    )

    return canvas.toDataURL('image/png')
  }

  return {
    videoRef: sharedVideoRef,
    canvasRef: sharedCanvasRef,
    stream,
    cameraEnabled,
    cameraPermission,
    startCamera,
    stopCamera,
    getAvailableCameras,
    capturePhoto,
  }
}

export function useCamera() {
  // Return singleton instance
  if (!cameraInstance) {
    cameraInstance = createCameraInstance()
  }
  return cameraInstance
}
