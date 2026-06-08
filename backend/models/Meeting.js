const mongoose = require('mongoose');

const participantSchema = new mongoose.Schema({
  user: { type: mongoose.Schema.Types.ObjectId, ref: 'User' },
  name: String,
  joinedAt: { type: Date, default: Date.now },
  leftAt: Date,
  isGuest: { type: Boolean, default: false },
});

const meetingSchema = new mongoose.Schema(
  {
    title: {
      type: String,
      required: [true, 'Meeting title is required'],
      trim: true,
      maxlength: [100, 'Title cannot exceed 100 characters'],
    },
    roomId: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    host: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    description: {
      type: String,
      maxlength: [500, 'Description cannot exceed 500 characters'],
      default: '',
    },
    password: {
      type: String,
      default: null,
    },
    isLocked: {
      type: Boolean,
      default: false,
    },
    isInstant: {
      type: Boolean,
      default: true,
    },
    scheduledAt: {
      type: Date,
      default: null,
    },
    startedAt: {
      type: Date,
      default: null,
    },
    endedAt: {
      type: Date,
      default: null,
    },
    duration: {
      type: Number, // Duration in seconds
      default: 0,
    },
    status: {
      type: String,
      enum: ['scheduled', 'active', 'ended'],
      default: 'scheduled',
    },
    participants: [participantSchema],
    maxParticipants: {
      type: Number,
      default: 100,
    },
    inviteLink: {
      type: String,
      default: '',
    },
    settings: {
      allowChat: { type: Boolean, default: true },
      allowScreenShare: { type: Boolean, default: true },
      allowRaiseHand: { type: Boolean, default: true },
      muteOnJoin: { type: Boolean, default: false },
      videoOffOnJoin: { type: Boolean, default: false },
      waitingRoom: { type: Boolean, default: false },
    },
  },
  {
    timestamps: true,
  }
);

// Virtual for participant count
meetingSchema.virtual('participantCount').get(function () {
  return this.participants.length;
});

meetingSchema.set('toJSON', { virtuals: true });

module.exports = mongoose.model('Meeting', meetingSchema);
