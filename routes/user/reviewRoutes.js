const express = require("express");
const router = express.Router();
const { createReview, getReviewsByTenant } = require("../../controllers/user/reviewController.js");
const { auth } = require("../../middlewares/auth");

// Route for a user to create a new review for a specific tenant
// No tenantMiddleware needed since we are writing to the superadmin DB
router.post("/reviews/create", auth, createReview);

// Route to get all reviews for a specific tenant
// No tenantMiddleware needed, as we fetch from the superadmin DB
router.get("/reviews/:tenantId", getReviewsByTenant);

module.exports = router;
