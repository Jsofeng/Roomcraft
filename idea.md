Build **RoomCraft 3D**, an interactive 3D room modeling and AI furniture-planning web application.

### Tech Stack & Architecture
- **Framework:** Next.js (App Router, TypeScript) + Tailwind CSS + Lucide Icons
- **3D Engine:** Three.js + `@react-three/fiber` + `@react-three/drei`
- **AI SDK:** `@google/genai` using `gemini-2.5-flash` (`GEMINI_API_KEY` in `.env.local`), with clean deterministic offline fallbacks so every flow works even without an API key
- **Persistence:** React client state + `localStorage` auto-save (no database required)

### Visual & UI Direction
- **Theme:** Clean Light Interior App (Apple / IKEA-inspired) — bright white/soft-gray floating glass panels with subtle shadows framing a warm, well-lit 3D room viewport.
- **Stylized Procedural 3D Furniture:** Custom Three.js procedural meshes for common items—TVs (with subtle glowing screens), sofas with cushions, desks with monitors, beds, bookshelves, plants, rugs, and floor lamps—plus clean labeled blocks for unusual/custom products.

### Core Features & API Routes

1. **Photo → 3D Room Reconstruction (`POST /api/analyze-room`)**
   - Users upload a photo of their actual room (plus 2–3 built-in 1-click sample room presets for instant demos).
   - Gemini Vision analyzes the photo and returns structured JSON: room dimensions (`widthFt`, `lengthFt`, `heightFt`), wall/floor colors, window and door locations, and existing furniture (`type`, `label`, `x`, `z`, `widthFt`, `depthFt`, `heightFt`, `rotation`).
   - Render a scaled 3D room with walls, floor, window light, door swing clearance, and existing furniture visually distinguished from new purchases.

2. **Product Link / Name → Scaled 3D Model + "New Purchases" Cart (`POST /api/parse-product`)**
   - Input bar accepts any product URL (e.g., IKEA, Amazon, Best Buy) or product description (e.g., `"65-inch LG OLED TV"`, `"IKEA Finnala 3-seat sofa"`).
   - Server route attempts a lightweight HTML title/OpenGraph metadata fetch; if blocked or incomplete, Gemini infers the exact product name, category, estimated price, and real-world dimensions (`widthIn`, `depthIn`, `heightIn`) from the URL/slug or text.
   - Spawns a true-to-scale 3D model into the room and adds it to a **Live "New Purchases" Cart** (separating existing room items from new buys, showing dimensions, clickable source link, and running total price).

3. **Direct 3D Manipulation, Wall-Mounting & Spatial Intelligence**
   - **Direct 3D Floor Dragging:** Click and drag any item directly on the 3D floor plane (automatically pausing `OrbitControls` while dragging) with 6-inch grid snapping, plus quick **Rotate 90°**, **Snap to Wall**, and **Delete** controls.
   - **Wall-Mounting Support:** TVs and shelves can toggle between **On Stand** and **Wall-Mounted** (snapping flat against any chosen wall at eye height).
   - **Live Spatial Checks:** Display real `ft/in` measurements, % of floor space used, and red collision/clearance warnings whenever an item overlaps another or blocks a door/walkway (< 24 inches).

4. **AI Layout Advisor with 1-Click Apply (`POST /api/advise-layout`)**
   - Chat/advisor panel where users ask layout questions (e.g., *"Where should I put this TV to avoid glare?"* or *"How do I free up walking space?"*).
   - Sends the live 3D room JSON (dimensions, windows/doors, all furniture positions & sizes) to Gemini.
   - Returns concise, practical layout advice **plus** structured coordinate updates so users can click **"Apply Suggestion"** to automatically move/rotate the 3D furniture into the recommended layout.

5. **Studio Controls**
   - **Lighting Presets:** *Morning Sun* (directional window shadows), *Golden Hour*, and *Night Cozy* (glowing TV/monitor screens and warm lamp light).
   - **Camera Modes:** Smooth *3D Dollhouse Orbit* and *Eye-Level View* toggles.å