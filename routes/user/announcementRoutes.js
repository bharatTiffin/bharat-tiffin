const express = require("express");
const { auth } = require("../../middlewares/auth");
const { tenantMiddleware } = require("../../middlewares/tenantMiddleware");
const { getCustomerAnnouncements } = require("../../controllers/user/announcementController");

const router = express.Router();

// Customer route - only GET
router.post("/announcements", auth, tenantMiddleware, getCustomerAnnouncements);

module.exports = router;
