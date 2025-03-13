const mongoose = require("mongoose");

const AttendanceSchema = new mongoose.Schema({
  tenantId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Tenant", 
    default: null,  // Default to null if not assigned
    index: true     // Ensures fast lookup
  },
  employeeId: { type: mongoose.Schema.Types.ObjectId, ref: "Employee", required: true },
  date: { type: String, required: true } // Format: YYYY-MM-DD
});
AttendanceSchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model("Attendance", AttendanceSchema);
module.exports = AttendanceSchema;
