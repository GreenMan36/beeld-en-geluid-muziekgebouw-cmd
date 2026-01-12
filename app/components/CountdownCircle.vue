<template>
  <div class="countdown-container" :style="containerStyle">
    <!-- Blurred preview image as circle -->
    <div class="blur-preview" :style="blurStyle">
      <img :src="imageDataUrl" alt="Preview" class="blur-image" />
    </div>
    
    <!-- Countdown circle on top -->
    <div class="countdown-circle" :style="circleStyle">
      <span class="countdown-number">{{ currentCount }}</span>
    </div>
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useIntervalFn } from '@vueuse/core'
import { calculateDisplayDimensions } from '~/composables/useImageStore'

interface Props {
  duration: number
  x: number
  y: number
  aspectRatio: number
  imageDataUrl: string
}

const props = defineProps<Props>()
const emit = defineEmits<{
  complete: []
}>()

const { settings } = useSettings()
const currentCount = ref(props.duration)
const scale = ref(1)
const glowScale = ref(1)

// Calculate display dimensions from aspect ratio and current settings
const displayDimensions = computed(() => 
  calculateDisplayDimensions(
    props.aspectRatio,
    settings.value.imageSize,
    0
  )
)

// Use the smaller dimension as the base size for the countdown circle
const effectiveSize = computed(() => Math.min(displayDimensions.value.width, displayDimensions.value.height))

const containerStyle = computed(() => ({
  left: `${props.x}px`,
  top: `${props.y}px`,
  transform: `translate(-50%, -50%) scale(${scale.value})`,
}))

const circleStyle = computed(() => ({
  width: `${effectiveSize.value * 0.3}px`,
  height: `${effectiveSize.value * 0.3}px`,
}))

const blurStyle = computed(() => ({
  width: `${effectiveSize.value * 0.6}px`,
  height: `${effectiveSize.value * 0.6}px`,
  filter: `blur(${settings.value.countdownBlurAmount}px) brightness(120%) saturate(150%)`,
  transform: `scale(${glowScale.value})`,
}))

const { pause } = useIntervalFn(() => {
  currentCount.value--
  if (currentCount.value <= 0) {
    pause()
    emit('complete')
  }
}, 1000)

// Initial pop animation
onMounted(() => {
  scale.value = 1.3
  setTimeout(() => {
    scale.value = 1
  }, 200)
  
  // Pulsing glow animation
  setInterval(() => {
    glowScale.value = 1.05
    setTimeout(() => {
      glowScale.value = 1
    }, 500)
  }, 1000)
})
</script>

<style scoped>
.countdown-container {
  position: absolute;
  z-index: 100;
  transition: transform 0.2s cubic-bezier(0.34, 1.56, 0.64, 1);
  display: flex;
  align-items: center;
  justify-content: center;
}

.blur-preview {
  position: absolute;
  overflow: hidden;
  opacity: 0.9;
  border-radius: 50%;
  transition: transform 0.5s ease-in-out;
}

.blur-image {
  width: 100%;
  height: 100%;
  object-fit: cover;
}

.countdown-circle {
  position: relative;
  border-radius: 50%;
  background: rgba(255, 255, 255, 0.95);
  display: flex;
  align-items: center;
  justify-content: center;
  z-index: 10;
}

.countdown-number {
  font-size: 3rem;
  font-weight: bold;
  color: #000;
}
</style>
