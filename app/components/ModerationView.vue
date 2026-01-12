<template>
  <div class="moderation-overlay" @click.self="emit('close')">
    <div class="moderation-panel">
      <div class="moderation-header">
        <h2>Moderation</h2>
        <button class="close-btn" @click="emit('close')">×</button>
      </div>

      <div class="moderation-content">
        <!-- Active Images -->
        <section class="moderation-section">
          <div class="section-header">
            <h3>Active Images ({{ images.length }})</h3>
            <button
              class="btn-danger-small"
              @click="clearAllImages"
              v-if="images.length > 0"
            >
              Clear All
            </button>
          </div>

          <div class="image-grid">
            <div v-for="image in images" :key="image.id" class="image-card">
              <div class="image-container">
                <img :src="image.dataUrl" :alt="image.id" class="image-blur" />
                <img :src="image.dataUrl" :alt="image.id" class="image-main" />
              </div>
              <div class="image-info">
                <span class="image-timestamp">{{
                  formatTimestamp(image.timestamp)
                }}</span>
                <button class="btn-remove" @click="removeImage(image.id)">
                  Remove
                </button>
              </div>
            </div>
          </div>

          <p v-if="images.length === 0" class="empty-state">No active images</p>
        </section>

        <!-- Backlog Images -->
        <section class="moderation-section">
          <div class="section-header">
            <h3>Backlog ({{ backlog.length }})</h3>
            <button
              class="btn-danger-small"
              @click="clearBacklog"
              v-if="backlog.length > 0"
            >
              Clear Backlog
            </button>
          </div>

          <div class="image-grid">
            <div v-for="image in backlog" :key="image.id" class="image-card">
              <div class="image-container">
                <img :src="image.dataUrl" :alt="image.id" class="image-blur" />
                <img :src="image.dataUrl" :alt="image.id" class="image-main" />
              </div>
              <div class="image-info">
                <span class="image-timestamp">{{
                  formatTimestamp(image.timestamp)
                }}</span>
                <button class="btn-remove" @click="removeFromBacklog(image.id)">
                  Remove
                </button>
              </div>
            </div>
          </div>

          <p v-if="backlog.length === 0" class="empty-state">
            No backlog images
          </p>
        </section>
      </div>
    </div>
  </div>
</template>

<script setup lang="ts">
import { computed } from "vue";

const emit = defineEmits<{
  close: [];
}>();

const {
  images,
  backlog,
  removeImage: removeImageFromStore,
  deleteFromBacklog,
  clearAllImages: clearAll,
} = useImageStore();

const formatTimestamp = (timestamp: number) => {
  const date = new Date(timestamp);
  const now = new Date();
  const diffMs = now.getTime() - date.getTime();
  const diffMins = Math.floor(diffMs / 60000);

  if (diffMins < 1) return "Just now";
  if (diffMins < 60) return `${diffMins}m ago`;

  const diffHours = Math.floor(diffMins / 60);
  if (diffHours < 24) return `${diffHours}h ago`;

  return date.toLocaleDateString();
};

const removeImage = (id: string) => {
  removeImageFromStore(id);
};

const removeFromBacklog = (id: string) => {
  deleteFromBacklog(id);
};

const clearBacklog = () => {
  backlog.value = [];
};

const clearAllImages = () => {
  clearAll();
};
</script>

<style scoped>
.moderation-overlay {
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

.moderation-panel {
  background: linear-gradient(135deg, #1a1a2e 0%, #16213e 100%);
  border: 2px solid #00a8e1;
  border-radius: 16px;
  width: 90%;
  max-width: 1200px;
  max-height: 90vh;
  display: flex;
  flex-direction: column;
  box-shadow: 0 20px 60px rgba(0, 168, 225, 0.3);
}

.moderation-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  padding: 24px;
  border-bottom: 2px solid #00a8e1;
}

.moderation-header h2 {
  margin: 0;
  color: #00a8e1;
  font-size: 1.8rem;
  font-weight: 600;
}

.close-btn {
  background: none;
  border: none;
  color: #e6007e;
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

.moderation-content {
  overflow-y: auto;
  padding: 24px;
}

.moderation-section {
  margin-bottom: 32px;
}

.section-header {
  display: flex;
  justify-content: space-between;
  align-items: center;
  margin-bottom: 16px;
}

.section-header h3 {
  color: #e6007e;
  margin: 0;
  font-size: 1.3rem;
}

.btn-danger-small {
  padding: 8px 16px;
  background: rgba(230, 0, 126, 0.2);
  border: 1px solid #e6007e;
  border-radius: 6px;
  color: #e6007e;
  font-size: 0.9rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-danger-small:hover {
  background: rgba(230, 0, 126, 0.3);
}

.image-grid {
  display: grid;
  grid-template-columns: repeat(auto-fill, minmax(180px, 1fr));
  gap: 16px;
}

.image-card {
  background: rgba(255, 255, 255, 0.05);
  border: 1px solid rgba(0, 168, 225, 0.3);
  border-radius: 8px;
  overflow: hidden;
  transition: transform 0.2s, border-color 0.2s;
}

.image-card:hover {
  transform: translateY(-4px);
  border-color: #00a8e1;
}

.image-container {
  position: relative;
  width: 100%;
  aspect-ratio: 1;
  overflow: hidden;
}

.image-blur {
  position: absolute;
  top: 0;
  left: 0;
  width: 100%;
  height: 100%;
  object-fit: cover;
  filter: blur(4px) brightness(0.4) saturate(2);
}

.image-main {
  position: relative;
  width: 100%;
  height: 100%;
  object-fit: contain;
  display: block;
  z-index: 1;
}

.image-info {
  padding: 12px;
  display: flex;
  justify-content: space-between;
  align-items: center;
}

.image-timestamp {
  color: rgba(255, 255, 255, 0.6);
  font-size: 0.85rem;
}

.btn-remove {
  padding: 6px 12px;
  background: rgba(230, 0, 126, 0.2);
  border: 1px solid #e6007e;
  border-radius: 4px;
  color: #e6007e;
  font-size: 0.85rem;
  font-weight: 600;
  cursor: pointer;
  transition: all 0.2s;
}

.btn-remove:hover {
  background: #e6007e;
  color: white;
}

.empty-state {
  color: rgba(255, 255, 255, 0.4);
  text-align: center;
  padding: 40px;
  font-size: 1.1rem;
}
</style>
