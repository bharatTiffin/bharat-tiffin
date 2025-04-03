const express = require("express");
const router = express.Router();
// const { initiatePayment } = require("../controllers/paymentontroller");

// // Route for initiating payment (Change to POST)
// router.post("/initiatePayment", initiatePayment);


const { createOrder, verifyPayment,getUserPayments } = require("../../controllers/user/paymentController");
const { auth } = require("../../middlewares/auth")
const { verifyAdmin } = require("../../middlewares/adminAuth")
const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")

router.post("/create-order",auth,tenantMiddleware, createOrder);
router.post("/verify-payment",verifyAdmin,tenantMiddleware, verifyPayment);
// router.post("/verify-payment",auth,tenantMiddleware, verifyPayment);
router.get("/user-payments",auth,tenantMiddleware,getUserPayments)

module.exports = router;