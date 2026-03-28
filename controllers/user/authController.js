const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
require("dotenv").config();
// const sendEmail = require("../../utils/sendEmail");
const { connectToStateDB,connections } = require("../../config/database");
const { superAdminDB } = require("../../config/db");  // Get Super Admin DB
const sendEmail = require("../../utils/sendEmail");
const mongoose = require('mongoose');


const GuestUser = require("../../models/superAdmin/GuestUsers"); // Import the GuestUser Mongoose model
const Tenant = require("../../models/superAdmin/Tenants");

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
            adminGeneratedId,
            referralCode: referralCodeInput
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

        // Check if the user already exists in GuestUser collection
        const existingGuest = await GuestUser.findOne({ email });
        if (existingGuest) {
            return res.status(400).json({
                success: false,
                message: "Email is already registered as a guest.",
            });
        }

        // If referral code provided, resolve tenant (optional; no error if invalid)
        let referralTenantId = null;
        let referralState = null;
        let referralCodeToSave = null;
        if (referralCodeInput && typeof referralCodeInput === "string") {
            const code = referralCodeInput.trim();
            if (code.length > 0) {
                const tenant = await Tenant.findOne({
                    referralCode: { $regex: new RegExp(`^${code.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}$`, 'i') }
                });
                if (tenant) {
                    referralTenantId = tenant.tenantId;
                    referralState = tenant.stateName;
                    referralCodeToSave = tenant.referralCode || code;
                }
            }
        }

        // Hash the password
        const hashedPassword = await bcrypt.hash(password, 10);

        // Create a new Guest User using Mongoose
        const newGuestUser = new GuestUser({
            email,
            password: hashedPassword,
            role,
            name: `${firstName || ""} ${lastName || ""}`.trim(),
            address,
            fcmToken,
            contact: role !== "admin" ? contact || null : undefined,
            mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
            adminGeneratedId,
            referralCode: referralCodeToSave,
            referralTenantId,
            referralState
        });

        // Save the user to the database
        await newGuestUser.save();

        return res.status(200).json({
            success: true,
            message: "User registered successfully as a guest.",
            guestUserId:newGuestUser._id
        });

    } catch (error) {
        console.error(error);
        return res.status(500).json({
            success: false,
            message: "User cannot be registered. Please try again.",
        });
    }
};


// todo later update the fcm token also
exports.login = async (req, res) => {
    try {
        const { email, password, fcmToken } = req.body;

        if (!email || !password) {
            return res.status(400).json({ success: false, message: "Email and password are required." });
        }

        console.log(`🔍 Checking login for ${email}`);

        // 🔹 Step 1: Check if user exists
        const guestUser = await GuestUser.findOne({ email });

        if (!guestUser) {
            return res.status(404).json({ success: false, message: "User not found!" });
        }

        const isMatch = await bcrypt.compare(password, guestUser.password);
        if (!isMatch) {
            console.log("❌ Incorrect password");
            return res.status(400).json({ message: "Invalid credentials" });
        }

        console.log(`👤 Guest user detected: ${email}`);

        // 🔹 Step 2: Generate JWT Token (include referral fields for Explore / Meal Plans filtering)
        const guestToken = jwt.sign(
            {
                name: guestUser.name,
                email,
                id: guestUser.userId,
                guestUserId: guestUser._id,
                role: guestUser.role,
                tenantId: guestUser.tenantId || null,
                referralTenantId: guestUser.referralTenantId || null,
                referralState: guestUser.referralState || null,
                referralCode: guestUser.referralCode || null
            },
            process.env.JWT_SECRET,
            // { expiresIn: "12h" }
        );

        // Step 3: Compare FCM Token
        if (guestUser.fcmToken !== fcmToken) {
            console.log("⚠️ FCM Token mismatch, checking for update...");
        
            // Ensure state and tenantId exist before updating
            if (guestUser.state && guestUser.tenantId) {
                console.log(`🔄 Updating FCM Token in state DB: ${guestUser.state}`);
            
                // Connect to state-specific database
                const dbConnection = await connectToStateDB(guestUser.state);
                const User = dbConnection.model("User", require("../../models/stateSpecific/User"));
            
                // Update user's FCM token in state database
                await User.findOneAndUpdate(
                    { _id: guestUser.userId, tenantId: guestUser.tenantId },
                    { $set: { fcmToken: fcmToken } }
                );
            
                // Update FCM token in GuestUser model as well
                guestUser.fcmToken = fcmToken;
                await guestUser.save();
            
                console.log("✅ FCM Token updated successfully.");
            }
        }
        const userObj = guestUser.toObject ? guestUser.toObject() : { ...guestUser };
        return res.status(200).json({
            success: true,
            token: guestToken,
            user: {
                ...userObj,
                referralTenantId: guestUser.referralTenantId || null,
                referralState: guestUser.referralState || null,
                referralCode: guestUser.referralCode || null
            },
            message: "Guest login successful.",
        });

    } catch (error) {
        console.error("❌ Login error:", error);
        return res.status(500).json({ success: false, message: "Login failed. Please try again." });
    }
};


// Admin Login to the Delivery user
exports.adminLoginDelivery = async (req, res) => {
    try {
        console.log("Admin Login to Delivery: ", req.body);
        const { email, fcmToken } = req.body;
        console.log("email:", email);
        console.log("fcmToken:", fcmToken);

        if (!email || !fcmToken) {
            return res.status(400).json({ success: false, message: "User email and fcmToken are required." });
        }

        console.log(`🔍 Checking login for email: ${email}`);

        // Step 1: Check if user exists by email
        const guestUser = await GuestUser.findOne({ email });
        if (!guestUser) {
            console.log("❌ User not found");
            return res.status(404).json({ success: false, message: "User not found!" });
        }

        console.log(`👤 Guest user detected: ${guestUser}`);
        console.log(`👤 Guest user detected: ${guestUser.email}`);

        // Step 2: Generate JWT Token
        const guestToken = jwt.sign(
            {
                email: guestUser.email,
                id: guestUser.userId,
                guestUserId: guestUser._id,
                role: guestUser.role,
                tenantId: guestUser.tenantId || null
            },
            process.env.JWT_SECRET
        );

        // Step 3: Compare FCM Token
        if (guestUser.fcmToken !== fcmToken) {
            console.log("⚠️ FCM Token mismatch, checking for update...");

            if (guestUser.state && guestUser.tenantId) {
                console.log(`🔄 Updating FCM Token in state DB: ${guestUser.state}`);

                const dbConnection = await connectToStateDB(guestUser.state);
                const User = dbConnection.model("User", require("../../models/stateSpecific/User"));

                await User.findOneAndUpdate(
                    { _id: guestUser.userId, tenantId: guestUser.tenantId },
                    { $set: { fcmToken: fcmToken } }
                );

                guestUser.fcmToken = fcmToken;
                await guestUser.save();

                console.log("✅ FCM Token updated successfully.");
            }
        }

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

    


exports.updateFcmToken = async (req, res) => {
    try {
        console.log("Update FCM Token: ", req.body);
      const { email, fcmToken } = req.body;
  
      if (!email || !fcmToken) {
        return res.status(400).json({ success: false, message: "Email and FCM Token are required." });
      }
  
      // Find the guest user
      const guestUser = await GuestUser.findOne({ email });
  
      if (!guestUser) {
        return res.status(404).json({ success: false, message: "User not found!" });
      }
  
      console.log("guestUser.fcmToken:", guestUser.fcmToken);
      console.log("fcmToken:",fcmToken)
      console.log("compare:", guestUser.fcmToken === fcmToken);
      // If token is the same — nothing to do
      if (guestUser.fcmToken === fcmToken) {
        return res.status(200).json({ success: true, message: "FCM Token already up-to-date." });
      }
  
      console.log("⚠️ FCM Token changed, updating...");
  
      // If user has a state and tenantId — update the state-specific User DB too
      if (guestUser.state && guestUser.tenantId) {
        const dbConnection = await connectToStateDB(guestUser.state);
        const User = dbConnection.model("User", require("../../models/stateSpecific/User"));
  
        // Update FCM token in User collection
        await User.findOneAndUpdate(
          { _id: guestUser.userId, tenantId: guestUser.tenantId },
          { $set: { fcmToken: fcmToken } }
        );
  
        console.log("✅ FCM Token updated in state-specific User collection.");
      }
  
      // Update in GuestUser collection
      guestUser.fcmToken = fcmToken;
      await guestUser.save();
  
      console.log("✅ FCM Token updated in GuestUser collection.");
  
      return res.status(200).json({ success: true, message: "FCM Token updated successfully." });
  
    } catch (error) {
      console.error("❌ Error updating FCM token:", error);
      return res.status(200).json({ success: false, message: "Failed to update FCM token." });
    }
  };
  




const crypto = require("crypto");

exports.forgetPassword = async (req, res) => {
    try {
        const user = await GuestUser.findOne({ email:req.body.email });
        // const user = await User.findOne({ email: req.body.email });

        if (!user) {
            return res.status(404).json({ message: "User not found" });
        }
        console.log("user:",user);

        // Generate reset token manually
        const resetToken = crypto.randomBytes(20).toString("hex");
        const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
        
        console.log("resetToken:",resetToken);
        console.log("hashedToken:",hashedToken);
        // Set the token and expiration in the database
        user.resetPasswordToken = hashedToken;
        user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // Token expires in 10 min
        await user.save();
        console.log("Saved successfully!");

        // Create password reset URL
        // https://bharat-tiffin-admin.vercel.app/ResetPassword
        const resetURL = `https://bharat-tiffin-admin.vercel.app/forgotPassword/${resetToken}`;
        // const resetURL = `http://localhost:5173/forgotPassword/${resetToken}`;
        console.log("resetURL:",resetURL);

        // Send email
        // await sendEmail(user.email, "Password Reset Request", `Click here to reset your password: ${resetURL}`);

        await sendEmail({
            to: user.email,
            subject: "Password Reset Request",
            html: `Click here to reset your password: ${resetURL}`,
            resetURL:resetURL
        });
        

        res.json({ success:true,message: "Password reset email sent" });
    } catch (error) {
        res.status(500).json({ message: "Error sending reset email", error: error.message });
    }
};



exports.resetPassword = async (req, res) => {
    try {
    
        console.log("Reset Password: ");
        console.log("token:", req.params.token);
        console.log("newPassword:", req.body.newPassword);

        const { token } = req.params;
        const { newPassword } = req.body;

        // Hash the incoming token to match the stored hashed token
        const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

        console.log("hashedToken:", hashedToken);
        // const user = await GuestUser.findOne({ email:req.body.email });


        // Find user with the matching hashed token and valid expiry time
        const user = await GuestUser.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: Date.now() }
        });
        console.log("user:", user);

        if (!user) {
            return res.status(400).json({ success: false, message: "Invalid or expired token" });
        }

        // Update password
        user.password = await bcrypt.hash(newPassword, 10);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        res.status(200).json({ success: true, message: "Password reset successful" });
    } catch (error) {
        console.error("Error resetting password:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};
