
const mongoose = require("mongoose");
const bcrypt = require("bcrypt");
const { superAdminDB } = require("../../config/db"); // Use the correct connection

const SuperAdminSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true },
    password: { type: String, required: true },
    role: { type: String, enum: ["superadmin"], default: "superadmin" },
    createdAt: { type: Date, default: Date.now },
  },
  { timestamps: true }
);

// Export the model with the correct connection
const SuperAdmin = superAdminDB.model("SuperAdmin", SuperAdminSchema);
module.exports = SuperAdmin;
