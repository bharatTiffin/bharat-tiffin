const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const { mealPlan,getAllMealPlans,deleteMealPlan } = require("../../controllers/admin/mealPlanController")
const router = express.Router();

router.post("/meal-plans",verifyAdmin,tenantMiddleware,mealPlan);
router.get("/meal-plans",verifyAdmin,tenantMiddleware,getAllMealPlans);
router.delete("/meal-plans/:id",verifyAdmin,tenantMiddleware,deleteMealPlan);



module.exports = router;