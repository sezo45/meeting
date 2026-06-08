const jwt = require('jsonwebtoken');
const User = require('../models/User');
const Meeting = require('../models/Meeting');

// Track rooms: roomId -> Map(socketId -> participantData)
const rooms = new Map();

/**
 * Authenticate socket connection via JWT
 */
const authenticateSocket = async (socket, next) => {
  try {
    const token = socket.handshake.auth?.token || socket.handshake.headers?.authorization?.split(' ')[1];

    if (!token) {
      // Allow unauthenticated connections (guests) with limited access
      socket.user = { _id: `guest_${socket.id}`, name: 'Guest', isGuest: true };
      return next();
    }

    const decoded = jwt.verify(token, process.env.JWT_SECRET);
    const user = await User.findById(decoded.id).select('-password');

    if (!user) {
      socket.user = { _id: `guest_${socket.id}`, name: 'Guest', isGuest: true };
      return next();
    }

    socket.user = user;
    next();
  } catch (error) {
    socket.user = { _id: `guest_${socket.id}`, name: 'Guest', isGuest: true };
    next();
  }
};

/**
 * Main socket handler
 */
const socketHandler = (io) => {
  // Auth middleware
  io.use(authenticateSocket);

  io.on('connection', (socket) => {
    console.log(`🔌 Socket connected: ${socket.id} | User: ${socket.user?.name}`);

    // ─────────────────────────────────────────────
    // ROOM / MEETING EVENTS
    // ─────────────────────────────────────────────

    /**
     * Join a meeting room
     */
    socket.on('join-room', async ({ roomId, userName, audioEnabled, videoEnabled }) => {
      try {
        const meeting = await Meeting.findOne({ roomId }).populate('host', '_id name');
        if (!meeting) {
          socket.emit('error', { message: 'Meeting not found.' });
          return;
        }

        if (meeting.isLocked && meeting.host._id.toString() !== socket.user._id?.toString()) {
          socket.emit('error', { message: 'Meeting is locked.' });
          return;
        }

        // Join the Socket.io room
        socket.join(roomId);
        socket.currentRoom = roomId;

        // Initialize room if needed
        if (!rooms.has(roomId)) rooms.set(roomId, new Map());
        const room = rooms.get(roomId);

        const participantData = {
          socketId: socket.id,
          userId: socket.user._id,
          name: userName || socket.user.name,
          avatar: socket.user.avatar || `https://ui-avatars.com/api/?name=${encodeURIComponent(userName || 'Guest')}&background=6366f1&color=fff`,
          isHost: meeting.host._id.toString() === socket.user._id?.toString(),
          isGuest: socket.user.isGuest || false,
          audioEnabled: audioEnabled !== false,
          videoEnabled: videoEnabled !== false,
          screenSharing: false,
          handRaised: false,
          joinedAt: Date.now(),
        };

        room.set(socket.id, participantData);

        // Save participant to DB
        if (!socket.user.isGuest) {
          await Meeting.findByIdAndUpdate(meeting._id, {
            $push: {
              participants: {
                user: socket.user._id,
                name: participantData.name,
                joinedAt: new Date(),
              },
            },
            $set: { status: 'active', startedAt: meeting.startedAt || new Date() },
          });
        }

        // Send current room participants to the new joiner
        const participants = Array.from(room.values());
        socket.emit('room-participants', { participants, meeting });

        // Notify others about the new participant
        socket.to(roomId).emit('participant-joined', { participant: participantData });

        console.log(`👤 ${participantData.name} joined room ${roomId}. Total: ${room.size}`);
      } catch (error) {
        console.error('join-room error:', error);
        socket.emit('error', { message: 'Failed to join meeting.' });
      }
    });

    /**
     * Leave a meeting room
     */
    socket.on('leave-room', ({ roomId }) => {
      handleLeaveRoom(socket, io, roomId);
    });

    // ─────────────────────────────────────────────
    // WebRTC SIGNALING
    // ─────────────────────────────────────────────

    /**
     * WebRTC: Send offer to specific peer
     */
    socket.on('webrtc-offer', ({ targetSocketId, offer, roomId }) => {
      io.to(targetSocketId).emit('webrtc-offer', {
        offer,
        fromSocketId: socket.id,
        fromUser: rooms.get(roomId)?.get(socket.id),
      });
    });

    /**
     * WebRTC: Send answer to specific peer
     */
    socket.on('webrtc-answer', ({ targetSocketId, answer }) => {
      io.to(targetSocketId).emit('webrtc-answer', {
        answer,
        fromSocketId: socket.id,
      });
    });

    /**
     * WebRTC: Exchange ICE candidates
     */
    socket.on('ice-candidate', ({ targetSocketId, candidate }) => {
      io.to(targetSocketId).emit('ice-candidate', {
        candidate,
        fromSocketId: socket.id,
      });
    });

    // ─────────────────────────────────────────────
    // MEDIA CONTROLS
    // ─────────────────────────────────────────────

    socket.on('toggle-audio', ({ roomId, enabled }) => {
      const room = rooms.get(roomId);
      if (room?.has(socket.id)) {
        room.get(socket.id).audioEnabled = enabled;
        socket.to(roomId).emit('participant-audio-toggle', { socketId: socket.id, enabled });
      }
    });

    socket.on('toggle-video', ({ roomId, enabled }) => {
      const room = rooms.get(roomId);
      if (room?.has(socket.id)) {
        room.get(socket.id).videoEnabled = enabled;
        socket.to(roomId).emit('participant-video-toggle', { socketId: socket.id, enabled });
      }
    });

    socket.on('screen-share-started', ({ roomId }) => {
      const room = rooms.get(roomId);
      if (room?.has(socket.id)) {
        room.get(socket.id).screenSharing = true;
        socket.to(roomId).emit('participant-screen-share', { socketId: socket.id, sharing: true });
      }
    });

    socket.on('screen-share-stopped', ({ roomId }) => {
      const room = rooms.get(roomId);
      if (room?.has(socket.id)) {
        room.get(socket.id).screenSharing = false;
        socket.to(roomId).emit('participant-screen-share', { socketId: socket.id, sharing: false });
      }
    });

    socket.on('raise-hand', ({ roomId, raised }) => {
      const room = rooms.get(roomId);
      if (room?.has(socket.id)) {
        room.get(socket.id).handRaised = raised;
        io.to(roomId).emit('participant-hand-raised', { socketId: socket.id, raised });
      }
    });

    socket.on('speaking', ({ roomId, speaking }) => {
      socket.to(roomId).emit('participant-speaking', { socketId: socket.id, speaking });
    });

    // ─────────────────────────────────────────────
    // CHAT
    // ─────────────────────────────────────────────

    socket.on('send-message', ({ roomId, message }) => {
      const room = rooms.get(roomId);
      const participant = room?.get(socket.id);

      if (!participant) return;

      const chatMessage = {
        id: Date.now() + Math.random(),
        socketId: socket.id,
        userId: participant.userId,
        name: participant.name,
        avatar: participant.avatar,
        message: message.trim(),
        timestamp: new Date().toISOString(),
      };

      io.to(roomId).emit('receive-message', chatMessage);
    });

    // ─────────────────────────────────────────────
    // HOST CONTROLS
    // ─────────────────────────────────────────────

    socket.on('mute-participant', ({ roomId, targetSocketId }) => {
      if (!isHost(socket, roomId)) return;
      io.to(targetSocketId).emit('force-mute');
    });

    socket.on('remove-participant', ({ roomId, targetSocketId }) => {
      if (!isHost(socket, roomId)) return;
      io.to(targetSocketId).emit('force-remove', { message: 'You have been removed from the meeting.' });
      const targetSocket = io.sockets.sockets.get(targetSocketId);
      if (targetSocket) handleLeaveRoom(targetSocket, io, roomId);
    });

    socket.on('lock-meeting', async ({ roomId, locked }) => {
      if (!isHost(socket, roomId)) return;
      await Meeting.findOneAndUpdate({ roomId }, { isLocked: locked });
      io.to(roomId).emit('meeting-locked', { locked });
    });

    socket.on('end-meeting', async ({ roomId }) => {
      if (!isHost(socket, roomId)) return;

      const endedAt = new Date();
      const meeting = await Meeting.findOne({ roomId });
      const duration = meeting?.startedAt ? Math.floor((endedAt - meeting.startedAt) / 1000) : 0;

      await Meeting.findOneAndUpdate({ roomId }, { status: 'ended', endedAt, duration });

      io.to(roomId).emit('meeting-ended', { message: 'The host has ended the meeting.' });

      // Remove all participants from room
      const room = rooms.get(roomId);
      if (room) rooms.delete(roomId);
    });

    // ─────────────────────────────────────────────
    // DISCONNECT
    // ─────────────────────────────────────────────

    socket.on('disconnect', () => {
      console.log(`🔌 Socket disconnected: ${socket.id}`);
      if (socket.currentRoom) {
        handleLeaveRoom(socket, io, socket.currentRoom);
      }
    });
  });
};

/**
 * Handle a participant leaving a room
 */
const handleLeaveRoom = async (socket, io, roomId) => {
  socket.leave(roomId);
  const room = rooms.get(roomId);
  if (!room) return;

  const participant = room.get(socket.id);
  room.delete(socket.id);

  if (participant) {
    socket.to(roomId).emit('participant-left', { socketId: socket.id, participant });

    // Update DB
    if (!participant.isGuest) {
      await Meeting.findOneAndUpdate(
        { roomId, 'participants.user': participant.userId },
        { $set: { 'participants.$.leftAt': new Date() } }
      );
    }
  }

  // Clean up empty rooms
  if (room.size === 0) {
    rooms.delete(roomId);
  }
};

/**
 * Check if socket user is the host of the room
 */
const isHost = (socket, roomId) => {
  const room = rooms.get(roomId);
  return room?.get(socket.id)?.isHost === true;
};

module.exports = socketHandler;
