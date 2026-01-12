<template>
  <div class="settings-overlay" @click.self="emit('close')">
    <div class="settings-panel">
      <div class="settings-header">
        <h2>Settings</h2>
        <button class="close-btn" @click="emit('close')">×</button>
      </div>

      <div class="settings-content">
        <!-- Camera Section -->
        <section class="settings-section">
          <h3>Camera</h3>
          
          <div class="camera-preview-container" :style="previewContainerStyle">
            <video 
              ref="previewVideoRef" 
              class="camera-preview"
              :style="previewVideoStyle"
              autoplay 
              muted 
              playsinline
            ></video>
            
            <!-- Crop Rectangle Overlay with A5 format -->
            <div 
              class="crop-overlay"
              :style="cropOverlayStyle"
              @mousedown="startDragMove"
            >
              <!-- A5 format indicator -->
              <div class="crop-label">{{ localSettings.crop.rotation === 90 ? 'A5L' : 'A5' }}</div>
              <!-- Corner handles for proportional resize -->
              <div class="crop-handle corner top-left" @mousedown.stop="startDragResize('top-left', $event)"></div>
              <div class="crop-handle corner top-right" @mousedown.stop="startDragResize('top-right', $event)"></div>
              <div class="crop-handle corner bottom-left" @mousedown.stop="startDragResize('bottom-left', $event)"></div>
              <div class="crop-handle corner bottom-right" @mousedown.stop="startDragResize('bottom-right', $event)"></div>
            </div>
            <!-- Rotation toggle button -->
            <button class="crop-rotate-btn" @click="toggleCropRotation" title="Rotate crop 90°">
              ↻ {{ localSettings.crop.rotation === 90 ? 'Landscape' : 'Portrait' }}
            </button>
          </div>

           <div class="form-group">
             <label>Camera Device</label>
             <select v-model="localSettings.cameraDeviceId" @change="onCameraChange">
               <option :value="null">Default Camera</option>
               <option 
                 v-for="device in availableCameras" 
                 :key="device.deviceId"
                 :value="device.deviceId"
               >
                 {{ device.label || `Camera ${device.deviceId.slice(0, 8)}` }}
               </option>
             </select>
           </div>

           <div class="form-group">
             <label>Display Image Rotation</label>
             <div class="button-group">
               <button 
                 v-for="angle in [0, 90, 180, 270]"
                 :key="angle"
                 @click="localSettings.viewportRotation = angle"
                 :class="{ active: localSettings.viewportRotation === angle }"
                 class="rotation-btn"
               >
                 {{ angle }}°
               </button>
             </div>
           </div>
         </section>

        <!-- Display Settings -->
        <section class="settings-section">
          <h3>Display</h3>
          
          <div class="form-group">
            <label>Countdown Duration (seconds)</label>
            <input 
              type="number" 
              v-model.number="localSettings.countdownDuration"
              min="1"
              max="10"
            />
          </div>

          <div class="form-group">
            <label>Countdown Blur Amount (px)</label>
            <input 
              type="number" 
              v-model.number="localSettings.countdownBlurAmount"
              min="0"
              max="50"
              step="1"
            />
          </div>

          <div class="form-group">
            <label>Image Brightness ({{ localSettings.imageBrightness }}%)</label>
            <input 
              type="range" 
              v-model.number="localSettings.imageBrightness"
              @input="updateSettings({ imageBrightness: localSettings.imageBrightness })"
              min="0"
              max="200"
              step="5"
            />
          </div>

          <div class="form-group">
            <label>Image Contrast ({{ localSettings.imageContrast }}%)</label>
            <input 
              type="range" 
              v-model.number="localSettings.imageContrast"
              @input="updateSettings({ imageContrast: localSettings.imageContrast })"
              min="0"
              max="200"
              step="5"
            />
          </div>

          <div class="form-group">
            <label>Image Size (px)</label>
            <input 
              type="number" 
              v-model.number="localSettings.imageSize"
              min="100"
              max="800"
            />
          </div>

          <div class="form-group">
            <label>Size Randomization (±px)</label>
            <input 
              type="number" 
              v-model.number="localSettings.imageSizeRandomization"
              min="0"
              max="200"
            />
          </div>

          <div class="form-group">
            <label>Border Radius (px)</label>
            <input 
              type="number" 
              v-model.number="localSettings.borderRadius"
              min="0"
              max="50"
            />
          </div>

          <div class="form-group">
            <label>Max Images</label>
            <input 
              type="number" 
              v-model.number="localSettings.maxImages"
              min="1"
              max="100"
            />
          </div>

          <div class="form-group">
            <label>Min Image Display Duration (seconds)</label>
            <input 
              type="number" 
              v-model.number="localSettings.minImageDisplayDuration"
              min="5"
              max="600"
              step="5"
            />
          </div>

          <div class="form-group">
            <label class="checkbox-label">
              <input 
                type="checkbox" 
                v-model="localSettings.animationEnabled"
              />
              Enable Idle Animations
            </label>
          </div>
        </section>

        <!-- Animation Settings -->
        <section class="settings-section" v-if="localSettings.animationEnabled">
          <h3>Animation Intensity</h3>
          
          <div class="form-group">
            <label>Movement (0-10px)</label>
            <input 
              type="number" 
              v-model.number="localSettings.animationMovementIntensity"
              min="0"
              max="10"
              step="0.5"
            />
          </div>

          <div class="form-group">
            <label>Rotation (0-10 degrees)</label>
            <input 
              type="number" 
              v-model.number="localSettings.animationRotationIntensity"
              min="0"
              max="10"
              step="0.5"
            />
          </div>

          <div class="form-group">
            <label>Scale (0-0.1)</label>
            <input 
              type="number" 
              v-model.number="localSettings.animationScaleIntensity"
              min="0"
              max="0.1"
              step="0.01"
            />
          </div>
        </section>

        <!-- Storage Limits -->
        <section class="settings-section">
          <h3>Storage Limits</h3>
          
          <div class="form-group">
            <label>Max Total Images</label>
            <input 
              type="number" 
              v-model.number="localSettings.maxStorageImages"
              min="100"
              max="10000"
              step="100"
            />
          </div>

          <div class="form-group">
            <label>Max Storage Size (MB)</label>
            <input 
              type="number" 
              v-model.number="localSettings.maxStorageMB"
              min="10"
              max="500"
              step="10"
            />
          </div>
        </section>

        <!-- Debug Info -->
        <section class="settings-section debug-section">
          <h3>Storage Statistics</h3>
          
          <div v-if="storageStats" class="debug-info">
            <div class="stat-row">
              <span class="stat-label">Total Images:</span>
              <span class="stat-value">{{ storageStats.totalImages }} / {{ localSettings.maxStorageImages }}</span>
            </div>
            <div class="stat-row">
              <span class="stat-label">Active:</span>
              <span class="stat-value">{{ storageStats.activeImages }}</span>
            </div>
            <div class="stat-row">
              <span class="stat-label">Backlog:</span>
              <span class="stat-value">{{ storageStats.backlogImages }}</span>
            </div>
            <div class="stat-row">
              <span class="stat-label">Storage Used:</span>
              <span class="stat-value">{{ storageStats.sizeInMB }} MB / {{ localSettings.maxStorageMB }} MB</span>
            </div>
            <div class="stat-row" v-if="storageStats.usage && storageStats.quota">
              <span class="stat-label">Browser Storage:</span>
              <span class="stat-value">{{ storageStats.usage }} MB / {{ storageStats.quota }} MB</span>
            </div>
            <div class="stat-progress">
              <div class="progress-bar" :style="{ width: `${storagePercentage}%` }"></div>
            </div>
          </div>
          <button class="btn-secondary" @click="refreshStats">Refresh Stats</button>
          <button class="btn-danger" @click="handleClearAllData">Clear All Data</button>
        </section>
      </div>

      <div class="settings-footer">
        <button class="btn-secondary" @click="resetSettings">Reset to Defaults</button>
        <button class="btn-primary" @click="saveSettings">Save</button>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted, watch, toRef } from 'vue'
import type { AppSettings } from '~/composables/useSettings'
import { A5_ASPECT_RATIO } from '~/composables/useCropOverlay'

const emit = defineEmits<{
  close: []
}>()

const { settings, updateSettings, resetSettings: resetToDefaults, clearAllData } = useSettings()
const { stream, getAvailableCameras, startCamera } = useCamera()
const { getStorageStats } = useImageStore()

const previewVideoRef = ref<HTMLVideoElement>()
const availableCameras = ref<MediaDeviceInfo[]>([])
const localSettings = ref<AppSettings>({ ...settings.value })
const storageStats = ref<any>(null)
const initialized = ref(false)

const draggingMode = ref<'move' | 'resize' | null>(null)
const dragStart = ref({ x: 0, y: 0, startCrop: { x: 0, y: 0, scale: 0 } })

// Use crop overlay composable - pass computed ref for reactivity
const cropRef = computed(() => localSettings.value.crop)
const { videoBounds, videoLoaded, cropDimensions, cropOverlayStyle, updateVideoBounds } = useCropOverlay(
  previewVideoRef,
  cropRef
)

const storagePercentage = computed(() => {
  if (!storageStats.value) return 0
  return Math.min(100, (parseFloat(storageStats.value.sizeInMB) / localSettings.value.maxStorageMB) * 100)
})

const previewContainerStyle = computed(() => {
  return {}
})

const previewVideoStyle = computed(() => {
  return {}
})

// Reload settings when overlay opens
onMounted(async () => {
  if (!initialized.value) {
    // Ensure all fields have defaults
    localSettings.value = {
      ...settings.value,
      viewportRotation: settings.value.viewportRotation ?? 0,
    }
    initialized.value = true
  }
  availableCameras.value = await getAvailableCameras()
  
  if (stream.value && previewVideoRef.value) {
    previewVideoRef.value.srcObject = stream.value
    previewVideoRef.value.addEventListener('loadedmetadata', updateVideoBounds, { once: true })
  }
  
  storageStats.value = await getStorageStats()
})

// Connect stream to preview
watch(stream, (newStream) => {
  if (newStream && previewVideoRef.value) {
    previewVideoRef.value.srcObject = newStream
    previewVideoRef.value.addEventListener('loadedmetadata', updateVideoBounds, { once: true })
  }
}, { immediate: true })

const refreshStats = async () => {
  storageStats.value = await getStorageStats()
}

const onCameraChange = async () => {
  updateSettings({ cameraDeviceId: localSettings.value.cameraDeviceId })
  await startCamera()
}

// Drag to move crop area
const startDragMove = (event: MouseEvent) => {
  event.preventDefault()
  draggingMode.value = 'move'
  dragStart.value = {
    x: event.clientX,
    y: event.clientY,
    startCrop: { ...localSettings.value.crop }
  }

  const onMouseMove = (e: MouseEvent) => {
    if (draggingMode.value !== 'move') return

    const bounds = videoBounds.value
    if (bounds.width === 0 || bounds.height === 0) return

    const deltaX = (e.clientX - dragStart.value.x) / bounds.width
    const deltaY = (e.clientY - dragStart.value.y) / bounds.height

    const dims = cropDimensions.value
    const halfWidth = (dims.width / bounds.width) / 2
    const halfHeight = (dims.height / bounds.height) / 2

    localSettings.value.crop = {
      ...localSettings.value.crop,
      x: Math.max(halfWidth, Math.min(1 - halfWidth, dragStart.value.startCrop.x + deltaX)),
      y: Math.max(halfHeight, Math.min(1 - halfHeight, dragStart.value.startCrop.y + deltaY))
    }
  }

  const onMouseUp = () => {
    draggingMode.value = null
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

// Drag to resize crop area (maintains A5 ratio)
const startDragResize = (corner: string, event: MouseEvent) => {
  event.preventDefault()
  draggingMode.value = 'resize'
  dragStart.value = {
    x: event.clientX,
    y: event.clientY,
    startCrop: { ...localSettings.value.crop }
  }

  const onMouseMove = (e: MouseEvent) => {
    if (draggingMode.value !== 'resize') return

    const bounds = videoBounds.value
    if (bounds.width === 0 || bounds.height === 0) return

    // Calculate distance from center
    const deltaX = e.clientX - dragStart.value.x
    const deltaY = e.clientY - dragStart.value.y
    
     // Use the larger delta for proportional scaling
     const delta = Math.max(Math.abs(deltaX), Math.abs(deltaY))
     const scaleDelta = (delta / Math.max(bounds.width, bounds.height)) * 2.5
    
    // Determine direction based on corner movement
    // For top-left/bottom-right: positive delta = increase
    // For top-right/bottom-left: need to check actual direction
    let direction = 1
    if (corner === 'top-left') {
      direction = (deltaX < 0 || deltaY < 0) ? 1 : -1
    } else if (corner === 'top-right') {
      direction = (deltaX > 0 || deltaY < 0) ? 1 : -1
    } else if (corner === 'bottom-left') {
      direction = (deltaX < 0 || deltaY > 0) ? 1 : -1
    } else if (corner === 'bottom-right') {
      direction = (deltaX > 0 || deltaY > 0) ? 1 : -1
    }
    
    const newScale = Math.max(0.1, Math.min(1, dragStart.value.startCrop.scale + scaleDelta * direction))
    localSettings.value.crop = {
      ...localSettings.value.crop,
      scale: newScale
    }
  }

  const onMouseUp = () => {
    draggingMode.value = null
    document.removeEventListener('mousemove', onMouseMove)
    document.removeEventListener('mouseup', onMouseUp)
  }

  document.addEventListener('mousemove', onMouseMove)
  document.addEventListener('mouseup', onMouseUp)
}

const saveSettings = () => {
  updateSettings(localSettings.value)
  emit('close')
}

const resetSettings = () => {
  resetToDefaults()
  localSettings.value = { ...settings.value }
}

const handleClearAllData = async () => {
  if (confirm('Are you sure you want to clear all data? This will delete all images and reset settings. This action cannot be undone.')) {
    await clearAllData()
  }
}

const toggleCropRotation = () => {
  localSettings.value.crop.rotation = localSettings.value.crop.rotation === 0 ? 90 : 0
}
</script>

<style scoped>
.settings-overlay {
  position: fixed;
  top: 0;
  left: 0;
  width: 100vw;
  height: 100vh;
  background: rgba(0, 0, 0, 0.8);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 1000;
}

.settings-panel {
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border: 2px solid #00A8E1;
  border-radius: 16px;
  width: 90%;
  max-width: 700px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 60px rgba(0, 168, 225, 0.3);
}

.settings-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  border-bottom: 2px solid #00A8E1;
}

.settings-header h2 {
  margin: 0;
  color: #00A8E1;
  font-size: 1.8rem;
  font-weight: 600;
}

.close-btn {
  background: none;
  border: none;
  color: #E6007E;
  font-size: 2rem;
  cursor: pointer;
  width: 40px;
  height: 40px;
  display: flex;
  align-items: center;
  justify-content: center;
  border-radius: 8px;
  transition: background 0.2s;
}

.close-btn:hover {
  background: rgba(230, 0, 126, 0.1);
}

.settings-content {
  overflow-y: auto;
  overflow-x: hidden;
  padding: 24px;
}

.settings-section {
  margin-bottom: 32px;
}

.settings-section h3 {
  color: #E6007E;
  margin: 0 0 16px 0;
  font-size: 1.3rem;
}

.camera-preview-container {
  position: relative;
  width: 100%;
  height: 400px;
  background: #000;
  border-radius: 8px;
  overflow: hidden;
  margin-bottom: 16px;
}

.camera-preview {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
}

.crop-overlay {
  position: absolute;
  border: 3px solid #00A8E1;
  box-shadow: 0 0 0 9999px rgba(0, 0, 0, 0.5);
  cursor: move;
  display: flex;
  align-items: center;
  justify-content: center;
}

.crop-label {
  color: #00A8E1;
  font-size: 2rem;
  font-weight: bold;
  text-shadow: 0 0 10px rgba(0, 0, 0, 0.8);
  pointer-events: none;
  user-select: none;
}

.crop-rotate-btn {
  position: absolute;
  bottom: 12px;
  right: 12px;
  background: #E6007E;
  color: white;
  border: none;
  border-radius: 6px;
  padding: 8px 12px;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  z-index: 10;
  transition: all 0.2s;
}

.crop-rotate-btn:hover {
  background: #ff0088;
  transform: scale(1.05);
}

.crop-handle {
  position: absolute;
  width: 16px;
  height: 16px;
  background: #E6007E;
  border: 2px solid white;
  border-radius: 50%;
}

.crop-handle.corner { cursor: nwse-resize; }
.crop-handle.top-left { top: -8px; left: -8px; }
.crop-handle.top-right { top: -8px; right: -8px; cursor: nesw-resize; }
.crop-handle.bottom-left { bottom: -8px; left: -8px; cursor: nesw-resize; }
.crop-handle.bottom-right { bottom: -8px; right: -8px; }

.form-group {
  margin-bottom: 16px;
}

.form-group label {
  display: block;
  color: #fff;
  margin-bottom: 8px;
  font-size: 0.95rem;
}

.form-group input,
.form-group select {
  width: 100%;
  padding: 10px 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid #00A8E1;
  border-radius: 6px;
  color: #fff;
  font-size: 1rem;
  box-sizing: border-box;
}

.form-group input:focus,
.form-group select:focus {
  outline: none;
  border-color: #E6007E;
  box-shadow: 0 0 0 3px rgba(230, 0, 126, 0.2);
}

.checkbox-label {
  display: flex;
  align-items: center;
  gap: 8px;
  cursor: pointer;
}

.checkbox-label input[type="checkbox"] {
  width: auto;
  cursor: pointer;
}

.button-group {
  display: flex;
  gap: 8px;
  flex-wrap: wrap;
}

.rotation-btn {
  padding: 8px 12px;
  background: rgba(255, 255, 255, 0.1);
  border: 1px solid #00A8E1;
  border-radius: 6px;
  color: #fff;
  cursor: pointer;
  font-size: 0.9rem;
  font-weight: 600;
  transition: all 0.2s;
}

.rotation-btn:hover {
  background: rgba(0, 168, 225, 0.2);
}

.rotation-btn.active {
  background: #00A8E1;
  color: #000;
}

.settings-footer {
  padding: 24px;
  border-top: 2px solid #00A8E1;
  display: flex;
  justify-content: space-between;
  gap: 12px;
}

.btn-primary,
.btn-secondary,
.btn-danger {
  padding: 12px 24px;
  border: none;
  border-radius: 8px;
  font-size: 1rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-primary {
  background: linear-gradient(135deg, #00A8E1, #0088b3);
  color: white;
  flex: 1;
}

.btn-primary:hover {
  transform: translateY(-2px);
  box-shadow: 0 4px 12px rgba(0, 168, 225, 0.4);
}

.btn-secondary {
  background: rgba(230, 0, 126, 0.2);
  color: #E6007E;
  border: 1px solid #E6007E;
}

.btn-secondary:hover {
  background: rgba(230, 0, 126, 0.3);
}

.btn-danger {
  background: rgba(255, 0, 0, 0.2);
  color: #ff4444;
  border: 1px solid #ff4444;
  margin-top: 12px;
  width: 100%;
}

.btn-danger:hover {
  background: rgba(255, 0, 0, 0.3);
  transform: translateY(-1px);
}

/* Slider styles */
input[type="range"] {
  width: 100%;
  height: 6px;
  background: rgba(255, 255, 255, 0.2);
  border-radius: 3px;
  outline: none;
  padding: 0;
  cursor: pointer;
}

input[type="range"]::-webkit-slider-thumb {
  -webkit-appearance: none;
  appearance: none;
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(135deg, #00A8E1, #E6007E);
  cursor: pointer;
  border: 2px solid white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

input[type="range"]::-moz-range-thumb {
  width: 18px;
  height: 18px;
  border-radius: 50%;
  background: linear-gradient(135deg, #00A8E1, #E6007E);
  cursor: pointer;
  border: 2px solid white;
  box-shadow: 0 2px 4px rgba(0, 0, 0, 0.3);
}

input[type="range"]::-webkit-slider-thumb:hover {
  transform: scale(1.2);
}

input[type="range"]::-moz-range-thumb:hover {
  transform: scale(1.2);
}

.debug-section {
  background: rgba(0, 168, 225, 0.05);
  border: 1px solid rgba(0, 168, 225, 0.2);
  border-radius: 8px;
  padding: 16px;
}

.debug-info {
  margin-bottom: 16px;
}

.stat-row {
  display: flex;
  justify-content: space-between;
  padding: 8px 0;
  border-bottom: 1px solid rgba(255, 255, 255, 0.1);
}

.stat-row:last-child {
  border-bottom: none;
}

.stat-label {
  color: rgba(255, 255, 255, 0.7);
  font-size: 0.9rem;
}

.stat-value {
  color: #00A8E1;
  font-weight: 600;
  font-size: 0.9rem;
}

.stat-progress {
  margin-top: 12px;
  height: 8px;
  background: rgba(0, 0, 0, 0.3);
  border-radius: 4px;
  overflow: hidden;
}

.progress-bar {
  height: 100%;
  background: linear-gradient(90deg, #00A8E1, #E6007E);
  transition: width 0.3s ease;
}
</style>
