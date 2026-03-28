const mongoose = require('mongoose');

const MealPlanSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,
        index: true 
    },
    name: {
        type: String,
        required: true,
    },
    type: {
        type: String,
        enum: ['Custom Plan', 'Tiffin System', 'Dine In'],
        required: true,
    },
    description: {
        type: String,
        required: true,
    },
    // ✅ NEW: Payment mode selection
    paymentMode: {
        type: String,
        enum: ['CREDITS_ONLY', 'INR_ONLY'],
        default: 'CREDITS_ONLY',
        required: true,
    },
    // ✅ CORRECT: This is required when type is NOT 'Dine In'
    credits: {
        type: Number,
        required: function() {
            return this.type !== 'Dine In'  && this.paymentMode === 'CREDITS_ONLY';
        },
    },
    // ✅ CORRECT: The 'required' check goes on the array itself
    allowances: {
        type: [{
            mealType: { type: String, required: true }, // These are always required if an item is added to the array
            quantity: { type: Number, required: true }
        }],
        required: function() {
            // This checks the parent document's 'type' field
            return this.type === 'Dine In';
        },
        default: undefined // Important to prevent an empty array from being created by default
    },
    // ✅ NEW: Loyalty Points System for Dine In Plans
    enablePointsSystem: {
        type: Boolean,
        default: true, // ON by default
    },
    allowancePoints: {
        type: [{
            mealType: { type: String, required: true }, // e.g., "Veg", "Chicken", "Egg"
            points: { type: Number, required: true, default: 0 } // e.g., 1, 0.5, 2
        }],
        default: [],
    },
    // Tiffin System: meal type name + price per meal (e.g. Breakfast: 70, Lunch: 80, Dinner: 50)
    tiffinAllowances: {
        type: [{
            mealType: { type: String, required: true },
            price: { type: Number, required: true }
        }],
        required: function() {
            return this.type === 'Tiffin System';
        },
        default: undefined
    },
    // Allow customers to customize validity based on their payment amount (Tiffin System only)
    allowCustomValidity: {
        type: Boolean,
        default: false,
    },
    planType:{
        type: String,
        enum: ['daily', 'weekly', 'monthly'],
        required: true,
    },
    price: {
        type: Number,
        required: true,
        default: 0, 
    },
    validity: {
        type: Number, // in days
        required: true,
    },
    createdAt: {
        type: Date,
        default: Date.now,
    },
    isActive: {
        type: Boolean,
        default: true,
    },
});

// Correct the index to a field that actually exists
MealPlanSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = MealPlanSchema;
