const Review = require("../../models/superAdmin/Review");
const Tenant = require("../../models/superAdmin/Tenants");
const mongoose = require("mongoose");

// Controller to create a new review
exports.createReview = async (req, res) => {
  try {
    console.log("Hello")
    // const { tenantId, reviewText, rating, isAnonymous } = req.body;
    const { reviewText, rating, isAnonymous } = req.body;
    const userId = req.user.id;
    const tenantId= req.user.tenantId;
    const userName = req.user.name;

    // 1. Validate input
    if (!tenantId || !reviewText || !rating) {
      return res.status(400).json({
        success: false,
        message: "Tenant ID, review text, and rating are required.",
      });
    }

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
        return res.status(400).json({ success: false, message: "Invalid Tenant ID format." });
    }

    // 2. Find the tenant to get its name (for denormalization)
    const tenant = await Tenant.findOne({ tenantId: tenantId });
    if (!tenant) {
      return res.status(404).json({
        success: false,
        message: "Tenant not found.",
      });
    }

    // 3. Create the review object
    const newReview = new Review({
      tenantId: tenant.tenantId,
      tenantName: tenant.tenantName,
      userName: isAnonymous ? "Anonymous" : userName,
      reviewText,
      rating,
    });

    // 4. Save the new review to the superadmin-db
    await newReview.save();

    res.status(201).json({
      success: true,
      message: "Review submitted successfully!",
      data: newReview,
    });

  } catch (error) {
    console.error("Error creating review:", error);
    res.status(500).json({
      success: false,
      message: "An error occurred while creating the review.",
    });
  }
};

// Controller to get all reviews for a specific tenant
exports.getReviewsByTenant = async (req, res) => {
    try {
        const { tenantId } = req.params;

        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ success: false, message: "Invalid Tenant ID format." });
        }
        
        // Find all reviews for the given tenantId, sorted by most recent
        const reviews = await Review.find({ tenantId: tenantId }).sort({ createdAt: -1 });

        if (!reviews || reviews.length === 0) {
            return res.status(404).json({
                success: false,
                message: "No reviews found for this tenant.",
            });
        }

        res.status(200).json({
            success: true,
            data: reviews,
        });

    } catch (error) {
        console.error("Error fetching reviews:", error);
        res.status(500).json({
            success: false,
            message: "An error occurred while fetching reviews.",
        });
    }
};

