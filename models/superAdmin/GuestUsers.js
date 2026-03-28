
// // const mongoose = require("mongoose");

// // const GuestUserSchema = new mongoose.Schema({
// //     email: { type: String, required: true, unique: true },
// //     password: { type: String, required: true },
// //     tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", default: null },
// //     role: { type: String, enum: ["guest","customer", "delivery"], required: true },
// //     name: { type: String },
// //     address: { type: String },
// //     contact: { type: String },
// //     mealPreferences: { type: String },
// //     fcmToken: { type: String },
// //     createdAt: { type: Date, default: Date.now },
// // });


// // module.exports = mongoose.model("GuestUser", GuestUserSchema);

// const mongoose = require("mongoose");

// const GuestUserSchema = new mongoose.Schema({
//     email: { type: String, required: true, unique: true, index: true }, // Indexed for fast lookups
//     password: { type: String, required: true },
//     tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", default: null, index: true }, // Indexed for performance
//     state:{ type:String },
//     role: { type: String, enum: ["guest", "customer", "delivery"], required: true },
//     name: { type: String },
//     address: { type: String },
//     contact: { type: String },
//     mealPreferences: { type: String },
//     fcmToken: { type: String },
//     createdAt: { type: Date, default: Date.now },
// });

// GuestUserSchema.index({ email: 1 }); // Ensure email lookup is fast

// module.exports = mongoose.model("GuestUser", GuestUserSchema);

const mongoose = require("mongoose");

const GuestUserSchema = new mongoose.Schema({
    email: { type: String, required: true, unique: true, index: true }, // Indexed for fast lookups
    password: { type: String, required: true }, // Ensure it's hashed
    tenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", default: null, index: true }, // Indexed
    userId: { type: mongoose.Schema.Types.ObjectId, ref: "User", default: null },
    fcmToken: {  
        type: String,
        required: function() {
            return this.role === "customer" || this.role === "delivery" || this.role === "guest";
        },
    },
    state: { 
        type: String,
        default: ""
    },
    role: { type: String, enum: ["guest", "customer", "delivery"], required: true },
    name: { type: String },
    address: { type: String },
    contact: { type: String },
    mealPreferences: { type: String },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    adminGeneratedId:{
        type:Boolean,
        default:false
    },
    referralCode: { type: String, default: null },
    referralTenantId: { type: mongoose.Schema.Types.ObjectId, ref: "Tenant", default: null },
    referralState: { type: String, default: null },
    // fcmToken: { type: String },
    createdAt: { type: Date, default: Date.now },
});

// Ensure fast queries using indexing
GuestUserSchema.index({ email: 1 });

module.exports = mongoose.model("GuestUser", GuestUserSchema);
