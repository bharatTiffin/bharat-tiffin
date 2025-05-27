// const { connectToStateDB } = require("../config/database");

// const tenantMiddleware = async (req, res, next) => {
//     try {
//         const stateName = req.header("stateName");

//         if (!stateName) {
//             return res.status(400).json({
//                 success: false,
//                 message: "State name is required in headers",
//             });
//         }

//         req.dbConnection = await connectToStateDB(stateName);
//         next();
//     } catch (error) {
//         console.error("❌ Error in tenant middleware:", error);
//         return res.status(500).json({
//             success: false,
//             message: "Error connecting to tenant database",
//         });
//     }
// };

// module.exports = {tenantMiddleware};

// const UserSchema = require("../models/stateSpecific/User");
// const CreditSchema = require("../models/stateSpecific/Credit");
// const MealPlanSchema = require("../models/stateSpecific/MealPlan");
// const mongoose = require('mongoose');


// const { connectToStateDB } = require("../config/database");

// const tenantMiddleware = async (req, res, next) => {
//     try {
//         const stateName = req.header("stateName");

//         if (!stateName) {
//             return res.status(400).json({
//                 success: false,
//                 message: "State name is required in headers",
//             });
//         }

//          // Attach dynamically created models to the request
//          req.models = {
//             User: req.dbConnection.model("User", UserSchema),
//             Credit: req.dbConnection.model("Credit", CreditSchema),
//             MealPlan: req.dbConnection.model("MealPlan", MealPlanSchema),
//             // Add other models here if needed
//         };


//         req.dbConnection = await connectToStateDB(stateName);
//         next();
//     } catch (error) {
//         console.error("❌ Error in tenant middleware:", error);
//         return res.status(500).json({
//             success: false,
//             message: "Error connecting to tenant database",
//         });
//     }
// };

// module.exports = {tenantMiddleware};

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
            
        };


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
