// const mongoose = require("mongoose");

// const PaymentSchema = new mongoose.Schema({
//   tenantId: { 
//     type: mongoose.Schema.Types.ObjectId, 
//     ref: "Tenant", 
//     default: null,  // Default to null if not assigned
//     index: true     // Ensures fast lookup
//   },
//   // userId:{ type: mongoose.Schema.Types.ObjectId, ref: "User", required: true }, // Link to User
//   transactionId: { type: String, required: true, unique: true },
//   amount: { type: Number, required: true },
//   status: { type: String, enum: ["PENDING", "SUCCESS", "FAILED"], default: "PENDING" },
//   planDetails: { type: String, required: true }, // Store meal plan details
//   createdAt: { type: Date, default: Date.now },
// });
// PaymentSchema.index({ tenantId: 1, date: -1 });
// // module.exports = mongoose.model("Payment", PaymentSchema);
// module.exports = PaymentSchema;



const mongoose = require("mongoose");

const PaymentSchema = new mongoose.Schema({
  tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", default: null, index: true },
  transactionId: { type: String, required: true, unique: true },
  amount: { type: Number, required: true },
  status: { type: String, enum: ["PENDING", "SUCCESS", "FAILED"], default: "PENDING" },
  planDetails: { type: String, required: true },
  createdAt: { type: Date, default: Date.now }
});
// module.exports = PaymentSchema;
module.exports = mongoose.model("Payment", PaymentSchema);
