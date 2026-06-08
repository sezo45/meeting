const Meeting = require('../models/Meeting');
const { v4: uuidv4 } = require('uuid');

/**
 * Generate a short room ID (e.g., "abc-defg-hij")
 */
const generateRoomId = () => {
  const chars = 'abcdefghijklmnopqrstuvwxyz0123456789';
  const segment = (len) => Array.from({ length: len }, () => chars[Math.floor(Math.random() * chars.length)]).join('');
  return `${segment(3)}-${segment(4)}-${segment(3)}`;
};

/**
 * @desc    Create instant meeting
 * @route   POST /api/meetings/instant
 * @access  Private
 */
const createInstantMeeting = async (req, res) => {
  try {
    const { title } = req.body;
    const roomId = generateRoomId();

    const meeting = await Meeting.create({
      title: title || `${req.user.name}'s Meeting`,
      roomId,
      host: req.user._id,
      isInstant: true,
      status: 'active',
      startedAt: new Date(),
      inviteLink: `${process.env.CLIENT_URL}/join/${roomId}`,
    });

    await meeting.populate('host', 'name email avatar');

    res.status(201).json({ success: true, meeting });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Schedule a meeting
 * @route   POST /api/meetings/schedule
 * @access  Private
 */
const scheduleMeeting = async (req, res) => {
  try {
    const { title, description, scheduledAt, settings } = req.body;
    const roomId = generateRoomId();

    const meeting = await Meeting.create({
      title,
      description,
      roomId,
      host: req.user._id,
      isInstant: false,
      scheduledAt: new Date(scheduledAt),
      status: 'scheduled',
      inviteLink: `${process.env.CLIENT_URL}/join/${roomId}`,
      settings: settings || {},
    });

    await meeting.populate('host', 'name email avatar');

    res.status(201).json({ success: true, meeting });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get meeting by room ID
 * @route   GET /api/meetings/:roomId
 * @access  Private
 */
const getMeetingByRoomId = async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ roomId: req.params.roomId })
      .populate('host', 'name email avatar')
      .populate('participants.user', 'name email avatar');

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    res.json({ success: true, meeting });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Get user's meetings (history + scheduled)
 * @route   GET /api/meetings
 * @access  Private
 */
const getUserMeetings = async (req, res) => {
  try {
    const { type = 'all', page = 1, limit = 10 } = req.query;

    let query = {
      $or: [
        { host: req.user._id },
        { 'participants.user': req.user._id },
      ],
    };

    if (type === 'scheduled') query.status = 'scheduled';
    if (type === 'history') query.status = 'ended';
    if (type === 'upcoming') {
      query.status = 'scheduled';
      query.scheduledAt = { $gte: new Date() };
    }

    const total = await Meeting.countDocuments(query);
    const meetings = await Meeting.find(query)
      .populate('host', 'name email avatar')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(parseInt(limit));

    res.json({
      success: true,
      meetings,
      pagination: { total, page: parseInt(page), limit: parseInt(limit), pages: Math.ceil(total / limit) },
    });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    End a meeting
 * @route   PUT /api/meetings/:roomId/end
 * @access  Private
 */
const endMeeting = async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ roomId: req.params.roomId });

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    // Only host can end meeting
    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the host can end the meeting.' });
    }

    const endedAt = new Date();
    const duration = meeting.startedAt ? Math.floor((endedAt - meeting.startedAt) / 1000) : 0;

    await Meeting.findByIdAndUpdate(meeting._id, {
      status: 'ended',
      endedAt,
      duration,
    });

    res.json({ success: true, message: 'Meeting ended.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Update meeting settings
 * @route   PUT /api/meetings/:roomId/settings
 * @access  Private
 */
const updateMeetingSettings = async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ roomId: req.params.roomId });

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only host can update settings.' });
    }

    const updatedMeeting = await Meeting.findByIdAndUpdate(
      meeting._id,
      { $set: { settings: req.body.settings, isLocked: req.body.isLocked } },
      { new: true }
    ).populate('host', 'name email avatar');

    res.json({ success: true, meeting: updatedMeeting });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

/**
 * @desc    Delete a scheduled meeting
 * @route   DELETE /api/meetings/:roomId
 * @access  Private
 */
const deleteMeeting = async (req, res) => {
  try {
    const meeting = await Meeting.findOne({ roomId: req.params.roomId });

    if (!meeting) {
      return res.status(404).json({ success: false, message: 'Meeting not found.' });
    }

    if (meeting.host.toString() !== req.user._id.toString()) {
      return res.status(403).json({ success: false, message: 'Only the host can delete the meeting.' });
    }

    await Meeting.findByIdAndDelete(meeting._id);

    res.json({ success: true, message: 'Meeting deleted.' });
  } catch (error) {
    res.status(500).json({ success: false, message: error.message });
  }
};

module.exports = {
  createInstantMeeting,
  scheduleMeeting,
  getMeetingByRoomId,
  getUserMeetings,
  endMeeting,
  updateMeetingSettings,
  deleteMeeting,
};
