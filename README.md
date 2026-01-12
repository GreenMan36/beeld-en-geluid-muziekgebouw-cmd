# Museum Interactive Photo Wall

A fully client-side interactive photo wall application built with Nuxt 4 for museum installations. Visitors draw on paper, capture their artwork with a webcam, and watch it appear on a large display with animated transitions.

## ✨ Features

- **📸 Webcam Capture**: Adjustable crop area with portrait/landscape toggle
- **🎨 Animated Display**: Bounce, rotation, and scale animations for displayed images
- **⏱️ Countdown Timer**: Customizable countdown with blurred preview before capture
- **💾 Persistent Storage**: IndexedDB-backed image storage with configurable limits
- **🔄 Auto-Rotation**: FIFO image rotation after minimum display duration
- **⚙️ Extensive Settings**: 
  - Camera selection and positioning
  - Crop area adjustment (A5 portrait/landscape)
  - Display rotation (0°, 90°, 180°, 270°)
  - Animation intensity controls
  - Image brightness/contrast
  - Storage limits (max images, max MB)
- **🛠️ Moderation Tools**: Manage active and backlog images
- **⌨️ Keyboard Shortcuts**:
  - `H` - Toggle help overlay
  - `S` - Open settings
  - `M` - Open moderation
  - `↑` - Capture photo

## 🚀 Quick Start

### Development

```bash
# Install dependencies
bun install

# Start dev server
bun run dev
```

Visit `http://localhost:3000`

### Production Build

```bash
# Generate static site
bun run generate

# Preview production build
bun run preview
```

The built site will be in `.output/public/`

## 📦 Deployment

### GitHub Pages

This repository is configured for automatic GitHub Pages deployment.

#### Setup Instructions:

1. **Enable GitHub Pages**:
   - Go to your repository on GitHub
   - Navigate to **Settings** → **Pages**
   - Under **Source**, select **GitHub Actions**
   - Save the settings

2. **Push to master branch**:
   ```bash
   git add .
   git commit -m "Deploy to GitHub Pages"
   git push origin master
   ```

3. **Access your site**:
   - After the workflow completes, your site will be available at:
   - `https://<your-username>.github.io/<repository-name>/`

The deployment workflow (`.github/workflows/deploy.yml`) automatically builds and deploys on every push to master.

### Alternative Deployment

Since this is a fully static site, you can deploy to any static hosting:
- Netlify
- Vercel
- Cloudflare Pages
- Any web server (just upload the `.output/public/` folder)

## 🎯 Usage

1. **Initial Setup**:
   - Open Settings (S key)
   - Select your camera
   - Adjust crop area and position
   - Configure display and animation settings

2. **Capture Photos**:
   - Press ↑ (arrow up) to capture
   - Countdown displays with preview
   - Image appears on wall after countdown

3. **Moderation**:
   - Press M to open moderation panel
   - View active and backlog images
   - Remove unwanted images

## 🏗️ Technical Stack

- **Framework**: Nuxt 4 (SSR disabled, static generation)
- **Runtime**: Bun
- **UI Library**: Vue 3 with Composition API
- **Utilities**: VueUse
- **Storage**: IndexedDB (idb-keyval)
- **Styling**: CSS with theming

## 📝 Configuration

All settings are persisted in localStorage and include:
- Camera device selection
- Crop position, scale, and orientation
- Display rotation for images
- Image size and randomization
- Animation toggles and intensity
- Storage limits
- Image brightness and contrast

## 🎨 Collision Detection

Smart collision detection ensures newly placed images don't overlap with existing ones. Images with extreme border-radius (>999px) are treated as circular for accurate collision checks.

## 📄 License

MIT

## 🤝 Contributing

Contributions welcome! Please open an issue or submit a pull request.
