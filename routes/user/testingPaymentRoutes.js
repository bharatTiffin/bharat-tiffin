// const express = require("express");
// const { createPayment, cashfreeWebhookController } = require("../../controllers/vendor/cashFreeController");
// const {cashfreeWebhookMiddleware} = require("../../middlewares/webHook")
// const {auth} = require("../../middlewares/auth")
// const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

// const router = express.Router();

// // router.post("/create-payment",auth,tenantMiddleware,createPayment);
// router.post("/create-payment",createPayment);
// router.post("/cashfree-webhook", cashfreeWebhookMiddleware, cashfreeWebhookController);

// module.exports = router;

const express = require("express");
const { createPayment, cashfreeWebhookController } = require("../../controllers/vendor/cashFreeController");
const { cashfreeWebhookMiddleware } = require("../../middlewares/webHook");
//const { auth } = require("../../middlewares/auth");
//const { tenantMiddleware } = require("../../middlewares/tenantMiddleware");

const router = express.Router();

// router.post("/create-payment",auth,tenantMiddleware,createPayment);
router.post("/create-payment", createPayment);
router.post("/cashfree-webhook", express.raw({ type: 'application/json' }), cashfreeWebhookMiddleware, cashfreeWebhookController); // Apply express.raw here!

module.exports = router;