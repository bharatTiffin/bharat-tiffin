const mongoose = require('mongoose');

const PlanSchema = new mongoose.Schema({
    name: {
        type: String,
        enum: ["starter", "professional","enterprise"],
        default: "starter",
    },
    price: { type: Number, required: true },
    orderLimit: { type: Number, required: true },
    features: [{ type: String }],
});

module.exports = mongoose.model('Plan', PlanSchema);