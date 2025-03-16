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

// Admin Login
exports.loginAdmin = async (req, res) => {
    try {
        console.log("Request Body: ", req.body);
        const { email, password } = req.body;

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

        // Generate JWT token
        const token = jwt.sign(
            { id: admin._id, role: "admin", state: admin.stateName, tenantId: admin.tenantId },
            process.env.JWT_SECRET,
            // { expiresIn: "1d" } // Token expires in 1 day
        );

        console.log("✅ Admin login successful");
        return res.status(200).json({ success:true,message: "Login successful", token, admin });

    } catch (error) {
        console.error("❌ Internal Server Error:", error);
        return res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};
