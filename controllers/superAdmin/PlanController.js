
// routes/plans.js
const express = require('express');
const router = express.Router();
const mongoose = require("mongoose");
const {superAdminDB} = require("../../config/db");
const Plan = require("../../models/superAdmin/Plan");


// Create a Plan (Admin Only)
const createPlan = async (req, res) => {
    try {
        const { name, price, orderLimit, features } = req.body;
          
        const stateDB = superAdminDB;
        const PlanModel = stateDB.model("Plan", Plan.schema);
          
        const plan = new PlanModel({ name, price, orderLimit, features });
        await plan.save();
        res.status(201).json(plan);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Delete a Plan (Admin Only)
const deletePlan = async (req, res) => {
    try {
        const stateDB = superAdminDB;
        const PlanModel = stateDB.model("Plan", Plan.schema);

        await PlanModel.findByIdAndDelete(req.params.id);
        res.status(200).json({ message: 'Plan deleted' });
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

// Get All Plans
const getAllPlans = async (req, res) => {
    try {
        const stateDB = superAdminDB;
        const PlanModel = stateDB.model("Plan", Plan.schema);

        const plans = await PlanModel.find();
        res.status(200).json(plans);
    } catch (error) {
        res.status(500).json({ error: error.message });
    }
};

module.exports = { createPlan, deletePlan, getAllPlans }

