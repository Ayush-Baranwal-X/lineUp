# LineUp

**LineUp** is a real-time multiplayer draw-and-guess party game built with a mobile-first **Studio Sketchpad** interface—featuring private invite-link rooms, customizable match rules, a flood-fill & smooth-brush canvas, 5 distinct game modes, 12 custom SVG avatars, and a curated `1,953`-entry word bank.

---

## Features

- **Private Rooms First (+ Optional Public Browser)**
  - Spin up a private room in one click and share a `/room/<CODE>` invite link.
  - Guests customize their display name and SVG avatar before joining, and refreshing a room page automatically rejoins your seat.
  - Optional **Public Rooms** tab lets hosts explicitly opt in to list open rooms without cluttering private play.

- **Mobile-First Game & Lobby UX**
  - Viewport-locked (`100dvh`) mobile play view keeps the top bar, `3:2` touch canvas, and live guess chat visible together on phone screens without scrolling.
  - Slide-over mobile leaderboard drawer, horizontally scrollable swatch bar for drawers, and sticky host **Start Game** controls in the lobby.
  - Full 3-column studio layout on desktop (`Leaderboard | Canvas | Chat`).

- **Drawing Studio Tools**
  - Smooth quadratic-curve brush strokes across 5 sizes (`XS`–`XL`) and 24 curated colors + custom color picker.
  - Scanline **Flood Fill** bucket tool (fills enclosed regions or the entire canvas in one tap).
  - Eraser, Undo, Redo, and Clear synced cleanly via per-turn operation history.

- **Customizable Host Rules**
  - **Word Choices:** `2`, `3`, `4`, or `5` word options per turn.
  - **Draw Time:** Multiples of `10` from `20s` to `180s`.
  - **Rounds:** `1` to `10` rounds (every player draws once per round).
  - **Max Words in Prompt:** `1`, `2`, or `3` words (`1,491` single-word, `364` two-word, and `98` three-word phrases).
  - **Custom Words:** Comma-separated custom word list with a **"Use custom words only"** toggle.

- **5 Game Modes**
  | Mode | Mechanic |
  | --- | --- |
  | **Classic** | Standard draw & guess with progressive letter hints |
  | **Ghost Ink** | Strokes and fills fade away after `4.5s` |
  | **No Hints** | Zero letter reveals over time (`1.25x` guesser points) |
  | **Ink Limit** | Finite ink meter per turn; thick strokes & fills cost more ink |
  | **Chaos** | Random per-turn twists (`2x Points`, `Micro Pen Only`, `No Eraser & No Clear`, `Mirror Canvas`, or `Rapid Hints`) |

- **Balanced Scoring & Audio**
  - Guesser points scale with solve speed and guess rank (`200–625+` base points), outpacing the drawer's supportive solve-ratio score so guessing fast is always the best way to climb the podium.
  - Levenshtein close-guess nudges, spoiler-protected solved-player chat, Web Audio synthesized SFX (mutable), and an animated Final Podium.

---

## Tech Stack

- **Frontend:** React 19, TypeScript, Vite, Tailwind CSS v4, React Router, Lucide Icons, `canvas-confetti`
- **Backend:** Node.js, Express 5, Socket.IO, TypeScript
- **Shared Package:** `@scribble/shared` (shared Socket.IO event contracts, constants, and scoring logic)
- **Tests:** Vitest

---

## Project Structure

```text
├── client/          # React + Vite frontend (Canvas engine, Studio UI, SVG avatars)
├── server/          # Express + Socket.IO server, game engine, and 1,953-word bank
├── shared/          # Shared TypeScript types, room rules, and scoring math
├── render.yaml      # Render Blueprint (Free tier Node web service)
└── vitest.config.ts # Automated test configuration
```

---

## Local Development

**Prerequisites:** Node.js `>= 20` and `npm`.

```bash
# Install dependencies across all workspaces
npm install

# Run shared watcher, backend server (:3001), and Vite dev server (:5173)
npm run dev
```

Open `http://localhost:5173` in two browser tabs (or on your phone on the same network) to test multiplayer locally.

### Build, Typecheck & Test

```bash
npm run build      # Builds shared, server, and client production bundles
npm run typecheck  # Typechecks all three workspaces
npm test           # Runs Vitest unit and state-machine suites
npm start          # Serves built client + Socket.IO server on port 3001
```

---

## Deploy on Render (Free Plan)

This repository includes a [render.yaml](render.yaml) Blueprint configured strictly for Render's **Free** tier (`plan: free`):

1. Push this repository to GitHub or GitLab.
2. In the [Render Dashboard](https://dashboard.render.com/), choose **New + → Blueprint** and select your repo.
3. Click **Apply**—Render builds and serves both the React client and Socket.IO backend from a single free web service with `/api/health` monitoring.
