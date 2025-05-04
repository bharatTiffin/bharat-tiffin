const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
require("dotenv").config();
// const sendEmail = require("../../utils/sendEmail");
const { connectToStateDB,connections } = require("../../config/database");
const { superAdminDB } = require("../../config/db");  // Get Super Admin DB
const sendEmail = require("../../utils/sendEmail");


const GuestUser = require("../../models/superAdmin/GuestUsers"); // Import the GuestUser Mongoose model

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
        });

        // Save the user to the database
        await newGuestUser.save();

        return res.status(200).json({
            success: true,
            message: "User registered successfully as a guest.",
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

        // 🔹 Step 2: Generate JWT Token
        const guestToken = jwt.sign(
            { email, id: guestUser.userId, guestUserId:guestUser._id, role: guestUser.role, tenantId: guestUser.tenantId || null },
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
  


// exports.signup = async (req, res) => {
//     console.log("User SignUp: ",req.body);

//     try {
//         const {
//             firstName,
//             lastName,
//             email,
//             password,
//             confirmPassword,
//             role,
//             contact,
//             address,
//             mealPreferences,
//             fcmToken,
//         } = req.body;

//         // Validate required fields
//         if (!email || !password || !confirmPassword || !role) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email, password, confirm password, and role are required.",
//             });
//         }

//         if (password !== confirmPassword) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Password and Confirm Password do not match. Please try again.",
//             });
//         }

//         // Connect to the existing superAdminDB
//         const guestUsersCollection = superAdminDB.collection("GuestUser");

//         // Check if the user already exists in guestUsers
//         const existingGuest = await guestUsersCollection.findOne({ email });
//         if (existingGuest) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email is already registered as a guest.",
//             });
//         }

//         // Hash the password
//         const hashedPassword = await bcrypt.hash(password, 10);

//         // Prepare user data for guestUsers
//         const userData = {
//             email,
//             password: hashedPassword,
//             role,
//             name: `${firstName || ""} ${lastName || ""}`.trim(),
//             address,
//             fcmToken,
//             contact: role !== "admin" ? contact || null : undefined,
//             mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
//             createdAt: new Date(),
//         };

//         // Insert into guestUsers collection
//         await guestUsersCollection.insertOne(userData);

//         return res.status(200).json({
//             success: true,
//             message: "User registered successfully as a guest.",
//         });

//     } catch (error) {
//         console.error(error);
//         return res.status(500).json({
//             success: false,
//             message: "User cannot be registered. Please try again.",
//         });
//     }
// };
// exports.signup = async (req, res) => {
//     console.log("SignUp: ");

//     try {
//         const {
//             firstName,
//             lastName,
//             email,
//             password,
//             confirmPassword,
//             role,
//             contact,
//             address,
//             mealPreferences,
//             secretkey,
//             fcmToken,
//         } = req.body;

//         // Validate required fields
//         if (!email || !password || !confirmPassword || !role) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email, password, confirm password, and role are required.",
//             });
//         }

//         if (password !== confirmPassword) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Password and Confirm Password do not match. Please try again.",
//             });
//         }

//         // Connect to the existing superAdminDB
//         const guestUsersCollection = superAdminDB.collection("GuestUser");

//         // Check if the user already exists in guestUsers
//         const existingGuest = await guestUsersCollection.findOne({ email });
//         if (existingGuest) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email is already registered as a guest.",
//             });
//         }

//         // Admin role verification
//         if (role === "admin" && secretkey !== process.env.ADMIN_SECRET_KEY) {
//             return res.status(403).json({
//                 success: false,
//                 message: "Wrong Secret Key",
//             });
//         }

//         // Hash the password
//         const hashedPassword = await bcrypt.hash(password, 10);

//         // Prepare user data for guestUsers
//         const userData = {
//             email,
//             password: hashedPassword,
//             role,
//             name: `${firstName || ""} ${lastName || ""}`.trim(),
//             address,
//             fcmToken,
//             contact: role !== "admin" ? contact || null : undefined,
//             mealPreferences: role !== "admin" ? mealPreferences || null : undefined,
//             createdAt: new Date(),
//         };

//         // Insert into guestUsers collection
//         await guestUsersCollection.insertOne(userData);

//         return res.status(200).json({
//             success: true,
//             message: "User registered successfully as a guest.",
//         });

//     } catch (error) {
//         console.error(error);
//         return res.status(500).json({
//             success: false,
//             message: "User cannot be registered. Please try again.",
//         });
//     }
// };



// exports.login = async (req, res) => {
//     try {
//         const { email, password, fcmtoken } = req.body;

//         if (!email || !password) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Please fill in all required fields.",
//             });
//         }

//         console.log(`🔍 Checking login for ${email}`);

//         // 🔹 Step 1: Check if user exists in Guest Users (SuperAdminDB)
//         const GuestUserModel = superAdminDB.model("GuestUser", require("../../models/superAdmin/GuestUsers").schema);
//         let guestUser = await GuestUserModel.findOne({ email });

//         if (guestUser) {
//             console.log(`👤 Guest user detected: ${email}`);

//             const guestToken = jwt.sign(
//                 { email, id: guestUser._id, role: "guest", tenantId: guestUser.tenantId || null },
//                 process.env.JWT_SECRET,
//                 { expiresIn: "12h" }
//             );

//             return res.status(200).json({
//                 success: true,
//                 token: guestToken,
//                 user: guestUser,
//                 message: "Guest login successful.",
//             });
//         }
 

//         return res.status(404).json({
//             success: false,
//             message: "User Not found!.",
//         });

//     } catch (error) {
//         console.error("❌ Login error:", error);
//         return res.status(500).json({
//             success: false,
//             message: "Login failed. Please try again.",
//         });
//     }
// };


// exports.login = async (req, res) => {
//     try {
//         // Get email and password from request body
//         const { email, password, fcmToken } = req.body;

//         // Check if email or password is missing
//         if (!email || !password) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Please fill up all the required fields.",
//             });
//         }

//         // Connect to superadminDB (to check for guest users)
//         const superadminDB = await connectToSuperadminDB();
//         const guestUsersCollection = superadminDB.collection("guestUsers");

//         // Check if the user is a guest
//         let user = await guestUsersCollection.findOne({ email });

//         if (user) {
//             // Guest User Login
//             const passwordMatch = await bcrypt.compare(password, user.password);
//             if (!passwordMatch) {
//                 return res.status(403).json({
//                     success: false,
//                     message: "Incorrect password. Please try again.",
//                 });
//             }

//             // Generate JWT token for guest user (without tenantId)
//             const token = jwt.sign(
//                 { email: user.email, id: user._id, role: user.role },
//                 process.env.JWT_SECRET,
//                 { expiresIn: "24h" }
//             );

//             return res.status(200).json({
//                 success: true,
//                 token,
//                 user,
//                 message: "Guest logged in successfully.",
//             });
//         }

//         // If not in guestUsers, check in tenants
//         const stateDB = await connectToStateDBByEmail(email);
//         if (!stateDB) {
//             return res.status(401).json({
//                 success: false,
//                 message: "User is not registered. Please sign up to continue.",
//             });
//         }

//         // Fetch user from state DB
//         const UserModel = stateDB.model("User", require("../../models/tenants/User").schema);
//         user = await UserModel.findOne({ email });

//         if (!user) {
//             return res.status(401).json({
//                 success: false,
//                 message: "User is not registered. Please sign up to continue.",
//             });
//         }

//         // Check password
//         const passwordMatch = await bcrypt.compare(password, user.password);
//         if (!passwordMatch) {
//             return res.status(403).json({
//                 success: false,
//                 message: "Incorrect password. Please try again.",
//             });
//         }

//         // Update fcmToken
//         user.fcmToken = fcmToken;
//         await user.save();

//         // Generate JWT token for registered user
//         const payload = {
//             email: user.email,
//             id: user._id,
//             role: user.role,
//             tenantId: user.tenantId || null,
//         };

//         const token = jwt.sign(payload, process.env.JWT_SECRET, { expiresIn: "24h" });

//         // Send response
//         return res.status(200).json({
//             success: true,
//             token,
//             user,
//             message: "User logged in successfully.",
//         });

//     } catch (error) {
//         console.error(error);
//         return res.status(500).json({
//             success: false,
//             message: "Login failed. Please try again.",
//         });
//     }
// };

// exports.login = async (req, res) => {
// 	try {
// 		// Get email and password from request body
// 		const { email, password,fcmtoken } = req.body;

// 		// Check if email or password is missing
// 		if (!email || !password) {
// 			// Return 400 Bad Request status code with error message
// 			return res.status(400).json({
// 				success: false,
// 				message: `Please Fill up All the Required Fields`,
// 			});
// 		}

// 		// Find user with provided email
//         const User = req.dbConnection.model("User", require("../../models/tenants/User").schema);
// 		let user = await User.findOne({ email })

        
        
// 		// If user not found with provided email
// 		if (!user) {
//             // Return 401 Unauthorized status code with error message
// 			return res.status(401).json({
//                 success: false,
// 				message: `User is not Registered with Us Please SignUp to Continue`,
// 			});
// 		}
//         user.fcmToken=fcmtoken;
//         user.save();

//         const payload = {
//             email: user.email,
//             id: user._id,
//             role: user.role,
//             tenantId: user.tenantId || null,
//             // hostelNumber:user.hostelNumber
//           };
        
//           if (await bcrypt.compare(password, user.password)) {
//             //password match
//             //login and give JWT token
//             //create JWT token
//             let token = jwt.sign(payload, 'Im12@johnkhore', {
//               expiresIn: "24h",
//             });
            
            
      
//           user = user.toObject();
//           user.token = token;
//           console.log(user);
//           user.password = undefined;
//           console.log(user);
//           console.log("token:",token);
          
      
//           const options ={
//             expires: new Date( Date.now() + 3 * 24 * 60 * 60 * 1000),
//             //not access on client side
//             // httpOnly:true,
//               sameSite: "None",

//           }
//           res.cookie("token",token,options).status(200).json({
//             success:true,
//             token,
//             user,
//             message:"User Logged in successfully"
//           })
//         }
//         else {
//             //password does not match
//             return res.status(403).json({
//               success: false,
//               message: "Please enter correct Password",
//             });
// 	    }
//     } catch (error) {
// 		console.error(error);
// 		// Return 500 Internal Server Error status code with error message
// 		return res.status(500).json({
// 			success: false,
// 			message: `Login Failure Please Try Again`,
// 		});
// 	}
// }




const crypto = require("crypto");


// exports.signup = async (req, res) => {
//     console.log("SignUp: ");

//     try {
//         const {
//             firstName,
//             lastName,
//             email,
//             password,
//             confirmPassword,
//             role,
//             contact,
//             address,
//             mealPreferences,
//             secretkey,
//             fcmToken,
//             stateName
//         } = req.body;

//         // Validate required fields
//         if (!email || !password || !confirmPassword || !role) {
//             return res.status(403).json({
//                 success: false,
//                 message: "Email, password, confirm password, and role are required.",
//             });
//         }

//         if (password !== confirmPassword) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Password and Confirm Password do not match. Please try again.",
//             });
//         }

//         // Connect to the state's database
//         const stateDB = await connectToStateDB(stateName);
//         const UserModel = stateDB.model("User", UserSchema);

//         // Check if the user already exists
//         const existingUser = await UserModel.findOne({ email });
//         if (existingUser) {
//             return res.status(400).json({
//                 success: false,
//                 message: "Email is already registered.",
//             });
//         }

//         // Admin role verification
//         if (role === "admin" && secretkey !== process.env.ADMIN_SECRET_KEY) {
//             return res.status(403).json({
//                 success: false,
//                 message: "Wrong Secret Key",
//             });
//         }

//         // Hash the password
//         const hashedPassword = await bcrypt.hash(password, 10);

//         // Create user data object
//         const userData = {
//             email,
//             password: hashedPassword,
//             role,
//             name: `${firstName || ""} ${lastName || ""}`.trim(),
//             address,
//             fcmToken,
//         };

//         if (role !== "admin") {
//             userData.contact = contact || null;
//             userData.address = address || null;
//             userData.mealPreferences = mealPreferences || null;
//         }

//         // Create user in state database
//         const user = await UserModel.create(userData);

//         // Initialize credits for the user
//         const creditData = {
//             user: user._id,
//             mealPlan: null,
//             availableCredits: 0,
//         };

//         await Credit.create(creditData);

//         return res.status(200).json({
//             success: true,
//             user,
//             message: "User registered successfully and credits initialized.",
//         });

//     } catch (error) {
//         console.error(error);
//         return res.status(500).json({
//             success: false,
//             message: "User cannot be registered. Please try again.",
//         });
//     }
// };




// exports.forgetPassword = async (req, res) => {
//     try {
//         const User = req.dbConnection.model("User", require("../../models/tenants/User").schema);
//         const user = await User.findOne({ email: req.body.email });

//         if (!user) {
//             return res.status(404).json({ message: "User not found" });
//         }
//         console.log("user:",user);

//         // Generate reset token manually
//         const resetToken = crypto.randomBytes(20).toString("hex");
//         const hashedToken = crypto.createHash("sha256").update(resetToken).digest("hex");
        
//         console.log("resetToken:",resetToken);
//         console.log("hashedToken:",hashedToken);
//         // Set the token and expiration in the database
//         user.resetPasswordToken = hashedToken;
//         user.resetPasswordExpire = Date.now() + 10 * 60 * 1000; // Token expires in 10 min
//         await user.save();
//         console.log("Saved successfully!");

//         // Create password reset URL
//         const resetURL = `https://dashboard-tiffinwala.vercel.app/forgotPassword/${resetToken}`;
//         // const resetURL = `http://localhost:5173/forgotPassword/${resetToken}`;
//         console.log("resetURL:",resetURL);

//         // Send email
//         // await sendEmail(user.email, "Password Reset Request", `Click here to reset your password: ${resetURL}`);

//         await sendEmail({
//             to: user.email,
//             subject: "Password Reset Request",
//             html: `Click here to reset your password: ${resetURL}`,
//             resetURL:resetURL
//         });
        

//         res.json({ message: "Password reset email sent" });
//     } catch (error) {
//         res.status(500).json({ message: "Error sending reset email", error: error.message });
//     }
// };

// exports.resetPassword = async (req, res) => {
//     try {
//         console.log("Reset Password: ");
//         console.log("token:", req.params.token);
//         console.log("newPassword:", req.body.newPassword);

//         const { token } = req.params;
//         const { newPassword } = req.body;

//         // Hash the incoming token to match the stored hashed token
//         const hashedToken = crypto.createHash("sha256").update(token).digest("hex");

//         console.log("hashedToken:", hashedToken);

//         const User = req.dbConnection.model("User", require("../../models/tenants/User").schema);
//         // Find user with the matching hashed token and valid expiry time
//         const user = await User.findOne({
//             resetPasswordToken: hashedToken,
//             resetPasswordExpire: { $gt: Date.now() }
//         });
//         console.log("user:", user);

//         if (!user) {
//             return res.status(400).json({ success: false, message: "Invalid or expired token" });
//         }

//         // Update password
//         user.password = await bcrypt.hash(newPassword, 10);
//         user.resetPasswordToken = undefined;
//         user.resetPasswordExpire = undefined;
//         await user.save();

//         res.status(200).json({ success: true, message: "Password reset successful" });
//     } catch (error) {
//         console.error("Error resetting password:", error);
//         res.status(500).json({ success: false, message: "Internal server error" });
//     }
// };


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
