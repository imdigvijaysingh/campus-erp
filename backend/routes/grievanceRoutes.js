const express = require('express');
const {
  createGrievance,
  getGrievances,
  updateGrievance,
  getNotificationEmail,
  updateNotificationEmail
} = require('../controllers/grievanceController');
const { protect, authorize } = require('../middleware/authMiddleware');

const router = express.Router();

router.route('/notification-email')
  .get(protect, authorize('SuperAdmin', 'Admin'), getNotificationEmail)
  .put(protect, authorize('SuperAdmin', 'Admin'), updateNotificationEmail);

router.route('/')
  .post(createGrievance)
  .get(protect, authorize('SuperAdmin', 'Admin', 'Staff'), getGrievances);

router.route('/:id')
  .put(protect, authorize('SuperAdmin', 'Admin', 'Staff'), updateGrievance);

module.exports = router;
