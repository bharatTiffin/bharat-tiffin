const mongoose = require("mongoose");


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


// exports.getAllPaymentsMonthly = async (req, res) => {
//   try {
//     console.log("I am hitting getAllPayments with filters");

//     const tenantId = req.user.tenantId; // Tenant ID from request
//     const tenantObjectId = new mongoose.Types.ObjectId(tenantId);
//     const { Payment } = req.models;

//     // Get month and year from query params
//     const { month, year } = req.query;

//     // Convert month and year to numbers
//     const monthNumber = parseInt(month); // Example: 3 (March)
//     const yearNumber = parseInt(year);   // Example: 2025

//     // Construct the date range for the given month and year
//     const startDate = new Date(yearNumber, monthNumber - 1, 1); // First day of the month
//     const endDate = new Date(yearNumber, monthNumber, 0, 23, 59, 59, 999); // Last day of the month

//     // Query payments within the selected month and year
//     const payments = await Payment.find({
//       tenantId: tenantObjectId,
//       createdAt: { $gte: startDate, $lte: endDate }
//     }).sort({ createdAt: -1 });

//     res.json({ success: true, payments });
//   } catch (error) {
//     console.error("Error fetching user payments:", error);
//     res.status(500).json({ success: false, message: "Failed to fetch payment history" });
//   }
// };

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
        const user = await User.findById(payment.userId).select("name contact");

        return {
          _id: payment._id,
          transactionId: payment.transactionId,
          amount: payment.amount,
          status: payment.status,
          createdAt: payment.createdAt,
          planDetails: payment.planDetails,
          user: user
            ? { name: user.name, contact: user.contact }
            : { name: "Left", contact: "Left" } // Handle case when user has left
        };
      })
    );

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
    const payments = await Payment.aggregate([
      {
        $match: {
          tenantId: new mongoose.Types.ObjectId(tenantId), // Convert tenantId to ObjectId
          createdAt: { $gte: startDate, $lte: endDate }, // Filter by date range
          status: "SUCCESS" // Only count successful payments
        }
      },
      {
        $group: {
          _id: { $week: "$createdAt" }, // Group by week number
          tiffin: { $sum: 1 } // Count the number of tiffin meal plans
        }
      },
      {
        $sort: { "_id": 1 } // Sort by week number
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



