
const express = require('express');
const router = express.Router();

const {
    authenticateToken,
    requirePermission,
    requireProjectAccess
} = require('../middleware/auth.middleware');

const {
    generateSchedule
} = require('../controllers/schedules.controller');

router.use(authenticateToken);

router.post(
    '/:projectId/generate',
    requirePermission('schedule_upload'),
    requireProjectAccess,
    generateSchedule
);

module.exports = router;
