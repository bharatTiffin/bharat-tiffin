// Schema for tracking states (state-wise DB URIs)

const mongoose = require("mongoose");

const StateSchema = new mongoose.Schema(
  {
    stateName: {
      type: String,
      required: true,
      unique: true,
      trim: true,
    },
    dbURI: {
      type: String,
      required: true,
      unique: true,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "SuperAdmin", // Reference to Super Admin
      required: true,
    },
    status: {
      type: String,
      enum: ["active", "inactive"],
      default: "active",
    },
    createdAt: {
      type: Date,
      default: Date.now,
    },
    updatedAt: {
      type: Date,
      default: Date.now,
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model("State", StateSchema);
