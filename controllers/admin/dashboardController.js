const mongoose = require("mongoose");

const getDashboardData = async (req, res) => {
    try {
        // Convert tenantId to MongoDB ObjectId
        const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
        
        // Get models from req.models
        const { User, Credit, MealPlan } = req.models;

        // // Get all customers for the tenant
        // const customers = await User.find({ tenantId, role: "customer" })
        //     .select("_id name contact address fcmToken");
        const customers = await User.find({ tenantId, role: { $in: ["customer", "guest"] } })
        .select("_id name contact address fcmToken");

        const customerIds = customers.map(user => user._id);

        // Filter customers who have a valid meal plan
        const activeCredits = await Credit.find({
            tenantId,
            user: { $in: customerIds },
            mealPlan: { $ne: null },
        }).select("user mealPlan mealPlanExpiryDate");
        const activeCustomerIds = activeCredits.map(credit => credit.user.toString());

        // Count total customers with a meal plan
        const totalCustomers = activeCustomerIds.length;

        // Get all meal plans for the tenant
        const mealPlans = await MealPlan.find({ tenantId })
            .select("_id name type");

        // Compute lowerStats dynamically
        const lowerStats = {};
        for (const plan of mealPlans) {
            const count = await Credit.countDocuments({
                tenantId,
                user: { $in: activeCustomerIds },
                mealPlan: plan._id,
            });

            lowerStats[plan.name] = {
                type: plan.type,
                totalCustomers: count,
            };
        }

        // Get all delivery partners for the tenant
        const deliveryPartners = await User.find({ tenantId, role: "delivery" })
            .select("name address");

        // Get plan purchased users sorted by expiry date (ascending order)
        const planUsers = await Credit.find({
            tenantId,
            user: { $in: activeCustomerIds },
        })
            .populate("user", "name contact fcmToken")
            .populate("mealPlan", "name")
            .sort({ mealPlanExpiryDate: 1 }) // Sorting by nearest expiry
            .select("user mealPlan mealPlanExpiryDate createdAt");

        const PlanPurchasedUser = planUsers.map(credit => ({
            name: credit.user.name,
            contact: credit.user.contact,
            Plan: credit.mealPlan?.name  || "--",
            Date: credit?.createdAt.toISOString().split("T")[0],
            Expiry: credit?.mealPlanExpiryDate.toISOString().split("T")[0],
            fcmtoken: credit.user.fcmToken,
        }));

        res.status(200).json({
            totalCustomer: totalCustomers,
            lowerStats,
            DeliveryPartners: deliveryPartners,
            PlanPurchasedUser,
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

module.exports = {getDashboardData};