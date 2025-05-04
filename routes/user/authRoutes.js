const express = require("express")
const router = express.Router()
const {
  login,
  signup,
  forgetPassword,
  updateFcmToken,
  resetPassword
} = require("../../controllers/user/authController")

// const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")

// Route for user login
router.post("/login", login)
router.post("/fcmTokenUpdation", updateFcmToken);

// Route for user signup
router.post("/signup", signup)

router.post("/forgotpassword", forgetPassword)
router.post("/auth/resetPassword/:token", resetPassword)

module.exports = router