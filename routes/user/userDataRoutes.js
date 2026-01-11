const express = require("express")
const router = express.Router()
const {
    deleteMealPref,getMealPref,deleteGuestUserByEmail,getUserData,updateAddress,updateUserLocation,getUserMealPlan,getRazorpayKey,createMealPref
} = require("../../controllers/user/userController")

const { auth } = require("../../middlewares/auth")
const {tenantMiddleware}= require("../../middlewares/tenantMiddleware")

router.get("/getCustomerUserData", auth,tenantMiddleware,getUserData)
router.post("/updateAddress", auth,tenantMiddleware,updateAddress)
router.post("/updateUserLocation", auth,tenantMiddleware,updateUserLocation)
router.get("/getUserMealPlan", auth,tenantMiddleware,getUserMealPlan)

router.post("/tenant/getRazorpayKey",auth, getRazorpayKey);

router.post("/userMealPref", auth,tenantMiddleware,createMealPref);
router.get("/userMealPref", auth,tenantMiddleware,getMealPref);
router.delete("/userMealPref/:mealId", auth,tenantMiddleware,deleteMealPref);


router.delete("/deleteUser",tenantMiddleware, deleteGuestUserByEmail);

module.exports = router;
