const express = require('express');
const router = express.Router();

// Import middlewares
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

// Import controllers
const { toggleUserQRScanner,generateQRCode,getDailyMealRedemptions,getQRCode } = require('../../controllers/admin/qrCodeController');

// In routes/qrCodeRoutes.js
const { generateMonthlyReport } = require('../../controllers/admin/reportController');

router.post('/qrcode/generate-report', verifyAdmin, tenantMiddleware,generateMonthlyReport);

// router.get('/qrcode', verifyAdmin, tenantMiddleware, getQRCode);
// router.post('/qrcode-generate', verifyAdmin, tenantMiddleware, generateQRCode);
// router.get('/qrcode/meal-redemptions', verifyAdmin, tenantMiddleware, getDailyMealRedemptions);
router.post('/qrcode-generate', verifyAdmin, tenantMiddleware, generateQRCode);             // ✅ Clear action
router.get('/qrcode/get-generated-qrcode', verifyAdmin, tenantMiddleware, getQRCode);                           // ✅ Clean
router.get('/qrcode/meal-redemptions', verifyAdmin, tenantMiddleware, getDailyMealRedemptions); // ✅ Nested under qrcode

router.put('/qrcode/toggle-qr-scanner', verifyAdmin,tenantMiddleware, toggleUserQRScanner);


module.exports = router;
