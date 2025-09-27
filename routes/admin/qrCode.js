const express = require('express');
const router = express.Router();

// Import middlewares
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

// Import controllers
const { generateQRCode,getDailyMealRedemptions,getQRCode } = require('../../controllers/admin/qrCodeController');

// router.get('/qrcode', verifyAdmin, tenantMiddleware, getQRCode);
// router.post('/qrcode-generate', verifyAdmin, tenantMiddleware, generateQRCode);
// router.get('/qrcode/meal-redemptions', verifyAdmin, tenantMiddleware, getDailyMealRedemptions);
router.post('/qrcode-generate', verifyAdmin, tenantMiddleware, generateQRCode);             // ✅ Clear action
router.get('/qrcode/get-generated-qrcode', verifyAdmin, tenantMiddleware, getQRCode);                           // ✅ Clean
router.get('/qrcode/meal-redemptions', verifyAdmin, tenantMiddleware, getDailyMealRedemptions); // ✅ Nested under qrcode

module.exports = router;
