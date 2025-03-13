const mongoose = require("mongoose");

const BillSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,  // Default to null if not assigned
        index: true     // Ensures fast lookup
    },
    itemName: { type: String, required: true },  // Name of the item purchased
    price: { type: Number, required: true },  // Cost of the item
    // category: { type: String, enum: ["Food", "Groceries", "Utilities", "Other"], default: "Other" },  // Category of expense
    date: { type: Date, default: Date.now },  // Purchase date
    // adminId: { type: mongoose.Schema.Types.ObjectId, ref: "Admin", required: true },  // Reference to the Admin who added this entry
});
BillSchema.index({ tenantId: 1, date: -1 });

// const Bill = mongoose.model("Bill", BillSchema);

// module.exports = Bill;
module.exports = BillSchema;
