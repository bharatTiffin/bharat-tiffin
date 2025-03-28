const express = require("express");
const { createPlan, deletePlan, getAllPlans } = require("../../controllers/superAdmin/PlanController");
// const { auth } = require("../../middlewares/auth");
const { verifySuperAdmin } = require("../../middlewares/superadminAuth");

const router = express.Router();

// Create a new plan (Only Superadmin can create)
router.post("/create", verifySuperAdmin, createPlan);

// Delete a plan (Only Superadmin can delete)
router.delete("/delete/:id", verifySuperAdmin, deletePlan);

// Get all plans (Accessible to all users)
router.get("/all", getAllPlans);

module.exports = router;
