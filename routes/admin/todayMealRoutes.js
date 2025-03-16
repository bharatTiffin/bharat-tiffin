const express = require("express");
const router = express.Router();
const { createMeal, deleteMeal,getAllMeal } = require("../../controllers/admin/todayMealController");

const { verifyAdmin } = require("../../middlewares/adminAuth");
const { auth } = require("../../middlewares/auth");
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

router.post("/meals/add-meal",auth,verifyAdmin,tenantMiddleware, createMeal);
router.delete("/meals/delete-meal/:id",auth,verifyAdmin,tenantMiddleware, deleteMeal);
router.get("/meals/get-meals", auth,tenantMiddleware,getAllMeal);


module.exports = router;
