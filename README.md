# MeetSpace 🎥

> A production-ready, full-stack video conferencing platform built with WebRTC, Socket.io, React, and Node.js.

---

## ✨ Features

### Authentication
- Register / Login / Logout
- JWT-based protected routes
- User profile with avatar & bio
- Password change

### Meetings
- Instant meeting creation with unique room IDs
- Schedule future meetings with invite links
- Join by Room ID or invite link
- Meeting preview / lobby screen
- Meeting history with duration tracking

### Video Conference
- Real-time video & audio via WebRTC (P2P)
- Multi-participant responsive video grid
- Active speaker highlight
- Mute / Unmute toggle
- Camera on / off toggle
- Screen sharing
- Fullscreen mode
- Raise hand
- Leave meeting

### Chat
- Real-time in-meeting chat via Socket.io
- Timestamps, auto-scroll
- Unread message badge

### Participants Panel
- Live participant list
- Host badge, mic & camera status indicators

### Host Controls
- Mute participants
- Remove participants
- Lock / unlock meeting
- End meeting for everyone

### UX
- Google Meet–inspired dark UI
- Dark / Light mode toggle (DaisyUI themes)
- Mobile-first responsive design
- React Hot Toast notifications
- DaisyUI skeleton loading
- Lazy-loaded pages (React Suspense)

---

## 🛠 Tech Stack

| Layer | Tech |
|-------|------|
| Frontend | React 18 + Vite, Tailwind CSS, DaisyUI, Lucide Icons |
| Realtime | Socket.io (client + server) |
| Video | WebRTC (native browser APIs) |
| Backend | Node.js, Express.js |
| Database | MongoDB + Mongoose |
| Auth | JWT + bcryptjs |
| Notifications | React Hot Toast |

---

## 🚀 Quick Start

### Prerequisites
- **Node.js** ≥ 18
- **MongoDB** running locally (or a MongoDB Atlas URI)

### 1. Clone & Install

```bash
git clone <repo-url>
cd meetspace

# Install all dependencies
npm install --prefix backend
npm install --prefix frontend
```

### 2. Configure Environment

```bash
# Backend
cp backend/.env.example backend/.env
# Edit backend/.env and set your MONGODB_URI and JWT_SECRET

# Frontend (defaults work for local dev)
# frontend/.env is pre-configured for localhost
```

### 3. Start Development Servers

**Terminal 1 – Backend:**
```bash
cd backend
npm run dev
# Runs on http://localhost:5000
```

**Terminal 2 – Frontend:**
```bash
cd frontend
npm run dev
# Runs on http://localhost:5173
```

Then open **http://localhost:5173** in your browser.

---

## 📁 Project Structure

```
meetspace/
├── backend/
│   ├── config/
│   │   └── db.js              # MongoDB connection
│   ├── controllers/
│   │   ├── authController.js  # Register, login, profile
│   │   └── meetingController.js
│   ├── middleware/
│   │   ├── auth.js            # JWT protect middleware
│   │   └── errorHandler.js
│   ├── models/
│   │   ├── User.js
│   │   └── Meeting.js
│   ├── routes/
│   │   ├── authRoutes.js
│   │   └── meetingRoutes.js
│   ├── sockets/
│   │   └── socketHandler.js   # Socket.io + WebRTC signaling
│   ├── .env
│   └── server.js
│
└── frontend/
    └── src/
        ├── components/
        │   ├── conference/
        │   │   ├── VideoTile.jsx
        │   │   ├── VideoGrid.jsx
        │   │   └── ControlBar.jsx
        │   ├── chat/
        │   │   └── ChatSidebar.jsx
        │   ├── participants/
        │   │   └── ParticipantsSidebar.jsx
        │   └── ui/
        │       ├── Avatar.jsx
        │       └── GlobalLoader.jsx
        ├── context/
        │   ├── AuthContext.jsx
        │   └── ThemeContext.jsx
        ├── hooks/
        │   ├── useMediaDevices.js
        │   └── useConference.js
        ├── layouts/
        │   └── DashboardLayout.jsx
        ├── pages/
        │   ├── LoginPage.jsx
        │   ├── RegisterPage.jsx
        │   ├── DashboardPage.jsx
        │   ├── LobbyPage.jsx
        │   ├── ConferencePage.jsx
        │   ├── JoinPage.jsx
        │   ├── SchedulePage.jsx
        │   ├── HistoryPage.jsx
        │   ├── ProfilePage.jsx
        │   └── NotFoundPage.jsx
        ├── routes/
        │   ├── ProtectedRoute.jsx
        │   └── PublicRoute.jsx
        └── services/
            ├── api.js          # Axios API client
            ├── socket.js       # Socket.io client
            └── webrtc.js       # WebRTC service
```

---

## 🌐 API Endpoints

### Auth
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/auth/register` | Register new user |
| POST | `/api/auth/login` | Login |
| GET | `/api/auth/me` | Get current user |
| PUT | `/api/auth/profile` | Update profile |
| PUT | `/api/auth/change-password` | Change password |
| POST | `/api/auth/logout` | Logout |

### Meetings
| Method | Route | Description |
|--------|-------|-------------|
| POST | `/api/meetings/instant` | Create instant meeting |
| POST | `/api/meetings/schedule` | Schedule a meeting |
| GET | `/api/meetings` | List user's meetings |
| GET | `/api/meetings/:roomId` | Get meeting details |
| PUT | `/api/meetings/:roomId/end` | End a meeting |
| DELETE | `/api/meetings/:roomId` | Delete a meeting |

---

## 🔌 Socket Events

### Client → Server
| Event | Payload | Description |
|-------|---------|-------------|
| `join-room` | `{ roomId, userName, audioEnabled, videoEnabled }` | Join a room |
| `leave-room` | `{ roomId }` | Leave a room |
| `webrtc-offer` | `{ targetSocketId, offer }` | Send WebRTC offer |
| `webrtc-answer` | `{ targetSocketId, answer }` | Send WebRTC answer |
| `ice-candidate` | `{ targetSocketId, candidate }` | Exchange ICE candidates |
| `toggle-audio` | `{ roomId, enabled }` | Toggle microphone |
| `toggle-video` | `{ roomId, enabled }` | Toggle camera |
| `send-message` | `{ roomId, message }` | Send chat message |
| `raise-hand` | `{ roomId, raised }` | Raise / lower hand |
| `end-meeting` | `{ roomId }` | Host ends meeting |
| `lock-meeting` | `{ roomId, locked }` | Host locks room |

### Server → Client
| Event | Description |
|-------|-------------|
| `room-participants` | Current participants on join |
| `participant-joined` | New participant entered |
| `participant-left` | Participant exited |
| `receive-message` | Incoming chat message |
| `meeting-ended` | Host ended meeting |
| `force-mute` | Host muted you |
| `force-remove` | Host removed you |

---

## 🔐 Environment Variables

### Backend (`backend/.env`)
```env
PORT=5000
MONGODB_URI=mongodb://localhost:27017/meetspace
JWT_SECRET=your_super_secret_key_here
JWT_EXPIRE=7d
CLIENT_URL=http://localhost:5173
NODE_ENV=development
```

### Frontend (`frontend/.env`)
```env
VITE_API_URL=/api
VITE_SOCKET_URL=http://localhost:5000
```

---

## 🚢 Production Deployment

1. Build the frontend: `npm run build --prefix frontend`
2. Serve `frontend/dist` as static files from Express or a CDN
3. Set `NODE_ENV=production` and use a production MongoDB URI
4. Use HTTPS (required for camera/mic access in browsers)
5. For multi-server scaling, add Redis adapter to Socket.io

---

## 📝 License

MIT © MeetSpace
