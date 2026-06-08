const express = require('express');
const router = express.Router();
const {
  createInstantMeeting,
  scheduleMeeting,
  getMeetingByRoomId,
  getUserMeetings,
  endMeeting,
  updateMeetingSettings,
  deleteMeeting,
} = require('../controllers/meetingController');
const { protect } = require('../middleware/auth');

// All routes are protected
router.use(protect);

router.get('/', getUserMeetings);
router.post('/instant', createInstantMeeting);
router.post('/schedule', scheduleMeeting);
router.get('/:roomId', getMeetingByRoomId);
router.put('/:roomId/end', endMeeting);
router.put('/:roomId/settings', updateMeetingSettings);
router.delete('/:roomId', deleteMeeting);

module.exports = router;
