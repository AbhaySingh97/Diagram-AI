# 🎨 Draw.io AI — AI-Powered Architecture & System Diagram Studio

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAbhaySingh97%2FDiagram-AI&env=VITE_FIREBASE_API_KEY,VITE_FIREBASE_AUTH_DOMAIN,VITE_FIREBASE_PROJECT_ID,VITE_FIREBASE_STORAGE_BUCKET,VITE_FIREBASE_MESSAGING_SENDER_ID,VITE_FIREBASE_APP_ID)

**Draw.io AI** transforms natural language prompts into interactive, production-ready cloud architectures, flowcharts, UML diagrams, and database ERDs embedded directly in an interactive [Draw.io / diagrams.net](https://app.diagrams.net) canvas.

---

## ✨ Features

- 🧠 **Multi-Turn AI Conversational Diagramming**: Refine, modify, append, and restructure diagrams iteratively via AI chat without redrawing from scratch.
- 📐 **Direct Draw.io Canvas Integration**: Edit shapes, connectors, and text directly on the embedded canvas.
- 🔐 **Firebase Google Authentication & Firestore Cloud Sync**: Log in with Google to automatically back up and sync your diagram designs across devices.
- ⚡ **Multi-LLM Provider Support**:
  - **OpenRouter** (Free Models: Qwen 2.5 Coder, Llama 3.3, DeepSeek)
  - **Google Gemini** (Gemini 2.5 Flash / Pro)
  - **Groq** (Ultra-low latency Llama 3.3 70B)
  - **Local LLMs** (Ollama, LM Studio, vLLM)
  - **OpenAI, Anthropic Claude, DeepSeek**
- 🎨 **Mac-Style Dark Aesthetic & Theme Palettes**: Modern UI with real-time color styling, keyboard shortcuts (<kbd>Ctrl+K</kbd>, <kbd>Ctrl+B</kbd>, <kbd>Ctrl+Z</kbd>, <kbd>Ctrl+Y</kbd>), and XML editor.
- 📥 **Import & Export**: Instant `.drawio`, `.xml`, and SQL schema imports.

---

## 🚀 One-Click Deploy on Vercel

Click the button below to deploy your own instance of Draw.io AI directly to Vercel:

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FAbhaySingh97%2FDiagram-AI&env=VITE_FIREBASE_API_KEY,VITE_FIREBASE_AUTH_DOMAIN,VITE_FIREBASE_PROJECT_ID,VITE_FIREBASE_STORAGE_BUCKET,VITE_FIREBASE_MESSAGING_SENDER_ID,VITE_FIREBASE_APP_ID)

### Manual Vercel Deployment

1. **Import Git Repository**:
   - Go to [Vercel Dashboard](https://vercel.com/new) and select **Import Git Repository**.
   - Choose `https://github.com/AbhaySingh97/Diagram-AI`.

2. **Configure Project Settings**:
   - **Framework Preset**: `Vite`
   - **Build Command**: `npm run build`
   - **Output Directory**: `dist`
   - **Install Command**: `npm install`

3. **Environment Variables (Optional for Firebase Sync)**:
   Add the following variables under **Settings $\rightarrow$ Environment Variables**:
   ```bash
   VITE_FIREBASE_API_KEY=your_api_key
   VITE_FIREBASE_AUTH_DOMAIN=your_project.firebaseapp.com
   VITE_FIREBASE_PROJECT_ID=your_project_id
   VITE_FIREBASE_STORAGE_BUCKET=your_project.appspot.com
   VITE_FIREBASE_MESSAGING_SENDER_ID=your_sender_id
   VITE_FIREBASE_APP_ID=your_app_id
   ```

4. **Click Deploy**: Your web app is live in seconds with automatic HTTPS and edge CDN caching!

---

## 🛠️ Local Development

```bash
# Clone repository
git clone https://github.com/AbhaySingh97/Diagram-AI.git
cd Diagram-AI

# Install dependencies
npm install

# Start local development server
npm run dev

# Build for production
npm run build
```

---

## 📄 License
MIT License. Feel free to use and contribute!

