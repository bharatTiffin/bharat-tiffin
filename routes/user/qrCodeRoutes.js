const express = require('express');
const router = express.Router();

// Import middlewares
const {auth} = require("../../middlewares/auth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

// Import controllers
const { scanQRCode,redeemMeal,getUserMealHistory } = require('../../controllers/user/qrCodeController');

// QR Code Routes
router.post('/redeemMeal', auth, tenantMiddleware, redeemMeal);
router.get('/scan/getUserMealHistory', auth, tenantMiddleware, getUserMealHistory);
router.get('/scan/:tenantId', auth, tenantMiddleware, scanQRCode);

module.exports = router;
