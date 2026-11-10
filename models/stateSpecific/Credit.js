const mongoose = require('mongoose');

const CreditSchema = new mongoose.Schema({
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
    mealPlan: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MealPlan',
        default: null,  // Initially, meal plan can be null
    },
    availableCredits: {
        type: Number,
        required: true,
    },
    usedCredits: {
        type: Number,
        default: 0,
    },
    companionCount: {
        type: Number,
        min: 1,
        max: 5000,
        default: 1,
    },
    inrBalance: {
        type: Number,
        default: 0,
        min: 0,
    },
    lowCreditThreshold: {
        type: Number,
        default: 5,
    },
    creditBalances: [{
        mealType: { type: String }, // e.g., "Normal", "Egg"
        remaining: { type: Number} // e.g., 24, 2
    }],
    // ✅ NEW: Loyalty Points System
    loyaltyPoints: {
        type: Number,
        default: 0,
        min: 0,
    },
    mealPlanValidity: {  // Only populate if meal plan exists
        type: Number,
        default: null,
    },
    mealPlanExpiryDate: {  // Only populate if meal plan exists
        type: Date,
        default: null,
    },
    // Plan-expiry job bookkeeping. Each stores the expiry date it relates to, so after a
    // renewal (new expiry date) the student automatically gets notifications again.
    expiryReminderSentFor: { type: Date, default: null }, // "expires tomorrow" already sent for this expiry
    expiryNotifyPending: { type: Date, default: null },   // credits were zeroed; "plan expired" push still to send
    expiryNotifiedFor: { type: Date, default: null },     // "plan expired" already sent for this expiry
    // Tiffin System (INR_ONLY): meal types user selected + price per meal (e.g. Breakfast: 70, Lunch: 80) — so admin knows what to prepare
    selectedTiffinItems: [{
        mealType: { type: String },
        price: { type: Number }
    }],
}, {
    timestamps: true, // Automatically adds createdAt and updatedAt fields
});
CreditSchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model('Credit', CreditSchema);
module.exports = CreditSchema;
