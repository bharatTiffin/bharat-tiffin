const express = require("express");
const router = express.Router();
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const { getAllPayments,getAllPaymentsMonthly,getMealDataByYearMonth,getTenantPlanDetails } = require("../../controllers/admin/paymentController")

router.get("/main/getAllPayments",verifyAdmin,tenantMiddleware,getAllPayments)
router.get("/main/getAllPaymentsMonthly",verifyAdmin,tenantMiddleware,getAllPaymentsMonthly)
router.get("/main/meals/:year/:month",verifyAdmin,tenantMiddleware,getMealDataByYearMonth)
router.get("/main/getTenantPlanDetails",verifyAdmin,getTenantPlanDetails)

// ?month=3&year=2025

module.exports = router;