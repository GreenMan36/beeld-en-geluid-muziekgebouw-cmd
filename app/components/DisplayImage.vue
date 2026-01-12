<template>
  <div 
    class="display-image" 
    :class="{ 'removing': isRemoving }"
    :style="imageStyle"
  >
    <img :src="image.dataUrl" :alt="`Museum image ${image.id}`" />
  </div>
</template>

<script setup lang="ts">
import { ref, computed, onMounted } from 'vue'
import { useRafFn } from '@vueuse/core'
import type { DisplayImage } from '~/composables/useImageStore'
import { calculateDisplayDimensions } from '~/composables/useImageStore'

interface Props {
  image: DisplayImage
  borderRadius: number
  animationEnabled: boolean
}

const props = defineProps<Props>()
const { settings } = useSettings()

// Calculate display dimensions from aspect ratio and current settings
const displayDimensions = computed(() => 
  calculateDisplayDimensions(
    props.image.aspectRatio,
    settings.value.imageSize,
    0 // No randomization for existing images - use base size
  )
)

const isRemoving = ref(false)
const spawnScale = ref(0)
const animationOffset = ref({ x: 0, y: 0, rotation: 0, scale: 0 })
const animationTime = ref(Math.random() * Math.PI * 2) // Random start phase
const animationSpeed = ref(0.5 + Math.random() * 0.5) // Random speed 0.5-1.0
const animationPattern = ref({
  movementPhaseX: Math.random() * Math.PI * 2,
  movementPhaseY: Math.random() * Math.PI * 2,
  rotationPhase: Math.random() * Math.PI * 2,
  scalePhase: Math.random() * Math.PI * 2,
})

const imageStyle = computed(() => ({
  left: `${props.image.x}px`,
  top: `${props.image.y}px`,
  width: `${displayDimensions.value.width}px`,
  height: `${displayDimensions.value.height}px`,
  transform: `
    translate(-50%, -50%) 
    translate(${animationOffset.value.x}px, ${animationOffset.value.y}px)
    rotate(${props.image.rotation + animationOffset.value.rotation + (settings.value.viewportRotation ?? 0)}deg)
    scale(${spawnScale.value * (1 + animationOffset.value.scale)})
  `,
  borderRadius: `${props.borderRadius}px`,
  filter: `brightness(${settings.value.imageBrightness}%) contrast(${settings.value.imageContrast}%)`,
}))

// Spawn animation: 0 -> 1.1 -> 1.0
onMounted(() => {
  const duration = 400
  const startTime = Date.now()
  
  const animate = () => {
    const elapsed = Date.now() - startTime
    const progress = Math.min(elapsed / duration, 1)
    
    if (progress < 0.5) {
      // 0 -> 1.1 in first half
      spawnScale.value = (progress * 2) * 1.1
    } else {
      // 1.1 -> 1.0 in second half
      const secondHalfProgress = (progress - 0.5) * 2
      spawnScale.value = 1.1 - (secondHalfProgress * 0.1)
    }
    
    if (progress < 1) {
      requestAnimationFrame(animate)
    } else {
      spawnScale.value = 1
    }
  }
  
  animate()
})

// Idle animation with randomized patterns
if (props.animationEnabled) {
  useRafFn(() => {
    animationTime.value += 0.01 * animationSpeed.value
    
    // Each image gets unique movement patterns
    animationOffset.value = {
      x: Math.sin(animationTime.value + animationPattern.value.movementPhaseX) * settings.value.animationMovementIntensity,
      y: Math.sin(animationTime.value * 1.3 + animationPattern.value.movementPhaseY) * settings.value.animationMovementIntensity,
      rotation: Math.sin(animationTime.value * 0.7 + animationPattern.value.rotationPhase) * settings.value.animationRotationIntensity,
      scale: Math.sin(animationTime.value * 0.9 + animationPattern.value.scalePhase) * settings.value.animationScaleIntensity,
    }
  })
}

defineExpose({
  startRemoveAnimation: () => {
    isRemoving.value = true
  }
})
</script>

<style scoped>
.display-image {
  position: absolute;
  overflow: hidden;
  transition: transform 0.4s cubic-bezier(0.34, 1.56, 0.64, 1);
  will-change: transform;
}

.display-image.removing {
  animation: fadeZoomOut 0.5s ease-out forwards;
}

.display-image img {
  width: 100%;
  height: 100%;
  object-fit: cover;
  display: block;
}

@keyframes fadeZoomOut {
  to {
    opacity: 0;
    transform: translate(-50%, -50%) scale(0);
  }
}
</style>
