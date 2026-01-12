import { ref, watch } from 'vue'
import { createStore, set as idbSet, get as idbGet } from 'idb-keyval'

// Create a custom IndexedDB store
const customStore = createStore('museum-app-db', 'museum-images-store')

// Helper function to calculate display dimensions from aspect ratio and settings
export function calculateDisplayDimensions(aspectRatio: number, baseSize: number, sizeRandomization: number) {
  const randomOffset = (Math.random() - 0.5) * 2 * sizeRandomization
  const size = baseSize + randomOffset
  
  let width: number
  let height: number
  
  if (aspectRatio >= 1) {
    // Landscape or square: width is the base size
    width = size
    height = size / aspectRatio
  } else {
    // Portrait: height is the base size
    height = size
    width = size * aspectRatio
  }
  
  return { width, height }
}

export interface DisplayImage {
  id: string
  dataUrl: string
  x: number
  y: number
  aspectRatio: number // width / height (e.g., 1.5 for 3:2, 0.75 for 3:4)
  rotation: number
  timestamp: number
}

interface StoredImageData {
  images: DisplayImage[]
  backlog: DisplayImage[]
}

// Singleton instance
let imageStoreInstance: ReturnType<typeof createImageStoreInstance> | null = null

function createImageStoreInstance() {
  const images = ref<DisplayImage[]>([])
  const backlog = ref<DisplayImage[]>([])
  const isLoaded = ref(false)

  const { settings } = useSettings()

  // Load from IndexedDB on initialization
  const loadFromStorage = async () => {
    try {
      console.log('[ImageStore] Loading from IndexedDB...')
      const data = await idbGet<StoredImageData>('museum-images', customStore)
      console.log('[ImageStore] Raw data from IndexedDB:', data)
      if (data) {
        console.log('[ImageStore] Found data - images:', data.images?.length, 'backlog:', data.backlog?.length)
        images.value = data.images || []
        backlog.value = data.backlog || []
        console.log('[ImageStore] Loaded images:', images.value.length, 'backlog:', backlog.value.length)
      } else {
        console.log('[ImageStore] No data found in IndexedDB')
      }
    } catch (error) {
      console.error('[ImageStore] Failed to load images:', error)
    } finally {
      isLoaded.value = true
      console.log('[ImageStore] Load complete, isLoaded:', isLoaded.value)
    }
  }

  // Auto-load on creation
  loadFromStorage()

  // Auto-save when images or backlog change
  watch([images, backlog], () => {
    if (isLoaded.value) {
      console.log('[ImageStore] Watch triggered - auto-saving...')
      saveToStorage()
    } else {
      console.log('[ImageStore] Watch triggered but not loaded yet, skipping save')
    }
  }, { deep: true })

  // Compress image to reduce storage size while maintaining aspect ratio
  const compressImage = async (dataUrl: string, maxDimension: number = 800, quality: number = 0.8): Promise<string> => {
    return new Promise((resolve) => {
      const img = new Image()
      img.onload = () => {
        const canvas = document.createElement('canvas')
        let width = img.width
        let height = img.height

        // Scale down proportionally if either dimension exceeds max
        const scale = Math.min(1, maxDimension / Math.max(width, height))
        width = Math.round(width * scale)
        height = Math.round(height * scale)

        canvas.width = width
        canvas.height = height
        const ctx = canvas.getContext('2d')
        
        if (ctx) {
          ctx.drawImage(img, 0, 0, width, height)
          resolve(canvas.toDataURL('image/jpeg', quality))
        } else {
          resolve(dataUrl)
        }
      }
      img.onerror = () => resolve(dataUrl)
      img.src = dataUrl
    })
  }

  // Save to IndexedDB - directly using idb-keyval
  const saveToStorage = async () => {
    try {
      console.log('[ImageStore] Saving to IndexedDB - images:', images.value.length, 'backlog:', backlog.value.length)
      
      // Check storage limits before saving
      const totalImages = images.value.length + backlog.value.length
      if (totalImages > settings.value.maxStorageImages) {
        console.warn(`[ImageStore] Total images (${totalImages}) exceeds limit (${settings.value.maxStorageImages}), removing oldest from backlog`)
        const excess = totalImages - settings.value.maxStorageImages
        backlog.value.splice(0, excess)
      }
      
      // Convert to plain objects to avoid Proxy cloning issues
      const data: StoredImageData = {
        images: JSON.parse(JSON.stringify(images.value)),
        backlog: JSON.parse(JSON.stringify(backlog.value)),
      }
      
      console.log('[ImageStore] Data to save:', { imageCount: data.images.length, backlogCount: data.backlog.length })
      
      // Check size limit
      const dataString = JSON.stringify(data)
      const sizeInMB = new Blob([dataString]).size / (1024 * 1024)
      console.log('[ImageStore] Data size:', sizeInMB.toFixed(2), 'MB')
      
      if (sizeInMB > settings.value.maxStorageMB) {
        console.warn(`[ImageStore] Storage size (${sizeInMB.toFixed(2)}MB) exceeds limit (${settings.value.maxStorageMB}MB), removing oldest from backlog`)
        // Remove images from backlog until under limit
        while (backlog.value.length > 0) {
          backlog.value.shift()
          const newData = {
            images: JSON.parse(JSON.stringify(images.value)),
            backlog: JSON.parse(JSON.stringify(backlog.value)),
          }
          const newSize = new Blob([JSON.stringify(newData)]).size / (1024 * 1024)
          if (newSize <= settings.value.maxStorageMB) {
            break
          }
        }
      }
      
      await idbSet('museum-images', data, customStore)
      console.log('[ImageStore] Save successful!')
    } catch (error) {
      console.error('[ImageStore] Failed to save images:', error)
      
      // If quota exceeded, remove oldest images
      if (error instanceof Error && error.name === 'QuotaExceededError') {
        console.warn('[ImageStore] Quota exceeded, removing images...')
        if (backlog.value.length > 0) {
          backlog.value.shift()
          await saveToStorage()
        } else if (images.value.length > 5) {
          images.value.shift()
          await saveToStorage()
        }
      }
    }
  }

  const addImage = async (dataUrl: string, position: { x: number; y: number }, aspectRatio: number) => {
    console.log('[ImageStore] Adding new image, aspectRatio:', aspectRatio)
    // Compress image before storing
    const compressedDataUrl = await compressImage(dataUrl)
    console.log('[ImageStore] Image compressed')
    
    const newImage: DisplayImage = {
      id: `img-${Date.now()}-${Math.random()}`,
      dataUrl: compressedDataUrl,
      x: position.x,
      y: position.y,
      aspectRatio,
      rotation: Math.random() * 6 - 3,
      timestamp: Date.now(),
    }

    // If we're at max capacity, move oldest to backlog (automatically archived)
    if (images.value.length >= settings.value.maxImages) {
      console.log('[ImageStore] At max capacity, moving oldest to backlog')
      const oldest = images.value[0]
      backlog.value.push(oldest)
      images.value.shift()
    }

    images.value.push(newImage)
    console.log('[ImageStore] Image added, total images:', images.value.length)
    await saveToStorage()
  }

  const removeImage = async (id: string) => {
    // Remove from active images and move to backlog (manual removal via moderation)
    const index = images.value.findIndex(img => img.id === id)
    if (index !== -1) {
      const removed = images.value.splice(index, 1)[0]
      backlog.value.push(removed)
      await saveToStorage()
    }
  }
  
  const deleteFromBacklog = async (id: string) => {
    // Permanently delete from backlog (only way to truly remove)
    const index = backlog.value.findIndex(img => img.id === id)
    if (index !== -1) {
      backlog.value.splice(index, 1)
      await saveToStorage()
    }
  }

  const fillEmptySlots = async (findPosition?: (aspectRatio: number) => { x: number; y: number } | null) => {
    // If we have empty slots and backlog images, fill them
    if (images.value.length < settings.value.maxImages && backlog.value.length > 0) {
      const slotsToFill = Math.min(
        settings.value.maxImages - images.value.length,
        backlog.value.length
      )
      
      console.log(`Filling ${slotsToFill} empty slots from backlog`)
      
      for (let i = 0; i < slotsToFill; i++) {
        // Get random image from backlog
        const randomIndex = Math.floor(Math.random() * backlog.value.length)
        const imageToAdd = backlog.value.splice(randomIndex, 1)[0]
        
        // Try to find a non-colliding position if function provided
        let position = null
        if (findPosition) {
          position = findPosition(imageToAdd.aspectRatio)
        }
        
        // Update timestamp and position if found
        const newImage = {
          ...imageToAdd,
          timestamp: Date.now(),
          ...(position ? { x: position.x, y: position.y } : {}),
        }
        
        images.value.push(newImage)
      }
      
      await saveToStorage()
      return slotsToFill
    }
    return 0
  }

  const rotateOldImages = async (
    onBeforeRotate?: (imageId: string) => Promise<void>,
    findPosition?: (aspectRatio: number) => { x: number; y: number } | null
  ) => {
    if (images.value.length === 0 || backlog.value.length === 0) {
      return
    }

    const now = Date.now()
    const minDuration = settings.value.minImageDisplayDuration * 1000 // Convert seconds to milliseconds

    console.log('Checking for image rotation...', {
      minDuration: settings.value.minImageDisplayDuration,
      activeImages: images.value.length,
      backlogCount: backlog.value.length,
    })

    // Find the oldest image that has been displayed for at least the minimum duration
    const sortedImages = [...images.value].sort((a, b) => a.timestamp - b.timestamp)
    const oldestImage = sortedImages[0]
    const age = now - oldestImage.timestamp

    if (age >= minDuration) {
      console.log(`Rotating oldest image (age: ${Math.round(age / 1000)}s, minimum: ${Math.round(minDuration / 1000)}s)`)
      
      // Trigger exit animation if callback provided
      if (onBeforeRotate) {
        await onBeforeRotate(oldestImage.id)
        // Wait for animation to complete (500ms as per the CSS animation)
        await new Promise(resolve => setTimeout(resolve, 500))
      }
      
      // Find the oldest image in the actual array
      const oldestIndex = images.value.findIndex(img => img.id === oldestImage.id)
      if (oldestIndex !== -1) {
        const removed = images.value[oldestIndex]
        
        // Get random image from backlog
        const randomIndex = Math.floor(Math.random() * backlog.value.length)
        const replacement = backlog.value.splice(randomIndex, 1)[0]
        
        // Try to find a new non-colliding position
        let position = null
        if (findPosition) {
          position = findPosition(replacement.aspectRatio)
        }
        
        // Update replacement with new position (or keep old if no position found) and new timestamp
        const newImage = {
          ...replacement,
          x: position ? position.x : removed.x,
          y: position ? position.y : removed.y,
          timestamp: now,
        }
        
        // Replace the image
        images.value.splice(oldestIndex, 1, newImage)
        backlog.value.push(removed)
        
        console.log('Image rotated with new position:', position ? 'found' : 'reused old position')
        await saveToStorage()
      }
    }
  }

  const clearAllImages = async () => {
    images.value = []
    backlog.value = []
    await saveToStorage()
  }

  const getStorageStats = async () => {
    try {
      // Calculate size of stored data
      const data: StoredImageData = {
        images: JSON.parse(JSON.stringify(images.value)),
        backlog: JSON.parse(JSON.stringify(backlog.value)),
      }
      const dataString = JSON.stringify(data)
      const sizeInBytes = new Blob([dataString]).size
      const sizeInMB = (sizeInBytes / (1024 * 1024)).toFixed(2)
      
      // Get browser storage estimate if available
      let quota = null
      let usage = null
      if (navigator.storage && navigator.storage.estimate) {
        const estimate = await navigator.storage.estimate()
        quota = estimate.quota ? (estimate.quota / (1024 * 1024)).toFixed(2) : null
        usage = estimate.usage ? (estimate.usage / (1024 * 1024)).toFixed(2) : null
      }
      
      return {
        totalImages: images.value.length + backlog.value.length,
        activeImages: images.value.length,
        backlogImages: backlog.value.length,
        sizeInBytes,
        sizeInMB,
        quota,
        usage,
      }
    } catch (error) {
      console.error('Failed to get storage stats:', error)
      return null
    }
  }

  return {
    images,
    backlog,
    isLoaded,
    addImage,
    removeImage,
    deleteFromBacklog,
    fillEmptySlots,
    rotateOldImages,
    clearAllImages,
    getStorageStats,
  }
}

export function useImageStore() {
  if (!imageStoreInstance) {
    imageStoreInstance = createImageStoreInstance()
  }
  return imageStoreInstance
}
