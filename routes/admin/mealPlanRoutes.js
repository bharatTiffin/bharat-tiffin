const express = require("express");
const {verifyAdmin} = require("../../middlewares/adminAuth")
const {auth} = require("../../middlewares/auth")
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")
const { selfMark,getAllMealPlansAddCustomer,deleteMealPref,sendMealReminderNotification,getAllUsersWithMealPref,deductCreditsAndNotify,mealPlan,mealPlanEdit,getAllMealPlans,deleteMealPlan,getOptOutReports,deleteOptOutById } = require("../../controllers/admin/mealPlanController")
const router = express.Router();

router.post("/meal-plans",verifyAdmin,tenantMiddleware,mealPlan);
router.put("/meal-plans/:id",verifyAdmin,tenantMiddleware,mealPlanEdit);
router.get("/meal-plans",auth,tenantMiddleware,getAllMealPlans);
router.get("/meal-plans-customer",auth,tenantMiddleware,getAllMealPlansAddCustomer);
router.delete("/meal-plans/:id",verifyAdmin,tenantMiddleware,deleteMealPlan);
router.get("/getOptOutReports",verifyAdmin,tenantMiddleware,getOptOutReports);
router.post("/getOptOutReports",verifyAdmin,tenantMiddleware,getOptOutReports);
router.post("/deleteOptOutById",verifyAdmin,tenantMiddleware,deleteOptOutById)

router.get("/getMealPreferences", verifyAdmin,tenantMiddleware,getAllUsersWithMealPref);
router.post("/deductCreditsAndNotify", verifyAdmin,tenantMiddleware,deductCreditsAndNotify);
router.post("/selfMark", verifyAdmin,tenantMiddleware,selfMark);
router.post("/sendMealReminderNotification", verifyAdmin,tenantMiddleware,sendMealReminderNotification);
router.post("/deleteMealPref", verifyAdmin,tenantMiddleware,deleteMealPref);



module.exports = router;