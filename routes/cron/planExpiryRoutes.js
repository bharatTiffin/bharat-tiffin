const express = require('express');
const router = express.Router();
const { runPlanExpiry } = require('../../controllers/cron/planExpiryController');

// Protected by CRON_SECRET inside the controller (UptimeRobot can't send a login token).
// Express also answers HEAD requests with this handler, so either monitor type works.
router.get('/expire-plans', runPlanExpiry);

module.exports = router;
