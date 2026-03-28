const mongoose = require('mongoose');

const TransactionSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,  // Default to null if not assigned
        index: true     // Ensures fast lookup
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    amount: {
        type: Number,
        required: true,
    },
    type: {
        type: String,
        enum: ['purchase', 'recharge', 'deduction'],
        required: true,
    },
    description: { type: String }, // e.g. "Tiffin - Breakfast (bulk)"
    // For tiffin deductions: which meal and which date
    mealType: { type: String },
    mealDate: { type: String }, // YYYY-MM-DD
    date: {
        type: Date,
        default: Date.now,
    },
});
TransactionSchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model('Transaction', TransactionSchema);
module.exports = TransactionSchema;
