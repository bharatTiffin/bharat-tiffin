const express = require("express");
const router = express.Router();
const { referralCode,getReferralCode } = require("../../controllers/admin/referralCodeController");
const { verifyAdmin } = require("../../middlewares/adminAuth");
const { tenantMiddleware } = require("../../middlewares/tenantMiddleware");

// Route for an admin to get reviews for their own tenant
router.get("/get-referral", verifyAdmin, tenantMiddleware, getReferralCode);
router.put("/update-referral", verifyAdmin, tenantMiddleware, referralCode);

module.exports = router;
