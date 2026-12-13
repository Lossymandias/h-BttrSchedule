
const express = require('express');
const router = express.Router();

const controller = require('../controllers/projects.controller');

const {
    authenticateToken,
    requirePermission
} = require('../middleware/auth.middleware');

router.use(authenticateToken);

router.get('/', controller.getProjects);

router.get('/:id', controller.getProject);
router.put(
    '/:id',
    requirePermission('admin'),
    controller.updateProject
);
// Only administrators can create projects.
router.post(
    '/',
    requirePermission('admin'),
    controller.createProject
);

module.exports = router;
