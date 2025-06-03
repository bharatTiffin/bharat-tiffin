const mongoose = require("mongoose");
const redisClient = require("../../config/redisClient")

const getDashboardData = async (req, res) => {
    try {
        const cacheKey = `dashboard:${req.user.tenantId}`; // Unique key for caching
        
        // 1. Check if data is in Redis
        const cachedData = await redisClient.get(cacheKey);
        if (cachedData) {
            console.log("Cache Hit: Returning Cached Data");
            // return res.status(200).json(JSON.parse(cachedData)); // Return cached response
        }

        console.log("Cache Miss: Fetching from MongoDB");

        // Convert tenantId to MongoDB ObjectId
        const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
        
        // Get models from req.models
        const { User, Credit, MealPlan,Payment,Delivery } = req.models;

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
            .select("name email address");

        // Get plan purchased users sorted by expiry date (ascending order)
        const planUsers = await Credit.find({
            tenantId,
            user: { $in: activeCustomerIds },
        })
            .populate("user", "name contact fcmToken")
            .populate("mealPlan", "name")
            .sort({ mealPlanExpiryDate: 1 }) // Sorting by nearest expiry
            .select("user mealPlan mealPlanExpiryDate availableCredits  createdAt");

        const PlanPurchasedUser = planUsers.map(credit => ({
            name: credit.user.name,
            contact: credit.user.contact,
            availableCredits: credit.availableCredits,
            Plan: credit.mealPlan?.name  || "--",
            Date: credit?.createdAt.toISOString().split("T")[0],
            Expiry: credit?.mealPlanExpiryDate.toISOString().split("T")[0],
            fcmtoken: credit.user.fcmToken,
        }));


        // Calculate total revenue for this month (Added this block)
        const startOfMonth = new Date();
        startOfMonth.setDate(1);
        startOfMonth.setHours(0, 0, 0, 0);

        const endOfMonth = new Date();
        endOfMonth.setMonth(endOfMonth.getMonth() + 1, 0);
        endOfMonth.setHours(23, 59, 59, 999);

        const totalRevenue = await Payment.aggregate([
            {
                $match: {
                    tenantId,
                    status: "SUCCESS",
                    createdAt: { $gte: startOfMonth, $lte: endOfMonth }
                }
            },
            {
                $group: {
                    _id: null,
                    total: { $sum: "$amount" }
                }
            }
        ]);

        const revenue = totalRevenue.length > 0 ? totalRevenue[0].total : 0;

        // Fetch today's total and missed deliveries (New Addition)
        const startOfDay = new Date();
        startOfDay.setHours(0, 0, 0, 0);
        
        const endOfDay = new Date();
        endOfDay.setHours(23, 59, 59, 999);

        const startOfDayUTC = new Date(Date.UTC(
            startOfDay.getUTCFullYear(), 
            startOfDay.getUTCMonth(), 
            startOfDay.getUTCDate(), 
            0, 0, 0, 0
        ));
        
        const endOfDayUTC = new Date(Date.UTC(
            endOfDay.getUTCFullYear(), 
            endOfDay.getUTCMonth(), 
            endOfDay.getUTCDate(), 
            23, 59, 59, 999
        ));

        
        const totalDeliveriesToday = await Delivery.countDocuments({ 
            tenantId, 
            createdAt: { 
                $gte: startOfDayUTC, 
                $lte: endOfDayUTC
            }
        });
        
        const missedDeliveriesToday = await Delivery.countDocuments({ 
            tenantId, 
            createdAt: { 
                $gte: startOfDayUTC, 
                $lte: endOfDayUTC
            }, 
            status: "Missed" 
        });

        const pendingPaymentsCount = await Payment.countDocuments({
            tenantId,
            status: "PENDING",
            createdAt: { $gte: startOfMonth, $lte: endOfMonth }
        });

        
        const responseData = {
            totalCustomer: totalCustomers,
            lowerStats,
            DeliveryPartners: deliveryPartners,
            PlanPurchasedUser,
            totalRevenue: revenue,
            totalDeliveriesToday,
            missedDeliveriesToday,
            pendingPaymentsCount
        };

        // 2. Store data in Redis (Set Expiry for 10 minutes)
        await redisClient.set(cacheKey, JSON.stringify(responseData), {
            EX: 600, // Expire after 600 seconds (10 minutes)
        });
        
        res.status(200).json({
            totalCustomer: totalCustomers,
            lowerStats,
            DeliveryPartners: deliveryPartners,
            PlanPurchasedUser,
            totalRevenue: revenue,
            totalDeliveriesToday,
            missedDeliveriesToday
        });
    } catch (error) {
        console.error(error);
        res.status(500).json({ message: "Internal Server Error" });
    }
};

module.exports = {getDashboardData};