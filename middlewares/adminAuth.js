// Middleware for admin authentication

const jwt = require("jsonwebtoken");
require("dotenv").config();
// const User = require("../models/User");

// Admin Authentication Middleware
exports.verifyAdmin = async (req, res, next) => {
    try {
        console.log("Admin auth middleware triggered");
        // Extract token from headers
        const token = req.header("Authorization")?.replace("Bearer ", "");

        // If no token, return error
        if (!token) {
            return res.status(401).json({
                success: false,
                message: "Token is missing",
            });
        }

        // Verify the token
        try {
            const decoded = jwt.verify(token, process.env.JWT_SECRET);
            req.user = decoded;
            // console.log("req.user:",req.user);

            // Check if user is admin
            if (req.user.role !== "admin" && req.user.role !== "superadmin") {
                return res.status(403).json({
                    success: false,
                    message: "Access denied. Admins and superAdmin only.",
                });
            }

            console.log("✅ Verified successfully!")
            next(); // Proceed to next middleware/controller
        } catch (err) {
            return res.status(401).json({
                success: false,
                message: "Invalid token",
            });
        }
    } catch (error) {
        return res.status(500).json({
            success: false,
            message: "Something went wrong while verifying the token",
        });
    }
};