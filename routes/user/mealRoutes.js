const express = require("express")
const router = express.Router()
const {
    purchaseMealPlan
} = require("../../controllers/user/mealController")

const { auth } = require("../../middlewares/auth")
const {tenantMiddleware}= require("../../middlewares/tenantMiddleware")

router.post("/updatePlan", auth,tenantMiddleware,purchaseMealPlan)

module.exports = router;
