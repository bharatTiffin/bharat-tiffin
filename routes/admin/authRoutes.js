// Authentication API (Admin)
const express = require('express');
const { loginAdmin,forgetPassword,resetPassword,updateTenantFcmToken } = require('../../controllers/admin/authController');

const router = express.Router();

router.post('/login', loginAdmin);
router.post("/fcmTokenUpdation", updateTenantFcmToken);

router.post("/forgotpassword", forgetPassword)
router.post("/auth/resetPassword/:token", resetPassword)


module.exports = router;
