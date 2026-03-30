const mongoose = require('mongoose');

/**
 * Tracks which meal-type batches have been processed for a given date.
 * Prevents double deduction when admin clicks "Confirm Delivery & Deduct" twice.
 * Applies only to Tiffin System (bulk batch processing).
 */
const TiffinBatchProcessedSchema = new mongoose.Schema({
  tenantId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Tenant',
    required: true,
    index: true,
  },
  date: {
    type: String, // YYYY-MM-DD
    required: true,
    index: true,
  },
  mealType: {
    type: String, // 'Breakfast' | 'Lunch' | 'Dinner'
    required: true,
    index: true,
  },
  processedAt: {
    type: Date,
    default: Date.now,
  },
  // Tracks exactly which users have already been deducted for this meal/date.
  // If empty on legacy records, treat as fully processed for backward compatibility.
  processedUserIds: [{
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
  }],
  userCount: { type: Number, default: 0 },
  totalAmountDeducted: { type: Number, default: 0 },
});

TiffinBatchProcessedSchema.index({ tenantId: 1, date: 1, mealType: 1 }, { unique: true });

module.exports = TiffinBatchProcessedSchema;
