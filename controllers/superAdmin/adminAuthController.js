const bcrypt = require("bcrypt");
const jwt = require("jsonwebtoken");
const SuperAdmin = require("../../models/superAdmin/SuperAdmin"); 

require("dotenv").config();

// Register Super Admin
exports.registerSuperAdmin = async (req, res) => {
    try {
        const { name, email, password, secretKey } = req.body;

        if (secretKey !== process.env.SUPERADMIN_SECRET) {
            return res.status(403).json({ message: "Invalid secret key" });
        }

        const existingAdmin = await SuperAdmin.findOne({ email });
        if (existingAdmin) {
            return res.status(400).json({ message: "Super Admin already exists" });
        }

        const salt = await bcrypt.genSalt(10);
        const hashedPassword = await bcrypt.hash(password, salt);

        const newAdmin = new SuperAdmin({ name, email, password: hashedPassword });
        await newAdmin.save();

        res.status(201).json({ message: "Super Admin created successfully" });

    } catch (error) {
        res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};

// Login Super Admin
exports.loginSuperAdmin = async (req, res) => {
    try {
        console.log("Super Admin Login...!");
        const { email, password } = req.body;
        const admin = await SuperAdmin.findOne({ email });

        if (!admin) {
            console.log("nhi mila")
            return res.status(400).json({ message: "Invalid credentials" });
        }

        const isMatch = await bcrypt.compare(password, admin.password);
        if (!isMatch) {
            return res.status(400).json({ message: "Invalid credentials" });
        }

        const token = jwt.sign(
            { id: admin._id, role: "superadmin" },
            process.env.JWT_SECRET,
            // { expiresIn: "1d" } // Token expires in 1 day
        );
        console.log("success!",token,admin);
        res.json({ message: "Login successful", token, admin,success:true });

    } catch (error) {
        res.status(500).json({ message: "Internal Server Error", error: error.message });
    }
};
