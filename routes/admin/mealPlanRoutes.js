const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {auth} = require("../../middlewares/auth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const { mealPlan,mealPlanEdit,getAllMealPlans,deleteMealPlan,getOptOutReports,deleteOptOutById } = require("../../controllers/admin/mealPlanController")
const router = express.Router();

router.post("/meal-plans",verifyAdmin,tenantMiddleware,mealPlan);
router.put("/meal-plans/:id",verifyAdmin,tenantMiddleware,mealPlanEdit);
router.get("/meal-plans",auth,tenantMiddleware,getAllMealPlans);
router.delete("/meal-plans/:id",verifyAdmin,tenantMiddleware,deleteMealPlan);
router.get("/getOptOutReports",verifyAdmin,tenantMiddleware,getOptOutReports);
router.post("/getOptOutReports",verifyAdmin,tenantMiddleware,getOptOutReports);
router.post("/deleteOptOutById",verifyAdmin,tenantMiddleware,deleteOptOutById)



module.exports = router;