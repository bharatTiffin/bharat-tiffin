const Review = require("../../models/superAdmin/Review");
const mongoose = require("mongoose");

// Controller for an admin to get reviews for their tenant
exports.getAdminReviews = async (req, res) => {
  try {
    // The tenantId is attached to the req object by your authentication/tenant middleware
    const tenantId = req.user.tenantId;

    if (!tenantId) {
      return res.status(400).json({
        success: false,
        message: "Tenant ID not found. Ensure you are logged in as an admin.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
        return res.status(400).json({ success: false, message: "Invalid Tenant ID format." });
    }

    // Find all reviews matching the admin's tenantId
    const reviews = await Review.find({ tenantId: tenantId }).sort({ createdAt: -1 });

    if (!reviews) {
      return res.status(404).json({
        success: false,
        message: "No reviews found for your tiffin service.",
      });
    }

    res.status(200).json({
      success: true,
      data: reviews,
    });

  } catch (error) {
    console.error("Error fetching admin reviews:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while fetching reviews.",
    });
  }
};
