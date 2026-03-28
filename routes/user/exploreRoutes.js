const express = require("express");
const router = express.Router();
const { auth } = require("../../middlewares/auth");
const { isCustomer } = require("../../middlewares/auth");
const { getTenantsForUser } = require("../../controllers/user/exploreController");

// Get tenants for Explore tab (filtered by referral when user has valid referral)
router.get("/tenants/:stateName", auth, isCustomer, getTenantsForUser);

module.exports = router;
