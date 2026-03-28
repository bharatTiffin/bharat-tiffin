const mongoose = require('mongoose');

const MealOptOutSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,  // Default to null if not assigned
        index: true     // Ensures fast lookup
    },
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',  // Linking it to the customer
        required: true,
    },
    date: {
        type: String,  // The date of the meal (YYYY-MM-DD) the customer is opting out of (e.g. tomorrow)
        required: true,
    },
    // Which meal allowances opted out (e.g. ['Breakfast', 'Lunch', 'Dinner'])
    mealTypes: [{
        type: String,
        trim: true,
    }],
    reason: {
        type: String,  // Optional: Reason for opting out
        default: 'No meal today',
    },
});
MealOptOutSchema.index({ tenantId: 1, date: -1 });
MealOptOutSchema.index({ tenantId: 1, customer: 1, date: 1 }, { unique: true });

// module.exports = mongoose.model('MealOptOut', MealOptOutSchema);
module.exports = MealOptOutSchema;

