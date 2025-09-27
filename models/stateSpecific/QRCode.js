// const mongoose = require('mongoose');

// const QRCodeSchema = new mongoose.Schema({
//     tenantId: { 
//         type: mongoose.Schema.Types.ObjectId, 
//         ref: "Tenant", 
//         default: null,  // Default to null if not assigned
//         index: true     // Ensures fast lookup
//     },
//     code: {
//         type: String,
//         required: true,
//     },
//     validDate: {
//         type: Date,
//         required: true,
//     },
//     scannedBy: [{
//         type: mongoose.Schema.Types.ObjectId,
//         ref: 'User',
//     }],
//     createdAt: {
//         type: Date,
//         default: Date.now,
//     },
// });
// QRCodeSchema.index({ tenantId: 1, date: -1 });

// // module.exports = mongoose.model('QRCode', QRCodeSchema);
// module.exports = QRCodeSchema;

const mongoose = require('mongoose');

const QRCodeSchema = new mongoose.Schema({
    tenantId: { 
        type: mongoose.Schema.Types.ObjectId, 
        ref: "Tenant", 
        required: true,
        index: true
    },
    code: {
        type: String,
        required: true,
        unique: true
    },
    validDate: {
        type: Date,
        required: true,
    },
    isActive: {
        type: Boolean,
        default: true
    },
    scannedBy: [{
        type: mongoose.Schema.Types.ObjectId,
        ref: 'User',
    }],
    createdAt: {
        type: Date,
        default: Date.now,
    },
});

// Fixed index - use existing field names
QRCodeSchema.index({ tenantId: 1, createdAt: -1 });
QRCodeSchema.index({ tenantId: 1 }, { unique: true }); // One QR per tenant

module.exports = QRCodeSchema;
