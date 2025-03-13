const mongoose = require("mongoose");

const EmployeeSchema = new mongoose.Schema({
  tenantId: { 
    type: mongoose.Schema.Types.ObjectId, 
    ref: "Tenant", 
    default: null,  // Default to null if not assigned
    index: true     // Ensures fast lookup
  },
  name: { type: String, required: true },
  salary: { type: Number },
});
EmployeeSchema.index({ tenantId: 1, date: -1 });

// module.exports = mongoose.model("Employee", EmployeeSchema);
module.exports = EmployeeSchema;

