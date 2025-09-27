// const bcrypt = require("bcrypt");
// const jwt = require("jsonwebtoken");
// const Admin = require("../../models/superAdmin/Tenants"); 

// require("dotenv").config();


// // Login Admin
// exports.loginAdmin = async (req, res) => {
//     try {
//         console.log("req.body-> ",req.body);
//         const { email, password } = req.body;
//         const admin = await Admin.findOne({ ownerPassword:email });

//         if (!admin) {
//             console.log("Admin not found")
//             return res.status(400).json({ message: "Invalid credentials" });
//         }


//         const isMatch = await bcrypt.compare(password, admin.password);
//         if (!isMatch) {
//             return res.status(400).json({ message: "Invalid credentials" });
//         }

//         const token = jwt.sign(
//             { id: admin._id, role: "admin",state:admin.stateName,tenantId:admin.tenantId },
//             process.env.JWT_SECRET,
//             { expiresIn: "1d" } // Token expires in 1 day
//         );

//         res.json({ message: "Login successful", token, admin });

//     } catch (error) {
//         res.status(500).json({ message: "Internal Server Error", error: error.message });
//     }
// };


const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const Admin = require("../../models/superAdmin/Tenants"); 
require("dotenv").config();
const sendEmail = require("../../utils/sendEmail");
const Tenants = require("../../models/superAdmin/Tenants"); // Import the GuestUser Mongoose model
const crypto = require("crypto");
// const redisClient = require("../../config/redisClient")



// Admin Login
// exports.loginAdmin = async (req, res) => {
//     try {
//         console.log("Request Body: ", req.body);
//         const { email, password,fcmToken } = req.body;

//         // Find admin using the ownerEmail
//         const admin = await Admin.findOne({ ownerEmail: email });

        
//         if(fcmToken){
//             admin.fcmToken = fcmToken; // Update the FCM token in the database
//             await admin.save(); // Save the updated admin document
//             console.log("Admin fcm token saved!");
//         }

//         if (!admin) {
//             console.log("❌ Admin not found");
//             return res.status(400).json({ message: "Invalid credentials" });
//         }

//         // Compare password
//         const isMatch = await bcrypt.compare(password, admin.ownerPassword);
//         if (!isMatch) {
//             console.log("❌ Incorrect password");
//             return res.status(400).json({ message: "Invalid credentials" });
//         }

//         // Generate JWT token
//         const token = jwt.sign(
//             { id: admin._id, role: "admin", state: admin.stateName, tenantId: admin.tenantId },
//             process.env.JWT_SECRET,
//             // { expiresIn: "1d" } // Token expires in 1 day
//         );

//         console.log("✅ Admin login successful");
//         return res.status(200).json({ success:true,message: "Login successful", token, admin });

//     } catch (error) {
//         console.error("❌ Internal Server Error:", error);
//         return res.status(500).json({ message: "Internal Server Error", error: error.message });
//     }
// };
exports.loginAdmin = async (req, res) => {
  try {
    console.log("Request Body: ", req.body);
    const { email, password, fcmToken } = req.body;

    // Find admin using the ownerEmail
    const admin = await Admin.findOne({ ownerEmail: email });

    if (!admin) {
      console.log("❌ Admin not found");
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Compare password
    const isMatch = await bcrypt.compare(password, admin.ownerPassword);
    if (!isMatch) {
      console.log("❌ Incorrect password");
      return res.status(400).json({ message: "Invalid credentials" });
    }

    // Update FCM token only if it's different or not set
    if (fcmToken && admin.fcmToken !== fcmToken) {
      admin.fcmToken = fcmToken;
      await admin.save();
      console.log("✅ Admin FCM token updated!");
    } else {
      console.log("⚠️ No FCM token change needed.");
    }

    // Generate JWT token
    const token = jwt.sign(
      { id: admin._id, role: "admin", state: admin.stateName, tenantId: admin.tenantId },
      process.env.JWT_SECRET
    );

    console.log("✅ Admin login successful");
    return res.status(200).json({ success: true, message: "Login successful", token, admin });

  } catch (error) {
    console.error("❌ Internal Server Error:", error);
    return res.status(500).json({ message: "Internal Server Error", error: error.message });
  }
};


exports.forgetPassword = async (req, res) => {
    try {
        const user = await Tenants.findOne({ ownerEmail:req.body.email });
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
        const resetURL = `https://bharat-tiffin-admin.vercel.app/AdminResetPassword/${resetToken}`;
        // const resetURL = `http://localhost:5173/forgotPassword/${resetToken}`;
        console.log("resetURL:",resetURL);

        // Send email
        // await sendEmail(user.email, "Password Reset Request", `Click here to reset your password: ${resetURL}`);

        await sendEmail({
            to: user.ownerEmail,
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
        const user = await Tenants.findOne({
            resetPasswordToken: hashedToken,
            resetPasswordExpire: { $gt: Date.now() }
        });
        console.log("user:", user);

        if (!user) {
            return res.status(400).json({ success: false, message: "Invalid or expired token" });
        }

        // Update password
        user.ownerPassword = await bcrypt.hash(newPassword, 10);
        user.resetPasswordToken = undefined;
        user.resetPasswordExpire = undefined;
        await user.save();

        res.status(200).json({ success: true, message: "Password reset successful" });
    } catch (error) {
        console.error("Error resetting password:", error);
        res.status(500).json({ success: false, message: "Internal server error" });
    }
};



exports.updateTenantFcmToken = async (req, res) => {
  try {
    console.log("🔔 Admin Request to update tenant FCM Token: ", req.body);

    const { email, fcmToken } = req.body;

    if (!email || !fcmToken) {
      return res.status(400).json({ success: false, message: "Email and FCM Token are required." });
    }

    // Find the tenant by owner email
    const tenant = await Tenants.findOne({ ownerEmail: email });

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found!" });
    }

    console.log("Current tenant.fcmToken:", tenant.fcmToken);
    console.log("New fcmToken:", fcmToken);

    // If token is the same — nothing to do
    if (tenant.fcmToken === fcmToken) {
      return res.status(200).json({ success: true, message: "FCM Token already up-to-date." });
    }

    console.log("⚠️ FCM Token changed or not set, updating...");

    // Update FCM token
    tenant.fcmToken = fcmToken;
    await tenant.save();

    console.log("✅ FCM Token updated successfully for tenant.");

    return res.status(200).json({ success: true, message: "FCM Token updated successfully!" });

  } catch (error) {
    console.error("❌ Error updating tenant FCM token:", error);
    return res.status(500).json({ success: false, message: "Failed to update FCM token." });
  }
};
