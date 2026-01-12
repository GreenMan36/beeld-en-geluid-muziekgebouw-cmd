import { useStorage } from '@vueuse/core'
import { createStore, del as idbDel } from 'idb-keyval'

// Create a custom IndexedDB store (must match useImageStore)
const customStore = createStore('museum-app-db', 'museum-images-store')

export interface CropSettings {
  x: number      // 0.0 - 1.0 (center X position as fraction of video width)
  y: number      // 0.0 - 1.0 (center Y position as fraction of video height)
  scale: number  // 0.1 - 1.0 (size scale, 1.0 = maximum A5 that fits)
  rotation: number // 0 or 90 (degrees, flips aspect ratio)
}

export interface AppSettings {
  cameraDeviceId: string | null
  crop: CropSettings
  countdownDuration: number
  countdownBlurAmount: number // blur intensity in pixels
  imageSize: number
  imageSizeRandomization: number
  borderRadius: number
  maxImages: number
  animationEnabled: boolean
  minImageDisplayDuration: number // minimum seconds each image stays visible
  animationMovementIntensity: number // 0-10
  animationRotationIntensity: number // 0-10 degrees
  animationScaleIntensity: number // 0-0.1 (10% max)
  maxStorageImages: number // max total images (active + backlog)
  maxStorageMB: number // max storage size in MB
  imageBrightness: number // 0-200% (100 = normal)
  imageContrast: number // 0-200% (100 = normal)
  viewportRotation: number // 0, 90, 180, 270 (viewport rotation in degrees)
}

const defaultSettings: AppSettings = {
  cameraDeviceId: null,
  crop: {
    x: 0.5,     // Centered horizontally
    y: 0.5,     // Centered vertically
    scale: 0.8, // 80% of maximum size
    rotation: 0, // 0 degrees (portrait)
  },
  countdownDuration: 5,
  countdownBlurAmount: 20, // 20px blur
  imageSize: 300,
  imageSizeRandomization: 50,
  borderRadius: 12,
  maxImages: 20,
  animationEnabled: true,
  minImageDisplayDuration: 30, // 30 seconds minimum per image
  animationMovementIntensity: 3, // 3px movement
  animationRotationIntensity: 2, // 2 degrees rotation
  animationScaleIntensity: 0.02, // 2% scale
  maxStorageImages: 1000, // 1000 total images
  maxStorageMB: 50, // 50 MB max
  imageBrightness: 100, // 100% = normal
  imageContrast: 100, // 100% = normal
  viewportRotation: 0, // 0 degrees (no rotation)
}

// Singleton instance - shared across all components
let settingsInstance: ReturnType<typeof createSettingsInstance> | null = null

function createSettingsInstance() {
  const settings = useStorage<AppSettings>('museum-app-settings', defaultSettings, localStorage, {
    mergeDefaults: true,
  })

  // Validate and migrate old crop settings format
  if (settings.value.crop) {
    const crop = settings.value.crop as any
    // Check if it has old format (width/height instead of scale)
    if ('width' in crop || 'height' in crop) {
      console.log('Migrating old crop settings format to new A5 format')
      settings.value.crop = {
        x: 0.5,
        y: 0.5,
        scale: 0.8,
        rotation: 0
      }
    }
    // Validate new format has required properties
    if (typeof crop.scale !== 'number' || crop.scale < 0.1 || crop.scale > 1) {
      console.warn('Invalid crop scale, resetting to default')
      settings.value.crop.scale = 0.8
    }
    // Ensure rotation field exists
    if (typeof crop.rotation !== 'number') {
      settings.value.crop.rotation = 0
    }
  }

  const updateSettings = (partial: Partial<AppSettings>) => {
    settings.value = { ...settings.value, ...partial }
  }

  const resetSettings = () => {
    settings.value = { ...defaultSettings }
  }

  const clearAllData = async () => {
    // Clear settings
    localStorage.clear()
    settings.value = { ...defaultSettings }
    
    // Clear images from IndexedDB
    await idbDel('museum-images', customStore)
    
    // Reload the page to reset everything
    window.location.reload()
  }

  return {
    settings,
    updateSettings,
    resetSettings,
    clearAllData,
  }
}

export function useSettings() {
  // Return singleton instance
  if (!settingsInstance) {
    settingsInstance = createSettingsInstance()
  }
  return settingsInstance
}
