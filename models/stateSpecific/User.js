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
    isQRScannerActive: {
        type: Boolean,
        default: true  // Default to active for new users
    },
    showTiffinModal: { type: [String], default: [] }, // Stores delivery IDs
    latitude: { type: Number, default: null },
    longitude: { type: Number, default: null },
    resetPasswordToken: String,
    resetPasswordExpire: Date,
    referralCode: { type: String, default: null }, // optional; from tiffin provider
    createdAt: { type: Date, default: Date.now },
});

UserSchema.index({ tenantId: 1, email: 1 });

// module.exports = mongoose.model("User", UserSchema);
module.exports = UserSchema;

