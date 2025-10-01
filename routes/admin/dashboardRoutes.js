const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const { getDashboardData,deductCredit,deductCreditFromDineIn } = require("../../controllers/admin/dashboardController")
const router = express.Router();

router.get("/main/DashboardData",verifyAdmin,tenantMiddleware,getDashboardData)

router.post("/main/deductCredit",verifyAdmin,tenantMiddleware,deductCredit)
router.post("/main/deductCreditFromDineIn",verifyAdmin,tenantMiddleware,deductCreditFromDineIn)


module.exports = router;