const express = require("express");
const { guestView, userView, userCall,getAnalytics } = require("../../controllers/admin/tenantAnalyticsController");
const { auth } = require("../../middlewares/auth");

const router = express.Router();

// Guest can access this
router.post("/view/guest/:tenantId", guestView);

// Logged-in user can access these
router.post("/view/user/:tenantId", auth, userView);
router.post("/call/user/:tenantId", auth, userCall);


router.get("/report/:tenantId", getAnalytics);

module.exports = router;
