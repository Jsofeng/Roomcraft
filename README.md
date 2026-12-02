<div align="center">

# RoomCraft 3D

### See it in your room before you buy it.

Upload a photo, drop in real products at true scale, and let a voice-enabled AI plan the layout with you.

<br />

![Hackathon](https://img.shields.io/badge/🥈_2nd_Place-Grok_Bot_Hackathon-F5B301?style=for-the-badge)

![Next.js](https://img.shields.io/badge/Next.js_16-000000?style=flat-square&logo=nextdotjs&logoColor=white)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=flat-square&logo=typescript&logoColor=white)
![Tailwind](https://img.shields.io/badge/Tailwind_v4-06B6D4?style=flat-square&logo=tailwindcss&logoColor=white)
![Three.js](https://img.shields.io/badge/Three.js-000000?style=flat-square&logo=threedotjs&logoColor=white)
![Gemini](https://img.shields.io/badge/Gemini_Vision-4285F4?style=flat-square&logo=googlegemini&logoColor=white)
![ElevenLabs](https://img.shields.io/badge/ElevenLabs_TTS-000000?style=flat-square&logo=elevenlabs&logoColor=white)

[**Features**](#-features) · [**How It Works**](#-how-it-works) · [**Tech Stack**](#-tech-stack) · [**Getting Started**](#-getting-started) · [**Usage**](#-how-to-use-it)

</div>

<!--
  Add a hero screenshot or demo GIF here:
  <p align="center"><img src="docs/hero.gif" alt="RoomCraft 3D demo" width="90%" /></p>
-->

---

## ✨ Features

<table>
<tr>
<td width="50%" valign="top">

### 📸 Photo to 3D Room
Upload a photo and **Gemini Vision** estimates room size, wall and floor style, windows, doors, and existing furniture, then builds a scaled 3D room.

Or start instantly with a sample room:
`Sunny Apartment Living Room` · `Modern Bedroom & Desk Nook` · `Blank Loft Studio`

</td>
<td width="50%" valign="top">

### 🛒 Product Link to 3D Model
Paste a URL (IKEA, Amazon, Best Buy...) or type a name like `"65-inch LG OLED TV"`. RoomCraft pulls real dimensions and price, spawns a scaled 3D model, and adds it to a **New Purchases** cart.

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🖱️ Direct 3D Manipulation
- **Drag and drop** on the floor with 6-inch grid snapping
- **Rotate 90°** and **Snap to Wall**
- **Wall-mount** TVs and shelves on any wall (`N` `E` `S` `W`)

</td>
<td width="50%" valign="top">

### 📐 Live Spatial Checks
Tracks floor space used (`%` and sq ft) and flags:
- Overlapping furniture
- Out-of-bounds items
- Blocked door swings
- Tight walkways (`< 24"`)

</td>
</tr>
<tr>
<td width="50%" valign="top">

### 🎙️ Voice AI Layout Advisor
Ask *"Where should I put this TV to avoid glare?"* or command *"add a 65-inch TV"*. The advisor spawns items into the scene, offers **1-click Apply Suggestion** moves, and speaks back through **ElevenLabs**.

</td>
<td width="50%" valign="top">

### 🎬 Studio Controls
- **Lighting:** Morning, Golden, Night (glowing screens and warm lamps)
- **Camera:** Orbit dollhouse or Eye-Level
- **Auto-save** to `localStorage`

</td>
</tr>
</table>

---

## 🔄 How It Works

```mermaid
flowchart LR
    A[📸 Room photo<br/>or sample room] -->|/api/analyze-room| B[Gemini Vision]
    B --> C[🏠 Scaled 3D room]
    D[🔗 Product link<br/>or name] -->|/api/parse-product| E[Dimensions + price]
    E --> F[🪑 True-to-scale model<br/>+ New Purchases cart]
    C --> G{{🧊 Interactive 3D scene}}
    F --> G
    H[🎙️ Question or command] -->|/api/advise-layout| I[Layout Advisor]
    I --> G
    I -->|/api/speak| J[🔊 ElevenLabs voice]
```

### API Routes

| Route | Method | Purpose |
| :-- | :-: | :-- |
| `/api/analyze-room` | `POST` | Photo to room dimensions, finishes, openings, and furniture |
| `/api/parse-product` | `POST` | Product URL or name to real dimensions and estimated price |
| `/api/advise-layout` | `POST` | Placement advice, spawn commands, and applicable layout moves |
| `/api/speak` | `POST` | Text-to-speech via ElevenLabs (`eleven_flash_v2_5`) |

---

## Tech Stack

| Layer | Tools |
| :-- | :-- |
| **Framework** | Next.js 16 (App Router, TypeScript) |
| **Styling** | Tailwind CSS v4, Lucide Icons |
| **3D Engine** | Three.js, `@react-three/fiber`, `@react-three/drei` |
| **AI** | `@google/genai` (`gemini-3.8-flash`) |
| **Voice** | ElevenLabs Text-to-Speech API |

---

## Getting Started

**1. Install dependencies**

```bash
npm install
```

**2. Configure environment variables**

Copy `env.example` to `.env.local` (or `.env`) and add your keys:

```env
GEMINI_API_KEY=your_gemini_api_key_here
ELEVENLABS_API_KEY=your_elevenlabs_api_key_here
```

> 💡 **No keys? No problem.** Offline fallbacks are built in for the room, product, and layout routes, and browser speech synthesis is used if `ELEVENLABS_API_KEY` is omitted.

**3. Run the dev server**

```bash
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) 

---

## How to Use It

| | Step | What to do |
| :-: | :-- | :-- |
| **1** |  **Set your room** | In the **Room** tab, upload a photo, pick a sample room, or set width, length, and floor finish (`Oak` `Walnut` `Concrete` `Tile`). |
| **2** |  **Add real products** | Paste a link or name into the top search bar and click **Add 3D Model**, or pick from the **Catalog** tab. |
| **3** |  **Arrange and check fit** | Drag items on the floor, use the bottom toolbar to rotate, snap, or wall-mount, and watch the **Spatial Checks** pill (bottom left) for clearance warnings. |
| **4** |  **Ask the advisor** | Type `"add a lamp"` or `"How do I free up walking space?"` in the right panel, listen to the reply, and click **Apply** to update the layout. |

---

<div align="center">

🥈 **2nd Place · Grok Bot Hackathon**

Built with Next.js, Three.js, Gemini, and ElevenLabs.

</div>
