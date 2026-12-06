# Vehicle Rental System — Full-Stack MERN + Agentic AI + Vision Platform

A production-oriented **MERN + Python AI** vehicle rental platform built with React, Node.js/Express, MongoDB, FastAPI, LangGraph, Prompt Guard 2, and Multimodal Vision AI. Customers can browse cars and bikes, book rides with explicit pickup/return timestamps, verify Driving Licenses via Vision AI, inspect pre/post-ride vehicle condition, manage bookings, and interact with a **Voice + LangGraph ReAct + RAG + HITL** AI assistant protected by a **3-Layer Prompt Guard**.

---

## System Architecture

```mermaid
flowchart LR
    U["User / Admin Browser (React + Vite :5173)"] -->|"Proxy /api/* (JWT)"| EX["Express API Server (:5000)"]
    U -->|"SSE /chat/stream, /transcribe, /vision/*"| AI["FastAPI AI Service (:8000)"]

    EX --> MDB[("MongoDB\nUsers • Vehicles • Bookings")]

    subgraph AI_PIPE["FastAPI + LangGraph AI Pipeline"]
        G["3-Layer Prompt Guard\n(L1 Regex/NoSQL + L2 Llama Prompt Guard 2 + L3 JWT RBAC)"]
        LG["LangGraph StateGraph\nguard → rewrite → rag → agent ⇄ tools → extract_ui"]
        VS["Vision Pipeline\nPillow Preprocess → Qwen 3.8 27B Vision"]
        DB[("SQLite Telemetry\nai_telemetry.db")]
    end

    AI --> G --> LG
    AI --> VS
    LG -->|"Tool Calls (httpx)"| EX
    AI -->|"Latency, Traces, Guard Audits, HITL Funnel"| DB
    AI -->|"Groq API"| GQ["Groq Cloud\n(gpt-oss-120b • whisper-large-v3-turbo • llama-prompt-guard-2-86m • qwen3.8-27b)"]
```

### AI Agent & Security Execution Flow

```mermaid
flowchart TD
    S(["User Query (Voice / Text)"]) --> PG{"3-Layer Prompt Guard\n(L1 Regex + L2 Groq Prompt Guard 2)"}
    PG -->|"Blocked (Injection / Leak / Escalation)"| END_B(["Early Exit → Shielded Refusal + Audit Log"])
    PG -->|"Passed"| RW["Prompt Chain Rewrite\n(Query Rewrite + Intent + IST Context)"]
    RW --> RAG["Hybrid RAG Retrieval\n(FastEmbed / BM25 Lexical Fallback)"]
    RAG --> AG["ReAct Agent (ChatGroq)"]
    AG -->|"Tool Calls Needed"| TL["Tools Node\n(list_vehicles, quote, propose_hitl, bookings, navigate)"]
    TL --> AG
    AG -->|"Final Answer"| EX["Extract UI, HITL Cards & Vehicle Cards"]
    EX --> RED["Output Secret Redaction + SQLite Telemetry"] --> E(["SSE Done Response"])
```

---

## Service Overview

| Service | Directory | Tech Stack | Default Port |
| :--- | :--- | :--- | :--- |
| **Frontend Client** | `vite-project/` | React 18, Vite, React Router, Redux Toolkit, React Bootstrap, Material UI, Firebase Auth, EmailJS | `http://localhost:5173` |
| **Backend API Server** | `server/` | Node.js, Express, MongoDB (Mongoose), JWT, Bcrypt, Multer | `http://localhost:5000` |
| **AI & Vision Service** | `ai-service/` | Python 3.11+, FastAPI, Uvicorn, LangGraph, LangChain Groq, FastEmbed RAG, Pillow, SQLite | `http://localhost:8000` |

---

## Key Features

### 1. Voice-First LangGraph ReAct + RAG + HITL Assistant (`ChatbotWidget` + `ai-service/`)
- **Live Editable Voice Input**: Uses browser `SpeechRecognition` (`continuous`, `interimResults`, `en-IN`) so spoken words appear live inside the chat input box for editing before pressing **Send**, with automatic fallback to `MediaRecorder` + Groq Whisper (`whisper-large-v3-turbo` via `POST /transcribe`).
- **Real-Time SSE Thinking Steps (`/chat/stream`)**: Streams Prompt Guard status, query rewrite, RAG search, and tool invocations live to the UI.
- **Human-in-the-Loop (HITL) Confirmation Cards**: High-stakes actions (creating a booking or cancelling a ride) pause cleanly via `propose_booking_confirmation` / `propose_cancel_confirmation` and render interactive **Confirm & Pay** / **Confirm Cancel** / **Dismiss** cards executed via `POST /chat/confirm`.
- **IST Date & Manual Time Enforcement**: Requires explicit pickup and return dates and times before generating quotes or bookings (no hidden default booking timestamps).

### 2. 3-Layer Prompt Guard Security & Admin AI Observability
- **Multi-Layer Defense-in-Depth (`ai-service/guard.py`)**:
  - **Layer 1 — Signature, RBAC & NoSQL Firewall**: `<1ms` heuristic detection for prompt injections, DAN jailbreaks, credential/env exfiltration (`GROQ_API_KEY`, `JWT_SECRET`, `MONGO_URL`), privilege escalation (`isAdmin=true`, auth/payment bypass), NoSQL operators (`$where`, `$ne`), and payload length limits.
  - **Layer 2 — Neural Prompt Guard Classifier**: Runs Groq `meta-llama/llama-prompt-guard-2-86m` to catch subtle semantic & multilingual injections while keeping legitimate Hinglish/English queries unblocked.
  - **Layer 3 — Zero-Trust Admin Verification & Output Redaction**: Server-side cryptographic verification against Express (`verify_admin_token_with_express`) prevents client `is_admin` spoofing, and `redact_sensitive_text` scrubs accidental keys/tokens from responses.
- **Persistent SQLite Telemetry (`ai-service/telemetry.py`) & Admin `AI Analytics` Tab (`AdminAiAnalytics.jsx`)**:
  - Tracks Total Requests (Chat, Voice STT, Vision), Avg & P95 Latency, Success Rate, Intent Distribution, Tool Counts, HITL Conversion Rate & AI-Assisted Revenue, Security Audit Logs, and Recent Traces.
  - Includes a **Live Prompt Guard Security Simulator** inside the Admin Dashboard to test adversarial prompts in real time.

### 3. Multimodal Vision AI — DL KYC & Vehicle Damage Inspection (`vision.py` + `AiInspectionStudio.jsx`)
- **Image Preprocessing (`Pillow`)**: EXIF auto-orientation, minimum resolution checks, RGB conversion, max-1280px resizing, JPEG optimization, and SHA-256 hashing before sending to **Qwen 3.8 27B Vision (`qwen/qwen3.8-27b`)**.
- **Driving License KYC Verification (`/vision/verify-dl`) — Customer Only**:
  - Validates whether the image is a genuine DL, extracts DL number, holder name, expiry date, vehicle classes (`MCWG`, `LMV`), image quality (`clear`, `blurry`, `glare`, `invalid_document`), and confidence score.
  - Accessible at **`/ai-inspection`** (if an unverified customer clicks **Verify Driving License** in `BookingForm.jsx`, they redirect to `/ai-inspection?returnTo=/booking/:vehicleId` and return once verified), persisting verified status on `User.dlVerification` and `Booking.dlVerification`; enforced server-side in `BookingForm.jsx`, `createBooking`, and AI booking tools.
- **Vehicle Condition & Before/After Damage Inspection (`/vision/inspect-damage`) — Admin Only**:
  - Protected via Express JWT admin verification (`verify_admin_token_with_express`) and operated directly inside **Admin Dashboard → Damage Inspection** (`AdminDamageInspection.jsx`).
  - Supports **Single Photo Check** (`preTrip` / `postTrip`) and **Pickup vs Return Side-by-Side Comparison**.
  - Generates a Condition Score (`0–100`), Severity (`none` / `minor` / `moderate` / `severe`), per-part Damages table (marking `New` vs `Existing` damage), estimated INR repair range, and attaches official audit reports to bookings (`PUT /api/booking/:id/inspection`), displayed read-only in **My Bookings** and **Admin Dashboard**.

### 4. Core Rental Workflows & Admin Moderation
- **Responsive Orange-and-White Theme**: Consistent design across landing page (`Home`), public catalog (`AvailableVehicles`), dashboard (`UserDetails`), booking (`BookingForm`), checkout (`Paymentg`), bookings history (`UserBookings` with **Clear Booking History**), and responsive `Footer`.
- **Admin Dashboard (`/admin`)**:
  - Manage **Users** (customer `DL KYC` status badge vs `N/A (Admin)` + safe Delete), **Bookings** (status filter, Vision AI badges, `AI Inspect` shortcut, Manage panel, Delete), **Vehicles** (`Owner` tracking + Delete), **Damage Inspection**, and **AI Analytics**.
  - **Complaint-Triggered Deletion & Email Notice (`AdminDeleteModal.jsx`)**: Deleting a user, booking, or vehicle cleans up linked bookings / restores vehicle availability in MongoDB and dispatches a complaint explanation notice via `@emailjs/browser` (with direct `mailto:` fallback).

---

## Project Structure

```text
Vechile-Rental-System--main/
├── README.md
├── server/                             # Express + Mongoose backend (:5000)
│   ├── index.js                        # App entrypoint, /upload, /getImage, DELETE /api/vehicle/:id
│   ├── controllers/
│   │   ├── auth.controller.js
│   │   ├── booking.controller.js       # Bookings CRUD, clear history, inspection, admin delete
│   │   └── post.controller.js
│   ├── models/
│   │   ├── booking.model.js            # Includes dlVerification & damageInspection subdocuments
│   │   ├── image.model.js              # Vehicle schema with ownerId, isAvailable, availableFrom
│   │   └── user.model.js               # User schema with isAdmin & dlVerification KYC
│   ├── routes/
│   │   ├── auth.route.js
│   │   ├── booking.route.js
│   │   ├── post.route.js
│   │   └── user.route.js               # Includes PUT /:id/dl-verification & DELETE /:id
│   └── utils/
│       └── verifyUser.js               # JWT verifyToken & verifyAdmin middleware
├── vite-project/                       # React + Vite frontend (:5173)
│   ├── src/
│   │   ├── App.jsx
│   │   ├── firebase.js
│   │   ├── component/
│   │   │   ├── AdminAiAnalytics.jsx    # Admin AI Analytics + Prompt Guard Simulator UI
│   │   │   ├── AdminDamageInspection.jsx # Admin-only AI pickup/return vehicle damage analyzer
│   │   │   ├── AdminDashboard.jsx      # Users, Bookings, Vehicles, Damage Inspection, AI Analytics
│   │   │   ├── AdminDeleteModal.jsx    # Delete confirmation + complaint email notice modal
│   │   │   ├── AiInspectionStudio.jsx  # Customer Driving License KYC verification page
│   │   │   ├── AvailableVehicles.jsx
│   │   │   ├── BookingForm.jsx         # Manual date/time inputs + KYC gate redirecting to /ai-inspection
│   │   │   ├── ChatbotWidget.jsx       # Editable live voice + SSE thinking + HITL cards
│   │   │   ├── CreatePost.jsx
│   │   │   ├── Footer.jsx
│   │   │   ├── Home.jsx
│   │   │   ├── Paymentg.jsx
│   │   │   ├── ProfileMenu.jsx
│   │   │   └── UserBookings.jsx        # Clear history + AI inspection status + feedback
│   │   ├── redux/
│   │   └── utils/
│   │       ├── aiVision.js             # Frontend Vision & KYC persistence helpers
│   │       └── authHeaders.js
│   └── vite.config.js                  # Proxies /api -> http://localhost:5000
└── ai-service/                         # FastAPI + LangGraph + Vision AI backend (:8000)
    ├── main.py                         # SSE /chat/stream, /transcribe, /vision/*, /admin/*
    ├── graph.py                        # LangGraph (guard → rewrite → rag → agent → tools → extract_ui)
    ├── guard.py                        # L1 Signature Firewall + L2 Llama Prompt Guard 2 + L3 RBAC
    ├── vision.py                       # Pillow preprocessing + Qwen 3.8 27B DL/Damage inspection
    ├── telemetry.py                    # SQLite metrics, latency percentiles, audit & trace queries
    ├── tools.py                        # Fleet, quote, HITL booking/cancel, IST formatting, navigation
    ├── rag.py                          # FastEmbed vector store + BM25 lexical fallback
    ├── knowledge_base.py               # Website routes, components, and policy RAG corpus
    ├── pyproject.toml
    └── requirements.txt
```

---

## Prerequisites & Environment Configuration

- **Node.js** `v18+` and **npm**
- **Python** `3.11+` (`uv` or `pip`)
- **MongoDB** URI (`MONGO_URL` in `server/.env` or configured in `server/index.js`)
- **Groq API Key** (`ai-service/.env`)
- **Firebase Web App Config** (`vite-project/.env` / `vite-project/src/firebase.js`)

### 1. Backend (`server/.env`)
```env
JWT_SECRET=your_jwt_secret
ADMIN_SIGNUP_CODE=your_signup_code
MONGO_URL=your_mongodb_connection_string
```

### 2. Frontend (`vite-project/.env`)
```env
VITE_FIREBASE_API_KEY=your_firebase_web_api_key
VITE_AI_API_URL=http://localhost:8000/chat
```

### 3. AI Service (`ai-service/.env`)
```env
GROQ_API_KEY=your_groq_api_key
EXPRESS_BASE_URL=http://localhost:5000
GROQ_MODEL=openai/gpt-oss-120b
PROMPT_GUARD_MODEL=meta-llama/llama-prompt-guard-2-86m
PROMPT_GUARD_THRESHOLD=0.70
VISION_MODEL=qwen/qwen3.8-27b
```

---

## How to Run Locally

Open **three terminals** from the repository root:

### 1. Express Backend (`http://localhost:5000`)
```bash
cd server
npm install
npm start
```

### 2. Python AI & Vision Service (`http://localhost:8000`)
```bash
cd ai-service
# Using uv:
uv sync
python main.py

# Or using venv + pip:
python -m venv .venv
.venv\Scripts\Activate.ps1   # Windows PowerShell
pip install -r requirements.txt
python main.py
```

### 3. React + Vite Frontend (`http://localhost:5173`)
```bash
cd vite-project
npm install
npm run dev
```

Build check for production frontend bundle:
```bash
cd vite-project
npm run build
```

---

## API Reference

### Express Backend (`:5000`)
- **Auth (`/api/auth`)**
  - `POST /api/auth/signup` — Register user or admin (`ADMIN_SIGNUP_CODE`)
  - `POST /api/auth/signin` — Email/password login returning JWT + user profile
  - `POST /api/auth/google` — Firebase Google Sign-In user sync
  - `POST /api/auth/forgot-password` & `POST /api/auth/reset-password` — Reset token flow
- **Users (`/api/user`)**
  - `GET /api/user/all` — List all users *(Admin)*
  - `GET /api/user/:id` — Get profile *(Owner or Admin)*
  - `PUT /api/user/update/:id` — Update username/avatar *(Owner or Admin)*
  - `PUT /api/user/:id/dl-verification` — Save AI Vision DL KYC verification *(Owner or Admin)*
  - `DELETE /api/user/:id` — Delete user, clean up bookings, and restore vehicle availability *(Admin)*
- **Vehicles**
  - `GET /getImage` — List fleet with populated `ownerId` details
  - `POST /upload` — Upload vehicle image, pricing, RC detail, `vehicleType`, and `ownerId`
  - `DELETE /api/vehicle/:id` — Delete vehicle & linked bookings *(Admin)*
- **Bookings (`/api/booking`)**
  - `POST /api/booking/create` — Create booking with overlap protection & optional `dlVerification` *(Authenticated)*
  - `GET /api/booking/user/:userId` — List user's bookings *(Owner or Admin)*
  - `GET /api/booking/all` — List all bookings *(Admin)*
  - `PUT /api/booking/:id/status` — Update booking status (`completed` marks vehicle available) *(Admin or owner payment confirm)*
  - `PUT /api/booking/:id/cancel` — Cancel booking & unlock vehicle *(Owner or Admin)*
  - `PUT /api/booking/:id/feedback` — Submit 1–5 star rating + comment *(Owner or Admin)*
  - `PUT /api/booking/:id/inspection` — Save AI `preTrip` / `postTrip` inspection report *(Owner or Admin)*
  - `DELETE /api/booking/user/:userId/history` — Clear user's completed/cancelled booking history *(Owner or Admin)*
  - `DELETE /api/booking/:id` — Delete booking & restore vehicle availability if idle *(Admin)*

### Python AI & Vision Service (`:8000`)
- `GET /health` — Service & Prompt Guard model status
- `POST /transcribe` — Voice STT via Groq Whisper (`whisper-large-v3-turbo`)
- `POST /chat/stream` — SSE streaming LangGraph workflow (Prompt Guard → Rewrite → RAG → ReAct Agent → UI/HITL cards)
- `POST /chat` — Non-streaming chat endpoint
- `POST /chat/confirm` & `POST /chat/hitl-dismiss` — Execute or dismiss HITL booking/cancellation actions
- `POST /vision/verify-dl` — Multimodal Driving License KYC verification (`qwen/qwen3.8-27b` + `Pillow`)
- `POST /vision/inspect-damage` — Single-photo or Before-vs-After vehicle damage inspection
- `GET /admin/ai-analytics` — Admin JWT-verified AI metrics, latency percentiles, HITL funnel, audit logs & traces
- `POST /admin/prompt-guard/test` — Admin JWT-verified live Prompt Guard testing bench

---

## Resume-Ready Bullet Points (For Interviews & CV)

Use these points directly on your resume (every component and model listed is implemented in this repository):

> **Vehicle Rental System — Full-Stack MERN + Agentic AI & Vision Platform** *(React, Node.js, Express, MongoDB, FastAPI, LangGraph, Groq, SQLite)*
> - Architected a 3-service vehicle rental platform integrating **React + Vite**, **Express/MongoDB (JWT RBAC)**, and a **FastAPI + LangGraph ReAct** microservice with real-time **SSE streaming**, hybrid **FastEmbed/BM25 RAG**, and **Human-in-the-Loop (HITL)** booking confirmation cards.
> - Engineered a **3-Layer Prompt Guard** pipeline combining deterministic regex/NoSQL injection rules (`L1`), neural classification via `meta-llama/llama-prompt-guard-2-86m` (`L2`), cryptographic Express JWT admin verification (`L3`), and automated secret redaction, achieving early-exit LangGraph threat blocking (`guard -> END`).
> - Built a persistent **SQLite AI Observability** store and **Admin AI Analytics** dashboard tracking Avg/P95 latency, intent distribution, tool invocations, HITL booking conversion funnel, security audit logs, and an interactive Prompt Guard test bench.
> - Implemented **Multimodal Vision AI** inspection pipelines (`Pillow` EXIF/resize preprocessing + `qwen/qwen3.8-27b`) for **Driving License KYC verification** and **Before-vs-After pickup/return vehicle damage comparison**, persisting condition scores (`0–100`) and repair estimates to MongoDB.
> - Delivered editable live speech-to-input voice booking (**Web Speech API** + **Groq Whisper `whisper-large-v3-turbo`** fallback), manual pickup/return timestamp validation, and admin complaint-triggered moderation with automated **EmailJS** user notifications.
