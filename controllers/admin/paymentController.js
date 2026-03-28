const mongoose = require("mongoose");
const { connectToStateDB } = require("../../config/database");
const Tenant = require("../../models/superAdmin/Tenants");
const {superAdminDB} = require("../../config/db");
// const redisClient = require("../../config/redisClient")


exports.getAllPayments = async (req, res) => {
  try {
    console.log("I am hitting , get all UsersPayment in this tenant")
    // const userId = req.user.id;
    const tenantId = req.user.tenantId; // Tenant ID from request

    // Convert tenantId to Mongoose ObjectId for efficient querying
    const tenantObjectId = new mongoose.Types.ObjectId(tenantId);

    // Import the Payment model from req.models
    const { Payment } = req.models;

    // Find payments for the user under the specific tenant, sorted by createdAt (latest first)
    const payments = await Payment.find({ tenantId: tenantObjectId })
      .sort({ createdAt: -1 });

    res.json({ success: true, payments });
  } catch (error) {
    console.error("Error fetching user payments:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payment history" });
  }
};

exports.getAllPaymentsMonthly = async (req, res) => {
  try {
    console.log("Fetching monthly payments with user details...");

    const tenantId = req.user.tenantId;
    const tenantObjectId = new mongoose.Types.ObjectId(tenantId);
    const { Payment, User } = req.models;

    // Extract month & year from query
    const { month, year } = req.query;
    const monthNumber = parseInt(month);
    const yearNumber = parseInt(year);

    // Define start & end of the month
    const startDate = new Date(yearNumber, monthNumber - 1, 1);
    const endDate = new Date(yearNumber, monthNumber, 0, 23, 59, 59, 999);

    // Fetch payments for the tenant in the given month
    const payments = await Payment.find({
      tenantId: tenantObjectId,
      createdAt: { $gte: startDate, $lte: endDate }
    }).sort({ createdAt: -1 });

    // Fetch user details for each payment
    const enrichedPayments = await Promise.all(
      payments.map(async (payment) => {
        // const user = await User.findById(payment.userId).select("name contact");

        return {
          _id: payment._id,
          transactionId: payment.transactionId,
          amount: payment.amount,
          status: payment.status,
          createdAt: payment.createdAt,
          planDetails: payment.planDetails,
          name:payment.name,
          contact: payment.contact,
          response: payment.response,
          userId: payment.userId,
          // user: user
          //   ? { name: user.name, contact: user.contact }
          //   : { name: "Left", contact: "Left" } // Handle case when user has left
        };
      })
    );
    console.log("Enriched Payments:", enrichedPayments);
    res.json({ success: true, payments: enrichedPayments });
  } catch (error) {
    console.error("Error fetching monthly payments:", error);
    res.status(500).json({ success: false, message: "Failed to fetch payment history" });
  }
};


exports.getMealDataByYearMonth = async (req, res) => {
  try {
    const { year, month } = req.params; // Extract year & month from URL params
    const tenantId = req.user.tenantId; // Get tenantId from authenticated user
    const Payment = req.models.Payment; // Get Payment model from req.models

    // console.log(first)

    // Define start and end of the month for filtering
    const startDate = new Date(`${year}-${month}-01`);
    const endDate = new Date(`${year}-${month}-31`);

    // Aggregate payments for the given tenant and month
    // const payments = await Payment.aggregate([
    //   {
    //     $match: {
    //       tenantId: new mongoose.Types.ObjectId(tenantId), // Convert tenantId to ObjectId
    //       createdAt: { $gte: startDate, $lte: endDate }, // Filter by date range
    //       status: "SUCCESS" // Only count successful payments
    //     }
    //   },
    //   {
    //     $group: {
    //       _id: { $week: "$createdAt" }, // Group by week number
    //       tiffin: { $sum: 1 } // Count the number of tiffin meal plans
    //     }
    //   },
    //   {
    //     $sort: { "_id": 1 } // Sort by week number
    //   }
    // ]);

    const payments = await Payment.aggregate([
  {
    $match: {
      tenantId: new mongoose.Types.ObjectId(tenantId),
      createdAt: { $gte: startDate, $lte: endDate },
      status: "SUCCESS"
    }
  },
  {
    $addFields: {
      weekOfMonth: {
        $ceil: { $divide: [{ $dayOfMonth: "$createdAt" }, 7] }
      }
    }
  },
  {
    $group: {
      _id: "$weekOfMonth",
      tiffin: { $sum: 1 }
    }
  },
  {
    $sort: { "_id": 1 }
  }
]);


    // Convert the results into the required format
    const mealDataByYear = {
      [year]: {
        [month]: [
          { week: "1 Week", tiffin: 0 },
          { week: "2 Week", tiffin: 0 },
          { week: "3 Week", tiffin: 0 },
          { week: "4 Week", tiffin: 0 }
        ]
      }
    };

    // Map the aggregated data into the response format
    payments.forEach(({ _id, tiffin }) => {
      const weekIndex = Math.max(0, Math.min(3, _id - 1)); // Ensure index is between 0-3
      mealDataByYear[year][month][weekIndex].tiffin = tiffin;
    });

    return res.json(mealDataByYear);
  } catch (error) {
    console.error("Error fetching meal data:", error);
    res.status(500).json({ error: "Internal server error" });
  }
};


//Hii gpt give me my current plantype and expiry date so you have to the tenant model there you have to get the plan type and the expiry date and as we have to use the tenantid to user and we have to the stateDB to get connected to the superdb database like this but it was of planhehe we have to use the tenant model     const PlanModel = stateDB.model("Plan", Plan.schema);
    //const selectedPlan = await PlanModel.findOne({ name: planType });

exports.getTenantPlanDetails = async (req, res) => {
  try {
    console.log("Fetching tenant plan details...");

    const tenantId = req.user.tenantId; // Get tenantId from authenticated user
    const stateDB = superAdminDB;
    const TenantModel = stateDB.model("Tenant", Tenant.schema);

    // Fetch the tenant details using tenantId
    const tenant = await TenantModel.findOne({ tenantId }).select("planType planExpiry status");

    if (!tenant) {
      return res.status(404).json({ success: false, message: "Tenant not found" });
    }

    res.json({
      success: true,
      planType: tenant.planType,
      planExpiry: tenant.planExpiry,
      status: tenant.status
    });
  } catch (error) {
    console.error("Error fetching tenant plan details:", error);
    res.status(500).json({ success: false, message: "Failed to fetch plan details" });
  }
};


