// API for adding/removing states dynamically
const express = require("express");
const {
  createTenant,
  createOrder,
  createOrUpdateTenantAndVerifyPayment
  // getTenantsByState,
} = require("../../controllers/superAdmin/paymentController");

const { verifySuperAdmin } = require("../../middlewares/superadminAuth");
// const { auth } = require("../../middlewares/auth");

const router = express.Router();

router.post("/payment/tenant/create", createTenant);
router.post("/create-order", createOrder);
router.post("/verify-payment", createOrUpdateTenantAndVerifyPayment);
// router.get("/user-payments",auth,tenantMiddleware,getUserPayments)

module.exports = router;