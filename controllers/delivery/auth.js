const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
require("dotenv").config();
// const sendEmail = require("../../utils/sendEmail");
const { connectToStateDB,connections } = require("../../config/database");
const { superAdminDB } = require("../../config/db");  // Get Super Admin DB
// const redisClient = require("../../config/redisClient")
const mongoose = require("mongoose");
const GuestUser = require("../../models/superAdmin/GuestUsers"); // Import the GuestUser Mongoose model
const UserSchema = require("../../models/stateSpecific/User"); // User schema (not model)
const Tenants = require("../../models/superAdmin/Tenants");

exports.signup = async (req, res) => {
    console.log("User SignUp: ", req.body);
    try {
        const {
            firstName,
            lastName,
            email,
            password,
            confirmPassword,
            role,
            contact,
            address,
            mealPreferences,
            fcmToken,
            state,
            tenantId,
            secretKey 
        } = req.body;

        if (!email || !password || !confirmPassword || !role) {
            return res.status(400).json({
                success: false,
                message: "Email, password, confirm password, and role are required.",
            });
        }

        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: "Password and Confirm Password do not match. Please try again.",
            });
        }

        // After successful signup, delete the dashboard cache
        // const cacheKey = `dashboard:${tenantId}`;
        // if(cacheKey){
        //     await redisClient.del(cacheKey);
        //     console.log(`Deleted cache for tenant: ${tenantId}`);
        // }

        // const cacheKey2 = `deliveryUsers:${tenantId}`; // Unique cache key for Redis
        // if(cacheKey2){
        //     await redisClient.del(cacheKey2);
        //     console.log(`Deleted cache for tenant: ${tenantId}`);
        // }

        // const cacheKey3 = `userCreditDashboard:${tenantId}`; // Unique cache key for Redis
        // await redisClient.del(cacheKey3);
        // console.log(`Deleted cache for tenant: ${tenantId}`);

        // Check if the user already exists in the GuestUser collection
        const existingGuest = await GuestUser.findOne({ email });
        if (existingGuest) {
            return res.status(400).json({
                success: false,
                message: "Email is already registered as a guest.",
            });
        }

        // Convert tenantId to ObjectId if it exists
        const tenantObjectId = tenantId ? new mongoose.Types.ObjectId(tenantId) : null;

        // const TenantModel = Tenants.model("Tenant", Tenant);
        // const tenant = await Tenants.findById(tenantObjectId);
        const tenant = await Tenants.findOne({ tenantId: tenantObjectId });
        console.log("This is the tenant: ",tenant);
        if (!tenant) {
            return res.status(404).json({
                success: false,
                message: "Tenant not found.",
            });
        }

        // ✅ Validate the secret key
        // const isSecretKeyValid = await bcrypt.compare(secretKey, tenant.secretDeliveryKey);
        if (secretKey != tenant.secretDeliveryKey) {
            console.log("Invalidkey!");
            return res.status(400).json({
                success: false,
                message: "Invalid secret key. Access denied.",
            });
        }
        console.log("Secret key is valid!");

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create a new Guest User (Global DB)
        const newGuestUser = new GuestUser({
            email,
            password: hashedPassword,
            role,
            name: `${firstName || ""} ${lastName || ""}`.trim(),
            address,
            fcmToken,
            contact: role !== "admin" ? contact || null : undefined,
            mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
            state,
            tenantId: tenantObjectId,
            userId: null // Initially null, will update after User is created
        });

        // Save the user to the global GuestUser collection
        const savedGuestUser = await newGuestUser.save();

        // ✅ Store user in state-specific DB
        if (req.dbConnection) {
            console.log("Storing in state-specific DB")
            const User = req.dbConnection.model("User", UserSchema); // Get the User model from the correct DB

            const newUser = new User({
                email,
                password: hashedPassword,
                role,
                name: `${firstName || ""} ${lastName || ""}`.trim(),
                address,
                fcmToken,
                contact: role !== "admin" ? contact || null : undefined,
                mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
                state,
                tenantId: tenantObjectId
            });

            const savedUser = await newUser.save(); // Save in the correct state-specific database

            // ✅ **Update GuestUser with userId from the state DB**
            const existingGuest = await GuestUser.findOne({ email });
            existingGuest.userId = newUser._id;
            await existingGuest.save();


        } else {
            console.error("Database connection for state not found.");
            return res.status(500).json({
                success: false,
                message: "Could not connect to state-specific database.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "User registered successfully in both databases.",
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "User cannot be registered. Please try again.",
        });
    }
};



exports.login = async (req, res) => {
    try {
        console.log("Login hit!");
        const { email, password, fcmToken } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: "Email and password are required." });
        }

        console.log(`🔍 Checking login for ${email}`);

        // 🔹 Step 1: Check if user exists
        const guestUser = await GuestUser.findOne({ email });


        console.log("Guest User: ", guestUser);
        console.log("Checking password");
        const isMatch = await bcrypt.compare(password, guestUser.password);
        if (!isMatch) {
            console.log("❌ Incorrect password");
            return res.status(400).json({ message: "Invalid credentials" });
        }
        console.log("✅ Password matched");

        if (!guestUser) {
            return res.status(404).json({ success: false, message: "User not found!" });
        }

        console.log(`👤 Guest user detected: ${email}`);

        // 🔹 Step 2: Generate JWT Token
        const guestToken = jwt.sign(
            { email, id: guestUser.userId, role: guestUser.role, tenantId: guestUser.tenantId || null },
            process.env.JWT_SECRET,
            { expiresIn: "12h" }
        );

        return res.status(200).json({
            success: true,
            token: guestToken,
            user: guestUser,
            message: "Guest login successful.",
        });

    } catch (error) {
        console.error("❌ Login error:", error);
        return res.status(500).json({ success: false, message: "Login failed. Please try again." });
    }
};