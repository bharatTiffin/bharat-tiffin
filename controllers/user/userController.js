const mongoose = require("mongoose");
const GuestUser = require("../../models/superAdmin/GuestUsers");
const redisClient = require("../../config/redisClient")

const getUserData = async (req, res) => {
    try {
        // Extract user ID and tenant ID from request
        const userId = req.user.id;
        const tenantId = req.user.tenantId;

        console.log("Fetching user data...");
        // console.log("User ID:", userId, "| Tenant ID:", tenantId);

        // Validate user ID and tenant ID
        if (!userId || !tenantId) {
            return res.status(400).json({
                success: false,
                message: "User ID and Tenant ID are required.",
            });
        }

        // Convert tenant ID into a Mongoose ObjectId
        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            console.error("Invalid Tenant ID format:", tenantId);
            return res.status(400).json({ success: false, message: "Invalid Tenant ID format." });
        }

        const tenantObjectId = new mongoose.Types.ObjectId(tenantId);
        // console.log("Converted Tenant Object ID:", tenantObjectId);

        // Get models dynamically
        const Credit = req.models.Credit;
        const User = req.models.User;
        const MealPlan = req.models.MealPlan;

        if (!Credit || !User || !MealPlan) {
            console.error("Missing models in req.models:", { Credit, User, MealPlan });
            return res.status(500).json({ success: false, message: "One or more required models are missing." });
        }

        // Find the credit details for the user within the tenant
        // const creditDetails = await Credit.findOne({ user: userId, tenant: tenantObjectId })
        const creditDetails = await Credit.findOne({ user: userId, tenantId: tenantObjectId })
            .populate({
                path: "mealPlan",
                model: MealPlan,
                select: "name description price credits type",
            })
            .populate({
                path: "user",
                model: User,
                select: "name email showTiffinModal contact",
            });

        // Debugging: Check if creditDetails exists
        if (!creditDetails) {
            console.warn(`No meal credits found for User ID: ${userId} in Tenant ID: ${tenantObjectId}`);
            return res.status(404).json({
                success: false,
                message: "No meal credits found for this user within the specified tenant.",
            });
        }

        // Send the credit details in the response
        return res.status(200).json({
            success: true,
            data: {
                user: {
                    name: creditDetails.user.name,
                    email: creditDetails.user.email,
                    showTiffinModal: creditDetails.user.showTiffinModal,
                    phoneNumber: creditDetails.user.contact,
                },
                mealPlan: creditDetails.mealPlan
                    ? {
                          name: creditDetails.mealPlan.name,
                          description: creditDetails.mealPlan.description,
                          price: creditDetails.mealPlan.price,
                          planCredits: creditDetails.mealPlan.credits,
                          type: creditDetails.mealPlan.type,
                      }
                    : null,
                credits: {
                    available: creditDetails.availableCredits,
                    used: creditDetails.usedCredits,
                    lowCreditThreshold: creditDetails.lowCreditThreshold,
                },
                createdAt: creditDetails.createdAt,
            },
        });
    } catch (error) {
        console.error("Error fetching meal credits:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while fetching meal credits. Please try again.",
        });
    }
};

const updateAddress = async (req, res) => {
    try {
        const { User } = req.models; // Dynamically fetch User model from req.models
        const userId = req.user.id;
        const tenantId = req.tenantId;
        const { newAddress } = req.body;

        if (!userId || !tenantId || !newAddress) {
            return res.status(400).json({
                success: false,
                message: "User ID, Tenant ID, and new address are required.",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid User ID or Tenant ID.",
            });
        }

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // Find and update the user's address within the specified tenant
        const updatedUser = await User.findOneAndUpdate(
            { _id: userIdObject, tenantId: tenantIdObject }, // Ensure user belongs to the tenant
            { address: newAddress },
            { new: true, runValidators: true }
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or does not belong to the specified tenant.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Address updated successfully.",
            user: updatedUser,
        });
    } catch (error) {
        console.error("Error updating address:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while updating the address. Please try again.",
        });
    }
};


const updateUserLocation = async (req, res) => {
    try {
        const { User } = req.models; // Dynamically fetch User model from req.models
        const userId = req.user.id;
        const tenantId = req.tenantId;
        const { latitude, longitude } = req.body;

        // Validate inputs
        if (!userId || !tenantId || latitude === undefined || longitude === undefined) {
            return res.status(400).json({
                success: false,
                message: "User ID, Tenant ID, latitude, and longitude are required.",
            });
        }

        if (!mongoose.Types.ObjectId.isValid(userId) || !mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({
                success: false,
                message: "Invalid User ID or Tenant ID.",
            });
        }

        const userIdObject = new mongoose.Types.ObjectId(userId);
        const tenantIdObject = new mongoose.Types.ObjectId(tenantId);

        // Find and update the user within the specified tenant
        const updatedUser = await User.findOneAndUpdate(
            { _id: userIdObject, tenantId: tenantIdObject }, // Ensure user belongs to the tenant
            { latitude, longitude },
            { new: true } // Return the updated document
        );

        if (!updatedUser) {
            return res.status(404).json({
                success: false,
                message: "User not found or does not belong to the specified tenant.",
            });
        }

        return res.status(200).json({
            success: true,
            message: "Location updated successfully.",
            user: updatedUser,
        });
    } catch (error) {
        console.error("Error updating location:", error);
        return res.status(500).json({
            success: false,
            message: "An error occurred while updating the location. Please try again.",
        });
    }
};


const getUserMealPlan = async (req, res) => {
    try {
        // Extract tenantId and userId
        const {tenantId} = req.user;
        const userId = req.user.id;

        // Validate tenantId and userId
        if (!tenantId || !userId) {
            return res.status(400).json({ message: "Tenant ID and User ID are required." });
        }

        // Convert tenantId to Mongoose ObjectId
        const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

        // Get models dynamically from req.models
        const { Credit, MealPlan } = req.models; // Use tenant-specific models

        // Find the credit document for the user under the correct tenant
        const credit = await Credit.findOne({ user: userId, tenantId: tenantObjectId }) // Added tenant filter
            .populate({
                path: "mealPlan",
                model: MealPlan,  // Ensure it populates using tenant-specific MealPlan model
                select: "name description price credits validity type"
            });

        if (!credit) {
            return res.status(404).json({ message: "No credit record found for this user." });
        }

        // Extract meal plan details
        const mealPlanDetails = credit.mealPlan;

        // Return response
        res.status(200).json({
            userId,
            mealPlan: mealPlanDetails || null,
            validity: credit.mealPlanValidity,
            mealPlanExpiryDate: credit.mealPlanExpiryDate,
            mealPlanType: credit.type,
        });
    } catch (error) {
        console.error("Error fetching user meal plan details:", error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};



const Tenants = require("../../models/superAdmin/Tenants");

const getRazorpayKey = async (req, res) => {
    try {
      const { tenantId } = req.body;
      if (!tenantId) {
        return res.status(400).json({ success: false, message: "Tenant ID is required" });
      }
      res.status(200).json({ success: true, key: process.env.RAZORPAY_KEY_ID });
    } catch (error) {
      console.error("Error fetching Razorpay key:", error);
      res.status(500).json({ success: false, message: "Error fetching Razorpay key" });
    }
};
  



// const deleteGuestUserByEmail = async (req, res) => {
//   try {
//       const { email } = req.body; // assume email is sent in request body
//       console.log("Deleting guest user by email...",email);

//     if (!email) {
//       return res.status(400).json({ message: "Email is required" });
//     }

//     const deletedUser = await GuestUser.findOneAndDelete({ email: email });

//     if (!deletedUser) {
//       return res.status(404).json({ message: "Guest user not found" });
//     }

//     return res.status(200).json({ message: "Guest user deleted successfully", deletedUser });
//   } catch (error) {
//     console.error("Error deleting guest user:", error);
//     return res.status(500).json({ message: "Internal server error" });
//   }
// };



const deleteGuestUserByEmail = async (req, res) => {
  try {
    console.log("deleteGuestUserByEmail middleware invoked");
    const { email } = req.body;

    console.log("Deleting guest user by email...", email);

    if (!email) {
      return res.status(400).json({ message: "Email is required" });
    }

    // Find guest user first
    const guestUser = await GuestUser.findOne({ email: email });

    if (!guestUser) {
      return res.status(404).json({ message: "Guest user not found" });
    }

    // Delete guest user
    await GuestUser.findOneAndDelete({ email: email });
    console.log("Deleted from GuestUser");

    // If tenantId exists, delete from User model too
    if (guestUser.tenantId) {
        const { User } = req.models;
      // You already switched the DB connection in middleware at this point
      const deletedTenantUser = await User.findOneAndDelete({ email: email });

      //delete the delivery partners of admin
      console.log("Deleting cache delivery partners of admin...");
        const cacheKey0 = `userCreditDashboard:${guestUser.tenantId}`; // Unique key for caching
        if(cacheKey0){
           await redisClient.del(cacheKey0);
           console.log(`Deleted cache for tenant: ${guestUser.tenantId}`);
        }
       const cacheKey = `dashboard:${guestUser.tenantId}`; // Unique key for caching
       if(cacheKey){
           await redisClient.del(cacheKey);
           console.log(`Deleted cache for tenant: ${guestUser.tenantId}`);
       }

      const cacheKey2 = `deliveryUsers:${guestUser.tenantId}`; // Unique cache key for Redis
        if(cacheKey2){
            await redisClient.del(cacheKey2);
            console.log(`Deleted cache for tenant: ${guestUser.tenantId}`);
        }
      console.log("Deleted from User collection of tenant");

      if (!deletedTenantUser) {
        console.warn("User not found in tenant DB");
      }
    }

    return res.status(200).json({ message: "Guest user deleted successfully" });

  } catch (error) {
    console.error("Error deleting guest user:", error);
    return res.status(500).json({ message: "Internal server error" });
  }
};





module.exports = {deleteGuestUserByEmail,getUserData,updateAddress,updateUserLocation,getUserMealPlan,getRazorpayKey};
