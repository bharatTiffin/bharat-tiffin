const { connectToStateDB } = require("../config/database");
const UserSchema = require("../models/stateSpecific/User");
const DeliverySchema = require("../models/stateSpecific/Delivery");
const CreditSchema = require("../models/stateSpecific/Credit");
const MealPlanSchema = require("../models/stateSpecific/MealPlan");
const BillSchema = require("../models/stateSpecific/Bill");
const AttendanceSchema = require("../models/stateSpecific/Attendance");
const EmployeeSchema = require("../models/stateSpecific/Employee");
const mealSchema =require("../models/stateSpecific/Meal")
const MealOptOutSchema =require("../models/stateSpecific/MealOptOut")
const PaymentSchema = require("../models/stateSpecific/Payment")
const mealPrefSchema = require("../models/stateSpecific/MealPref");
const QRCodeSchema = require("../models/stateSpecific/QRCode");
const MealRedemptionSchema = require("../models/stateSpecific/MealRedemption");
const AnnouncementSchema = require('../models/stateSpecific/Announcement');
const TiffinBatchProcessedSchema = require("../models/stateSpecific/TiffinBatchProcessed");
const TransactionSchema = require("../models/stateSpecific/Transaction");


const mongoose = require('mongoose');

const tenantMiddleware = async (req, res, next) => {
    try {
        const stateName = req.header("stateName");
        console.log(`🔍 Tenant Middleware: State Name - ${stateName}`);
        if(!stateName) {
            console.log("❌ State name not provided in headers, skipping tenant middleware.");
            return next();
        }
        
        if (!stateName) {
            return res.status(400).json({
                success: false,
                message: "State name is required in headers",
            });
        }

        req.dbConnection = await connectToStateDB(stateName);

        if (!req.dbConnection) {
            console.error("❌ Database connection failed or is undefined.");
            return res.status(500).json({
                success: false,
                message: "Failed to connect to tenant database.",
            });
        }

        console.log(`✅ Connected to DB: ${stateName}`);

        // Attach dynamically created models to the request
        req.models = {
            User: req.dbConnection.model("User", UserSchema),
            Credit: req.dbConnection.model("Credit", CreditSchema),
            MealPlan: req.dbConnection.model("MealPlan", MealPlanSchema),
            Bill: req.dbConnection.model("Bill", BillSchema),
            Attendance: req.dbConnection.model("Attendance", AttendanceSchema),
            Employee: req.dbConnection.model("Employee", EmployeeSchema),
            Meal: req.dbConnection.model("Meal", mealSchema),
            MealOptOut: req.dbConnection.model("MealOptOut", MealOptOutSchema),
            Delivery: req.dbConnection.model("Delivery", DeliverySchema),
            Payment: req.dbConnection.model("Payment", PaymentSchema),
            MealPref: req.dbConnection.model("MealPref", mealPrefSchema),
            QRCode: req.dbConnection.model("QRCode", QRCodeSchema),  
            MealRedemption: req.dbConnection.model("MealRedemption", MealRedemptionSchema),
            Announcement: req.dbConnection.model("Announcement", AnnouncementSchema),
            TiffinBatchProcessed: req.dbConnection.model("TiffinBatchProcessed", TiffinBatchProcessedSchema),
            Transaction: req.dbConnection.model("Transaction", TransactionSchema),
        };

        console.log("✅ Models attached to request object.");
        next();
    } catch (error) {
        console.error("❌ Error in tenant middleware:", error);
        return res.status(500).json({
            success: false,
            message: "Error connecting to tenant database",
        });
    }
};

module.exports = { tenantMiddleware };
