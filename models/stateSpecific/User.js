// const mongoose = require('mongoose');

// const UserSchema = new mongoose.Schema({
//     tenantId: { 
//         type: mongoose.Schema.Types.ObjectId, 
//         ref: "Tenant", 
//         default: null,  // Default to null if not assigned
//         index: true     // Ensures fast lookup
//     },
//     name: {
//         type: String,
//         required: true,
//     },
//     email: {
//         type: String,
//         required: true,
//         unique: true,
//     },
//     password: {
//         type: String,
//         required: true,
//     },
//     role: {
//         type: String,
//         enum: ['admin', 'customer', 'delivery'],
//         required: true,
//     },
//     contact: {
//         type: String,
//     },
//     address: {
//         type: String,
//     },
//     mealPreferences: {
//         type: String, // e.g., "Vegetarian", "Non-Vegetarian"
//     },
//     fcmToken: {  
//         type: String,
//         required: function() {
//             return (this.role === 'customer'|| this.role==='delivery');  // Only required for 'customer' role
//         },
//     },
//     showTiffinModal: {
//         type: [String],  // Array of strings to store the delivery IDs
//         default: [],     // Default is an empty array, meaning no deliveries are pending
//     },
//     latitude: {
//         type: Number,
//         default: null,
//     },
//     longitude: {
//         type: Number,
//         default: null,
//     },
//     tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", default: null },
//     resetPasswordToken: String,
//     resetPasswordExpire: Date,
//     createdAt: {
//         type: Date,
//         default: Date.now,
//     },
// });
// UserSchema.index({ tenantId: 1, date: -1 });


// module.exports = mongoose.model('User', UserSchema);

const mongoose = require("mongoose");

const UserSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        default: null,  
        index: true  // Indexed for quick access
    },
    state:{ type:String },
    name: { type: String, required: true },
    email: { type: String, required: true, unique: true, index: true }, // Indexed for fast queries
    password: { type: String, required: true },
    role: { type: String, enum: ["guest","admin", "customer", "delivery"], required: true },
    contact: { type: String },
    address: { type: String },
    mealPreferences: { type: String }, 
    fcmToken: {  
        type: String,
        required: function() {
            return this.role === "customer" || this.role === "delivery";
        },
    },
    showTiffinModal: { type: [String], default: [] }, // Stores delivery IDs
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    createdAt: { type: Date, default: Date.now },
});

UserSchema.index({ tenantId: 1, email: 1 });

// module.exports = mongoose.model("User", UserSchema);
module.exports = UserSchema;

