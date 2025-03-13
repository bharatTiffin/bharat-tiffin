const express = require("express")
const router = express.Router()
const {
  login,
  signup,
//   forgetPassword,
//   resetPassword
} = require("../../controllers/user/authController")

// const { tenantMiddleware } = require("../../middlewares/tenantMiddleware")

// Route for user login
router.post("/login", login)

// Route for user signup
router.post("/signup", signup)

// router.post("/forgotpassword", forgetPassword)
// router.post("/resetPassword/:token", resetPassword)

module.exports = router