const express = require("express");
const router = express.Router();
const { getAdminReviews } = require("../../controllers/admin/reviewController");
const { verifyAdmin } = require("../../middlewares/adminAuth");
const { tenantMiddleware } = require("../../middlewares/tenantMiddleware");

// Route for an admin to get reviews for their own tenant
router.get("/reviews/my-reviews", verifyAdmin, tenantMiddleware, getAdminReviews);

module.exports = router;
