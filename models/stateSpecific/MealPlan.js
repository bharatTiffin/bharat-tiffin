// const mongoose = require('mongoose');

// const MealPlanSchema = new mongoose.Schema({
//     tenantId: { 
//         type: mongoose.Schema.Types.ObjectId, 
//         ref: "Tenant", 
//         default: null,  // Default to null if not assigned
//         index: true     // Ensures fast lookup
//     },
//     name:{
//         type: String,
//         required: true,
//     },
//     type: {
//         type: String,
//         enum: ['Custom Plan','Tiffin System','Dine In'],
//         required: true,
//     },
//     description: {
//         type: String,
//         required: true,
//     },
//     credits: {
//         type: Number,
//         required: true,
//     },
//     planType:{
//         type: String,
//         enum: ['daily', 'weekly', 'monthly'],
//         required: true,
//     },
//     // MODIFICATION: Replace single 'credits' with a flexible 'allowances' array
//     allowances: [{
//         mealType: { type: String, required: true }, // e.g., "Normal", "Egg", "Chicken"
//         quantity: { type: Number, required: true }  // e.g., 24, 2, 2
//     }],
//     price: {
//         type: Number,
//         required: true,
//         default: 0, 
//     },
//     validity: {
//         type: Number, // in days
//         required: true,
//     },
//     createdAt: {
//         type: Date,
//         default: Date.now,
//     },
// });
// MealPlanSchema.index({ tenantId: 1, date: -1 });

// // module.exports = mongoose.model('MealPlan', MealPlanSchema);
// module.exports = MealPlanSchema;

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
    // ✅ CORRECT: This is required when type is NOT 'Dine In'
    credits: {
        type: Number,
        required: function() {
            return this.type !== 'Dine In';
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

// Correct the index to a field that actually exists
MealPlanSchema.index({ tenantId: 1, createdAt: -1 });

module.exports = MealPlanSchema;
