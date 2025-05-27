const express = require("express")
const router = express.Router()
const {
    purchaseMealPlan,optOutMeal,getAllMealPlans,getAllMealPlans2
} = require("../../controllers/user/mealController")

const { auth } = require("../../middlewares/auth")
const {tenantMiddleware}= require("../../middlewares/tenantMiddleware")

router.post("/updatePlan", auth,tenantMiddleware,purchaseMealPlan)
router.post("/optOutMeal", auth,tenantMiddleware,optOutMeal)

// router.post("/meals/getAllMealPlans", auth,tenantMiddleware,getAllMealPlans)
router.post("/meals/getAllMealPlans",tenantMiddleware,getAllMealPlans)
router.get("/teant/getAllMealPlans2", auth,tenantMiddleware,getAllMealPlans2)


module.exports = router;
