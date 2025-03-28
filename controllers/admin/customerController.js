const mongoose = require('mongoose');
const redisClient = require("../../config/redisClient")

//Testing done working
const getAllCustomers = async (req, res) => {
    const { User, Credit, MealPlan } = req.models;
    try {
        let { tenantId } = req.user;

        const cacheKey = `userCreditDashboard:${tenantId}`; // Unique key for caching
        console.log("cahchekey: ",cacheKey)
        // 1. Check if data is in Redis
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
            console.log("Cache Hit: Returning Cached Data userCreditDashboard");
            // return res.status(200).json(JSON.parse(cachedData)); // Return cached response
            return res.status(200).json(JSON.parse(cachedData));
        }
        console.log("Cache Miss: Fetching from MongoDB");


        console.log("🔍 Received Tenant ID:", tenantId, "Type:", typeof tenantId);

        // Convert tenantId string to ObjectId
        if (!mongoose.Types.ObjectId.isValid(tenantId)) {
            return res.status(400).json({ message: "Invalid Tenant ID format" });
        }
        const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

        // Fetch all users with their credit details and meal plan
        const customers = await User.aggregate([
            {
                $match: { tenantId: objectIdTenantId } // Convert to ObjectId
            },
            {
                $lookup: {
                    from: 'credits', // Join with the Credit collection
                    localField: '_id',
                    foreignField: 'user',
                    as: 'creditDetails',
                },
            },
            {
                $unwind: {
                    path: '$creditDetails',
                    preserveNullAndEmptyArrays: true, // If no credits found, still return user
                },
            },
            {
                $lookup: {
                    from: 'mealplans', // Join with the MealPlan collection
                    localField: 'creditDetails.mealPlan',
                    foreignField: '_id',
                    as: 'mealPlanDetails',
                },
            },
            {
                $unwind: {
                    path: '$mealPlanDetails',
                    preserveNullAndEmptyArrays: true, // If no meal plan, still return user
                },
            },
            {
                $project: {
                    name: 1,
                    email: 1,
                    availableCredits: '$creditDetails.availableCredits',
                    usedCredits: '$creditDetails.usedCredits',
                    mealPlanName: '$mealPlanDetails.name',
                    mealPlanDescription: '$mealPlanDetails.description',
                    mealPlanCredits: '$mealPlanDetails.credits',
                    mealPlanExpiryDate: '$creditDetails.mealPlanExpiryDate',
                },
            },
        ]);

        // 2. Store data in Redis (Set Expiry for 10 minutes)
        await redisClient.set(cacheKey, JSON.stringify(customers), {
            EX: 600, // Expire after 600 seconds (10 minutes)
        });

        console.log("👀 Found Customers:", customers);

        res.status(200).json(customers);  // Return the data as a JSON response
    } catch (error) {
        console.error('❌ Error fetching customers:', error);
        res.status(500).json({ message: 'Error fetching customers' });
    }
};



module.exports = { getAllCustomers };
