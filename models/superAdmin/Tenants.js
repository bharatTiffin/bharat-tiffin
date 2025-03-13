
const mongoose = require("mongoose");
const bcrypt = require("bcryptjs");

const TenantSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      default: () => new mongoose.Types.ObjectId(),
      unique: true,
      required: true,
    },
    stateName: {
      type: String,
      required: true,
      trim: true,
    },
    tenantName: {
      type: String,
      required: true,
      trim: true,
      unique: true,
    },
    owner: {
      type: String,
      required: true,
    },
    ownerEmail: {
      type: String,
      required: true,
      unique: true,
      trim: true,
      lowercase: true,
    },
    ownerPassword: {
      type: String,
      required: true,
    },
    contact: {
      type: String,
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    razorpayApiKey: {
      type: String,
      required: true,
    },
    razorpaySecretKey: {
      type: String,
      required: true,
    },
  },
  { timestamps: true }
);

// Hash password before saving
TenantSchema.pre("save", async function (next) {
  if (!this.isModified("ownerPassword")) return next();
  const salt = await bcrypt.genSalt(10);
  this.ownerPassword = await bcrypt.hash(this.ownerPassword, salt);
  next();
});

module.exports = mongoose.model("Tenant", TenantSchema);
