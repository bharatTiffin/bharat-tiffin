const mongoose = require("mongoose");
// Import the specific superadmin database connection
const { superAdminDB } = require("../../config/db"); 

const ReviewSchema = new mongoose.Schema(
  {
    tenantId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: "Tenant", // This refers to the Tenant model in the same DB
      required: true,
      index: true,
    },
    tenantName: {
      type: String,
      required: true,
    },
    userName: {
      type: String,
      required: true,
      trim: true,
      default: "Anonymous",
    },
    reviewText: {
      type: String,
      required: [true, "Review text cannot be empty."],
      trim: true,
      maxlength: [500, "Review text cannot exceed 500 characters."],
    },
    rating: {
      type: Number,
      required: [true, "A rating is required."],
      min: 1,
      max: 5,
    },
  },
  {
    timestamps: true,
  }
);

// Register the model on the superAdminDB connection
const Review = superAdminDB.model("Review", ReviewSchema);

module.exports = Review;
