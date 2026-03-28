const express = require("express");
const router = express.Router();
// const { initiatePayment } = require("../controllers/paymentontroller");

// // Route for initiating payment (Change to POST)
// router.post("/initiatePayment", initiatePayment);


const { createOrder, verifyPayment, getUserPayments, createOrderByAdmin, verifyPaymentByAdmin, getCheckoutDetails } = require("../../controllers/user/paymentController");
const { auth } = require("../../middlewares/auth")
const { verifyAdmin } = require("../../middlewares/adminAuth")
const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")

router.post("/create-order", auth, tenantMiddleware, createOrder);
router.post("/create-order-admin", auth, tenantMiddleware, createOrderByAdmin);
router.post("/verify-payment", verifyAdmin, tenantMiddleware, verifyPayment);
router.post("/verify-payment-admin", verifyAdmin, tenantMiddleware, verifyPaymentByAdmin);
router.post("/checkout-details", auth, tenantMiddleware, getCheckoutDetails);
router.get("/user-payments", auth, tenantMiddleware, getUserPayments)

module.exports = router;