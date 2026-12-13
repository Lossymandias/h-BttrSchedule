const express = require('express');
const router = express.Router();

const {
    authenticateToken,
    requirePermission,
    requireProjectAccess
} = require('../middleware/auth.middleware');

const {
    getMeetings,
    getClients,
    getMeeting,
    updateMeeting,
    createScheduledMeeting
} = require('../controllers/meetings.controller');

const {
    getMeetingDocumentation,
    downloadMeetingDocumentation
} = require('../controllers/documentation.controller');

router.use(authenticateToken);

// List meetings for a project.
router.get(
    '/:projectId',
    requireProjectAccess,
    getMeetings
);

// List clients for a project.
router.get(
    '/:projectId/clients',
    requireProjectAccess,
    getClients
);

// Check whether the matching PDF exists.
router.get(
    '/:projectId/:meetingId/documentation',
    requireProjectAccess,
    getMeetingDocumentation
);

// Download the matching PDF.
router.get(
    '/:projectId/:meetingId/documentation/download',
    requireProjectAccess,
    downloadMeetingDocumentation
);

// Create a database meeting from a solver schedule entry.
router.post(
    '/:projectId/schedule/:scheduleId/:clientId/:meetingIndex/create',
    requirePermission('meetings'),
    requireProjectAccess,
    createScheduledMeeting
);

// Get an individual meeting.
router.get(
    '/:projectId/:id',
    requireProjectAccess,
    getMeeting
);

// Update an individual meeting.
router.put(
    '/:projectId/:id',
    requirePermission('meetings'),
    requireProjectAccess,
    updateMeeting
);

module.exports = router;