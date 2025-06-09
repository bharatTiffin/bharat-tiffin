// API for adding/removing states dynamically
const express = require("express");
const {
  createTenant,
  createOrder,
  createOrUpdateTenantAndVerifyPayment,
  createOrderMobile,
  updateTenantAndVerifyPaymentMobile,
  newAdminAccountCreation
  // getTenantsByState,
} = require("../../controllers/superAdmin/paymentController");

const { verifySuperAdmin } = require("../../middlewares/superadminAuth");
const { auth } = require("../../middlewares/auth");

const router = express.Router();

router.post("/payment/tenant/create", createTenant);
router.post("/create-order", createOrder);
router.post("/verify-payment", createOrUpdateTenantAndVerifyPayment);
// router.get("/user-payments",auth,tenantMiddleware,getUserPayments)


//Mobile
router.post("/createOrderMobile", auth,createOrderMobile);
router.post("/verify-payment-mobile",auth, updateTenantAndVerifyPaymentMobile);


//Phone Admin creation
router.post("/new-admin-account-creation", newAdminAccountCreation);

module.exports = router;