// API for adding/removing states dynamically
const express = require("express");
const {
  createTenant,
  getTenantsByState,
  deleteTenant,
  // updateTenant
} = require("../../controllers/superAdmin/tenantController");

const { verifySuperAdmin } = require("../../middlewares/superadminAuth");
const { verifyAdmin } = require("../../middlewares/adminAuth");
const { auth } = require("../../middlewares/auth");
const router = express.Router();

// Create a tenant under a specific state
router.post("/tenant/create", verifySuperAdmin, createTenant);

// Get all tenants for a state
router.get("/tenants/:stateName", getTenantsByState);

// Update a tenant (e.g., change details, deactivate)
// router.put("/tenant/:id", verifySuperAdmin, updateTenant);

// Delete a tenant
// router.delete("/tenant/:stateName/:tenantId", verifySuperAdmin, deleteTenant);
router.delete("/tenant/delete", verifyAdmin,deleteTenant);


module.exports = router;
