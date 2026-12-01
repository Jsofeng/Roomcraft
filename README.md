# RoomCraft 3D

**RoomCraft 3D** is an interactive 3D room modeling and AI furniture-planning web app. Upload a photo of your room (or pick a sample room), paste links to real furniture or electronics you're thinking of buying, drag true-to-scale 3D models around your space, and ask the voice-enabled AI Layout Advisor for placement advice or instant room changes.

---

## What It Does

1. **Photo → 3D Room Reconstruction (`POST /api/analyze-room`)**
   - Upload a photo of your room and **Gemini Vision** estimates room dimensions (`W × L × H`), wall/floor style, window & door placements, and existing furniture—rendering a scaled 3D room.
   - Includes 3 built-in sample rooms (*Sunny Apartment Living Room*, *Modern Bedroom & Desk Nook*, *Blank Loft Studio*) for instant testing.

2. **Product Link or Name → True-to-Scale 3D Model & Cart (`POST /api/parse-product`)**
   - Paste any product URL (IKEA, Amazon, Best Buy, etc.) or type a product description (e.g., `"65-inch LG OLED TV"`).
   - Extracts real-world dimensions (`W × D × H`) and estimated price, spawns a scaled procedural 3D model into the room, and tracks it in a **New Purchases** shopping cart separate from your existing furniture.

3. **Direct 3D Manipulation, Wall-Mounting & Spatial Checks**
   - **Drag & Drop in 3D:** Click and drag items directly on the floor with 6-inch grid snapping, **Rotate 90°**, and **Snap to Wall**.
   - **Wall-Mounting:** Toggle TVs and shelves between **On Stand** and **Wall-Mounted** on any wall (`N`, `E`, `S`, `W`).
   - **Live Spatial Intelligence:** Tracks floor space used (`%` and sq ft) and flags overlapping furniture, out-of-bounds items, blocked door swings, or tight walkways (`< 24"`).

4. **Voice-Enabled AI Layout Advisor (`POST /api/advise-layout` + `POST /api/speak`)**
   - Ask layout questions (*"Where should I put this TV to avoid glare?"*) or give direct commands (*"add a lamp"*, *"add a 65-inch TV"*).
   - Spawns requested items directly into the 3D scene, offers **1-click "Apply Suggestion"** layout moves, and speaks responses aloud via **ElevenLabs** (`eleven_flash_v2_5`).

5. **Studio Controls**
   - **Lighting Presets:** *Morning*, *Golden*, and *Night* (with glowing TV/monitor screens and warm floor lamps).
   - **Camera Modes:** Switch between *Orbit* (3D dollhouse) and *Eye-Level* view.
   - **Auto-Save:** Room edits persist automatically in `localStorage`.

---

## Tech Stack

- **Framework:** Next.js 16 (App Router, TypeScript)
- **Styling:** Tailwind CSS v4 + Lucide Icons
- **3D Engine:** Three.js + `@react-three/fiber` + `@react-three/drei`
- **AI & Voice:** `@google/genai` (`gemini-3.8-flash`) + ElevenLabs Text-to-Speech API

---

## Getting Started

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables:**
   Copy `env.example` to `.env.local` (or `.env`) and add your keys:
   ```env
   GEMINI_API_KEY=your_gemini_api_key_here
   ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
   ```
   *(Offline fallbacks are built in for room/product/layout routes, and browser speech synthesis is used if `ELEVENLABS_API_KEY` is omitted.)*

3. **Run the development server:**
   ```bash
   npm run dev
   ```
   Open [http://localhost:3000](http://localhost:3000) in your browser.

---

## How to Use It

1. **Set Your Room:** Upload a room photo in the **Room** tab on the left, choose a sample room, or adjust width/length and floor finish (`Oak`, `Walnut`, `Concrete`, `Tile`).
2. **Add Real Products:** Paste a product link or name into the top search bar and click **Add 3D Model** (or pick items from the **Catalog** tab).
3. **Arrange & Check Fit:** Drag items on the 3D floor, use the bottom toolbar to rotate, snap to walls, or wall-mount a TV, and watch the bottom-left **Spatial Checks** pill for clearance warnings.
4. **Ask the AI Advisor:** Type a question or command (like `"add a lamp"` or `"How do I free up walking space?"`) in the right panel, hear the response via ElevenLabs, and click **Apply** to update the 3D layout.
