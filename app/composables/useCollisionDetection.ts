import { ref } from 'vue'
import type { DisplayImage } from './useImageStore'
import { calculateDisplayDimensions } from './useImageStore'

interface BoundingBox {
  x: number
  y: number
  width: number
  height: number
}

interface Circle {
  x: number
  y: number
  radius: number
}

export function useCollisionDetection() {
  const { settings } = useSettings()
  
  // Helper to get display dimensions for an image
  const getDisplayDimensions = (image: DisplayImage) => {
    return calculateDisplayDimensions(
      image.aspectRatio,
      settings.value.imageSize,
      0 // No randomization for collision detection
    )
  }
  
  const isCircular = (borderRadius: number, width: number, height: number): boolean => {
    // If border radius is >= half the smaller dimension, treat as circular
    const minDimension = Math.min(width, height)
    return borderRadius >= minDimension / 2
  }

  const checkCircleCollision = (c1: Circle, c2: Circle, margin: number = 10): boolean => {
    const dx = c1.x - c2.x
    const dy = c1.y - c2.y
    const distance = Math.sqrt(dx * dx + dy * dy)
    return distance < (c1.radius + c2.radius + margin)
  }

  const checkBoxCollision = (box1: BoundingBox, box2: BoundingBox, margin: number = 10): boolean => {
    return !(
      box1.x + box1.width + margin < box2.x ||
      box1.x > box2.x + box2.width + margin ||
      box1.y + box1.height + margin < box2.y ||
      box1.y > box2.y + box2.height + margin
    )
  }

  const checkCollision = (
    img1: DisplayImage, 
    img2: DisplayImage, 
    borderRadius: number
  ): boolean => {
    const dims1 = getDisplayDimensions(img1)
    const dims2 = getDisplayDimensions(img2)
    
    const circular1 = isCircular(borderRadius, dims1.width, dims1.height)
    const circular2 = isCircular(borderRadius, dims2.width, dims2.height)

    // Both circular - use circle collision
    if (circular1 && circular2) {
      return checkCircleCollision(
        { x: img1.x, y: img1.y, radius: Math.min(dims1.width, dims1.height) / 2 },
        { x: img2.x, y: img2.y, radius: Math.min(dims2.width, dims2.height) / 2 }
      )
    }

    // Both rectangular - use box collision
    if (!circular1 && !circular2) {
      const box1: BoundingBox = {
        x: img1.x - dims1.width / 2,
        y: img1.y - dims1.height / 2,
        width: dims1.width,
        height: dims1.height,
      }
      const box2: BoundingBox = {
        x: img2.x - dims2.width / 2,
        y: img2.y - dims2.height / 2,
        width: dims2.width,
        height: dims2.height,
      }
      return checkBoxCollision(box1, box2)
    }

    // Mixed: circle and box - approximate with circle around box
    const circle = circular1 ? 
      { x: img1.x, y: img1.y, radius: Math.min(dims1.width, dims1.height) / 2 } :
      { x: img2.x, y: img2.y, radius: Math.min(dims2.width, dims2.height) / 2 }
    
    const boxImg = circular1 ? img2 : img1
    const boxDims = circular1 ? dims2 : dims1
    // Use diagonal distance for box as effective radius
    const boxRadius = Math.sqrt(boxDims.width * boxDims.width + boxDims.height * boxDims.height) / 2
    const boxCircle = { x: boxImg.x, y: boxImg.y, radius: boxRadius }
    
    return checkCircleCollision(circle, boxCircle)
  }

  const findNonCollidingPosition = (
    existingImages: DisplayImage[],
    aspectRatio: number,
    viewportWidth: number,
    viewportHeight: number,
    maxAttempts: number = 200
  ): { x: number; y: number } | null => {
    const dims = calculateDisplayDimensions(aspectRatio, settings.value.imageSize, 0)
    const marginX = dims.width / 2 + 20
    const marginY = dims.height / 2 + 20
    const borderRadius = settings.value.borderRadius
    
    for (let attempt = 0; attempt < maxAttempts; attempt++) {
      const x = marginX + Math.random() * (viewportWidth - 2 * marginX)
      const y = marginY + Math.random() * (viewportHeight - 2 * marginY)
      
      const testImage: DisplayImage = {
        id: 'test',
        dataUrl: '',
        x,
        y,
        aspectRatio,
        rotation: 0,
        timestamp: Date.now(),
      }
      
      const hasCollision = existingImages.some(img => 
        checkCollision(testImage, img, borderRadius)
      )
      
      if (!hasCollision) {
        return { x, y }
      }
    }
    
    // If we couldn't find a non-colliding position after maxAttempts,
    // return null to indicate failure
    console.warn('Could not find non-colliding position after', maxAttempts, 'attempts')
    return null
  }

  return {
    checkCollision,
    findNonCollidingPosition,
  }
}
