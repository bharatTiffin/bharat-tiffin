// API for adding/removing state-wise databases
const express = require("express");
const { createState, 
    deleteState, 
    getStates
 } = require("../../controllers/superAdmin/stateController");
const { verifySuperAdmin } = require("../../middlewares/superadminAuth");
const { auth } = require("../../middlewares/auth");

const router = express.Router();

// Super Admin can create states
router.post("/state/create", verifySuperAdmin, createState);

// Get all states
router.get("/states", getStates);

// Delete a state
router.delete("/state/:id", verifySuperAdmin, deleteState);

module.exports = router;
