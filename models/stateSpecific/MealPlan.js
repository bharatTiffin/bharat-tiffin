const mongoose = require('mongoose');

const MealPlanSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,  // Default to null if not assigned
        index: true     // Ensures fast lookup
    },
    name:{
        type: String,
        required: true,
    },
    type: {
        type: String,
        enum: ['Custom Plan','Tiffin System'],
        required: true,
    },
    description: {
        type: String,
        required: true,
    },
    credits: {
        type: Number,
        required: true,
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
});
MealPlanSchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model('MealPlan', MealPlanSchema);
module.exports = MealPlanSchema;
