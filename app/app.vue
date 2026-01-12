<template>
  <div class="app-container">
    <!-- Main Display -->
    <div class="image-wall">
      <!-- Countdown Circle -->
      <CountdownCircle
        v-if="showCountdown && pendingImage"
        :duration="settings.countdownDuration"
        :x="pendingImage.position.x"
        :y="pendingImage.position.y"
        :aspect-ratio="pendingImage.aspectRatio"
        :image-data-url="pendingImage.dataUrl"
        @complete="onCountdownComplete"
      />

      <DisplayImage
        v-for="image in images"
        :key="image.id"
        :ref="(el) => imageRefs.set(image.id, el)"
        :image="image"
        :border-radius="settings.borderRadius"
        :animation-enabled="settings.animationEnabled"
      />
    </div>

    <!-- Settings Overlay -->
    <SettingsOverlay
      v-if="showSettings"
      @close="showSettings = false"
    />

    <!-- Moderation View -->
    <ModerationView
      v-if="showModeration"
      @close="showModeration = false"
    />

    <!-- Help Overlay with Camera Preview -->
    <div v-if="showHelp" class="help-overlay">
      <div class="help-content">
        <h2>Keyboard Shortcuts</h2>
        <ul>
          <li><kbd>H</kbd> - Toggle help</li>
          <li><kbd>S</kbd> - Open settings</li>
          <li><kbd>M</kbd> - Open moderation</li>
          <li><kbd>↑</kbd> - Capture photo</li>
        </ul>
        
         <div class="camera-preview-small">
           <h3>Camera Preview</h3>
           <div class="preview-container" :style="helpPreviewContainerStyle">
             <video 
               ref="helpVideoRef" 
               class="preview-video"
               :style="helpPreviewVideoStyle"
               autoplay 
               muted 
               playsinline
             ></video>
             <!-- Crop overlay -->
             <div class="crop-preview-overlay" :style="helpCropOverlayStyle"></div>
           </div>
         </div>
      </div>
    </div>

    <!-- Hidden canvas for photo capture -->
    <canvas ref="canvasRef" style="display: none"></canvas>
    <!-- Single shared video element -->
    <video ref="videoRef" style="display: none" autoplay muted playsinline></video>
  </div>
</template>

<script setup lang="ts">
import { ref, watch, onMounted, computed, nextTick } from 'vue'
import { useMagicKeys, useWindowSize, useIntervalFn } from '@vueuse/core'
import { calculateDisplayDimensions } from '~/composables/useImageStore'
import { A5_ASPECT_RATIO } from '~/composables/useCropOverlay'
import '~/assets/main.css'

const { settings } = useSettings()
const { images, backlog, addImage, fillEmptySlots, rotateOldImages } = useImageStore()
const { videoRef, canvasRef, stream, startCamera, capturePhoto } = useCamera()
const { findNonCollidingPosition } = useCollisionDetection()
const { width: windowWidth, height: windowHeight } = useWindowSize()

const showSettings = ref(false)
const showModeration = ref(false)
const showHelp = ref(true)
const helpVideoRef = ref<HTMLVideoElement>()
const showCountdown = ref(false)
const pendingImage = ref<{
  dataUrl: string
  position: { x: number; y: number }
  aspectRatio: number
} | null>(null)
const imageRefs = new Map<string, any>()

// Simple crop overlay style for help preview (without full composable)
const helpCropOverlayStyle = ref<Record<string, string>>({ display: 'none' })

const helpPreviewContainerStyle = computed(() => {
  return {}
})

const helpPreviewVideoStyle = computed(() => {
  return {}
})

const getEffectiveAspectRatio = (cropRotation: number) => {
  return cropRotation === 90 ? 1 / A5_ASPECT_RATIO : A5_ASPECT_RATIO
}

const updateHelpCropOverlay = () => {
  const video = helpVideoRef.value
  if (!video || video.videoWidth === 0 || video.videoHeight === 0) {
    helpCropOverlayStyle.value = { display: 'none' }
    return
  }

  const container = video.parentElement
  if (!container) return

  // Calculate video bounds (accounting for object-fit: contain)
  const videoAspect = video.videoWidth / video.videoHeight
  const containerAspect = container.clientWidth / container.clientHeight
  
  let videoBounds = { x: 0, y: 0, width: 0, height: 0 }
  if (videoAspect > containerAspect) {
    // Letterboxed (black bars top/bottom)
    const renderedHeight = container.clientWidth / videoAspect
    const offsetY = (container.clientHeight - renderedHeight) / 2
    videoBounds = { x: 0, y: offsetY, width: container.clientWidth, height: renderedHeight }
  } else {
    // Pillarboxed (black bars left/right)
    const renderedWidth = container.clientHeight * videoAspect
    const offsetX = (container.clientWidth - renderedWidth) / 2
    videoBounds = { x: offsetX, y: 0, width: renderedWidth, height: container.clientHeight }
  }

  const effectiveRatio = getEffectiveAspectRatio(settings.value.crop.rotation)

  // Calculate maximum A5 crop that fits in video bounds
  let maxWidth, maxHeight
  if (videoBounds.width / videoBounds.height > effectiveRatio) {
    maxHeight = videoBounds.height
    maxWidth = maxHeight * effectiveRatio
  } else {
    maxWidth = videoBounds.width
    maxHeight = maxWidth / effectiveRatio
  }

  // Apply scale from settings
  const cropWidth = maxWidth * settings.value.crop.scale
  const cropHeight = maxHeight * settings.value.crop.scale

  // Calculate center position
  const centerX = videoBounds.x + settings.value.crop.x * videoBounds.width
  const centerY = videoBounds.y + settings.value.crop.y * videoBounds.height

  helpCropOverlayStyle.value = {
    left: `${centerX - cropWidth / 2}px`,
    top: `${centerY - cropHeight / 2}px`,
    width: `${cropWidth}px`,
    height: `${cropHeight}px`,
  }
}

const keys = useMagicKeys()

// Keyboard shortcuts - block photo capture while countdown is active
watch(() => keys.h.value, (pressed) => {
  if (pressed) {
    showHelp.value = !showHelp.value
    if (showHelp.value) {
      showSettings.value = false
      showModeration.value = false
    }
  }
})

watch(() => keys.s.value, (pressed) => {
  if (pressed) {
    showSettings.value = !showSettings.value
    if (showSettings.value) {
      showHelp.value = false
      showModeration.value = false
    }
  }
})

watch(() => keys.m.value, (pressed) => {
  if (pressed) {
    showModeration.value = !showModeration.value
    if (showModeration.value) {
      showHelp.value = false
      showSettings.value = false
    }
  }
})

watch(() => keys.arrowup.value, (pressed) => {
  if (pressed && !showCountdown.value) {
    capturePhotoWithCountdown()
  }
})

// Connect video stream to both hidden video and help preview
watch(stream, (newStream) => {
  if (newStream) {
    if (videoRef.value) {
      videoRef.value.srcObject = newStream
    }
    if (helpVideoRef.value) {
      helpVideoRef.value.srcObject = newStream
    }
  }
}, { immediate: true })

// When help overlay is shown, connect stream to help video
watch(showHelp, async (isShown) => {
  if (isShown && stream.value) {
    // Wait for next tick to ensure DOM is updated
    await nextTick()
    if (helpVideoRef.value) {
      console.log('Connecting stream to help video')
      helpVideoRef.value.srcObject = stream.value
      // Add loadedmetadata listener to update crop overlay when video loads
      helpVideoRef.value.addEventListener('loadedmetadata', () => {
        console.log('Help video metadata loaded')
        updateHelpCropOverlay()
      }, { once: true })
      // If video already has metadata, update immediately
      if (helpVideoRef.value.videoWidth > 0) {
        console.log('Help video already has metadata, updating crop overlay')
        updateHelpCropOverlay()
      }
    } else {
      console.warn('Help video ref not available')
    }
  }
})

// Watch crop settings changes to update help overlay
watch(() => settings.value.crop, () => {
  if (showHelp.value && helpVideoRef.value && helpVideoRef.value.videoWidth > 0) {
    updateHelpCropOverlay()
  }
}, { deep: true })

// Start camera on mount and keep it running
onMounted(async () => {
  await startCamera()
})

// Rotate old images and fill empty slots
// Check every 10 seconds
useIntervalFn(() => {
  // First, try to fill empty slots from backlog
  fillEmptySlots((aspectRatio: number) => {
    return findNonCollidingPosition(
      images.value,
      aspectRatio,
      windowWidth.value,
      windowHeight.value
    )
  })
  
  // Then rotate old images if needed
  rotateOldImages(
    async (imageId: string) => {
      // Trigger exit animation for the image being rotated
      const imageComponent = imageRefs.get(imageId)
      if (imageComponent && typeof imageComponent.startRemoveAnimation === 'function') {
        imageComponent.startRemoveAnimation()
      }
    },
    (aspectRatio: number) => {
      // Find a new random position for the replacement image
      return findNonCollidingPosition(
        images.value,
        aspectRatio,
        windowWidth.value,
        windowHeight.value
      )
    }
  )
}, 10000) // Check every 10 seconds

const capturePhotoWithCountdown = () => {
  // Use rotated aspect ratio for all captures
  const cropAspectRatio = getEffectiveAspectRatio(settings.value.crop.rotation)

  // Find non-colliding position using aspect ratio
  let position = findNonCollidingPosition(
    images.value,
    cropAspectRatio,
    windowWidth.value,
    windowHeight.value
  )

  // If no space found and we have images, remove oldest and try again
  if (!position && images.value.length > 0) {
    console.log('Display full, removing oldest image to make space')
    const oldest = images.value[0]
    backlog.value.push(oldest)
    images.value.shift()
    
    // Try again with one less image
    position = findNonCollidingPosition(
      images.value,
      cropAspectRatio,
      windowWidth.value,
      windowHeight.value
    )
  }

  // If still no position, place it randomly anyway
  if (!position) {
    console.warn('Could not find non-colliding position, placing randomly')
    // Calculate approximate dimensions for margin calculation
    const dims = calculateDisplayDimensions(cropAspectRatio, settings.value.imageSize, 0)
    const marginX = dims.width / 2 + 20
    const marginY = dims.height / 2 + 20
    position = {
      x: marginX + Math.random() * (windowWidth.value - 2 * marginX),
      y: marginY + Math.random() * (windowHeight.value - 2 * marginY),
    }
  }

  // Capture the photo immediately
  const photoDataUrl = capturePhoto(settings.value.crop)
  if (photoDataUrl) {
    // Store the pending image data with aspect ratio
    pendingImage.value = {
      dataUrl: photoDataUrl,
      position,
      aspectRatio: cropAspectRatio,
    }
    
    // Show countdown
    showCountdown.value = true
  }
}

const onCountdownComplete = () => {
  showCountdown.value = false
  
  // Add the image after countdown completes
  if (pendingImage.value) {
    addImage(
      pendingImage.value.dataUrl,
      pendingImage.value.position,
      pendingImage.value.aspectRatio
    )
    pendingImage.value = null
  }
}
</script>

<style scoped>
.app-container {
  width: 100vw;
  height: 100vh;
  overflow: hidden;
  position: relative;
}

.image-wall {
  width: 100%;
  height: 100%;
  background-color: #000;
  position: relative;
}

.help-overlay {
  position: fixed;
  top: 20px;
  left: 20px;
  z-index: 1000;
  pointer-events: none;
}

.help-content {
  background: rgba(0, 0, 0, 0.9);
  color: white;
  padding: 20px;
  border-radius: 8px;
}

.help-content h2 {
  margin: 0 0 15px 0;
  font-size: 1.2rem;
}

.help-content ul {
  list-style: none;
  padding: 0;
  margin: 0;
}

.help-content li {
  margin: 8px 0;
  display: flex;
  align-items: center;
  gap: 10px;
}

.help-content kbd {
  background: #333;
  padding: 4px 8px;
  border-radius: 4px;
  font-family: monospace;
  font-size: 0.9rem;
  min-width: 30px;
  text-align: center;
  display: inline-block;
}

.camera-preview-small {
  margin-top: 20px;
  padding-top: 20px;
  border-top: 1px solid rgba(255, 255, 255, 0.2);
}

.camera-preview-small h3 {
  margin: 0 0 10px 0;
  font-size: 1rem;
  color: rgba(255, 255, 255, 0.8);
}

.preview-container {
  position: relative;
  width: 300px;
  height: 225px;
  background: #000;
  border-radius: 8px;
  overflow: hidden;
}

.preview-video {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  display: block;
  object-fit: contain;
}

.crop-preview-overlay {
  position: absolute;
  border: 2px solid #00ff00;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.5);
  pointer-events: none;
}
</style>
