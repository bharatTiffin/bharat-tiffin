const express = require("express")
const router = express.Router()
const {
  login,
  signup,
  forgetPassword,
  updateFcmToken,
  resetPassword,
  adminLoginDelivery
} = require("../../controllers/user/authController")

const {verifyAdmin} = require("../../middlewares/adminAuth")
// const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")

// Route for user login
router.post("/login", login)
router.post("/fcmTokenUpdation", updateFcmToken);

// Route for admin login to delivery
router.post("/adminLoginDelivery",verifyAdmin, adminLoginDelivery)

// Route for user signup
router.post("/signup", signup)

router.post("/forgotpassword", forgetPassword)
router.post("/auth/resetPassword/:token", resetPassword)

module.exports = router