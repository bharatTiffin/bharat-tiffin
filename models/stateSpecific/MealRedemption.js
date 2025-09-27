const mongoose = require('mongoose');

const MealRedemptionSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        required: true,
        index: true
    },
    user: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true
    },
    qrCode: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'QRCode',
        required: true
    },
    mealPlan: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'MealPlan',
        required: true
    },
    // ✅ NO ENUM - completely flexible for multi-tenant
    mealType: {
        type: String,
        required: true,
        trim: true  // "Normal", "Chicken", "Tikka", "Veg Thali", anything!
    },
    // ✅ NO daily restrictions - user can scan multiple times
    redemptionDate: {
        type: Date,
        default: Date.now,
        required: true
    },
    redemptionTime: {
        type: String,
        required: true  // "14:35" format
    },
    status: {
        type: String,
        enum: ['redeemed', 'cancelled'],
        default: 'redeemed'
    },
    creditDeducted: {
        type: Number,
        default: 1
    }
}, {
    timestamps: true  // Unique _id + timestamps make it unique
});

// ✅ Indexes for admin queries (no uniqueness constraints)
MealRedemptionSchema.index({ tenantId: 1, redemptionDate: -1 });
MealRedemptionSchema.index({ user: 1, redemptionDate: -1 });
MealRedemptionSchema.index({ tenantId: 1, mealType: 1, redemptionDate: -1 });
MealRedemptionSchema.index({ qrCode: 1, redemptionDate: -1 });

module.exports = MealRedemptionSchema;
