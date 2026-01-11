const mongoose = require('mongoose');

const DeliverySchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,  // Default to null if not assigned
        index: true     // Ensures fast lookup
    },
    customer: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
        required: true,
    },
    mealOrder:{
     type: [{
            mealName: { type: String, required: true },
            createdAt: { type: Date },
            _id: { type: mongoose.Schema.Types.ObjectId, required: true },
        }]
     },
    deliveryPerson: {
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    },
    status: {
        type: String,
        enum: ['Pending', 'Delivered', 'Missed'],
        required: true,
        default: 'Pending',  // Default status is 'Pending'
    },
    collectionStatus: {
        type: String,
        enum: ['Collected', 'Not Collected', 'Not Found'],
        default: 'Not Collected',
    },
    date: {
        type: String,
        required: true,
    },
    price: {  // 🆕 NEW FIELD
        type: Number,
        default: 0,
        min: 0,
    },
    feedback: {
        type: String,
    },
    isCustomerResponded: {
        type: Boolean,
        default: false,  // Initially, no response from the customer
    },
    isRefunded: {
        type: Boolean,
        default: false, // Initially, no refund has been processed
    },
    deliveryUserResponse:{
        type: Boolean,
        default: false,
    },
    responseTime: {
        type: Date,  // To track when the response was received
    },
}, { timestamps: true });
DeliverySchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model('Delivery', DeliverySchema);
module.exports = DeliverySchema;
