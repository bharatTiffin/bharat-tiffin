const mongoose = require("mongoose");

// Mark attendance  --testing done working
const markAttendance = async (req, res) => {
  try {
    const { Attendance } = req.models;
    let { tenantId } = req.user;

    console.log("🔍 Marking attendance for Tenant ID:", tenantId, "Type:", typeof tenantId);

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ error: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const { employeeId, date } = req.body;
    if (!employeeId || !date) {
      return res.status(400).json({ error: "Employee ID and date are required" });
    }

    // Check if attendance is already marked
    const existingAttendance = await Attendance.findOne({ tenantId: objectIdTenantId, employeeId, date });
    if (existingAttendance) {
      return res.status(200).json({ message: "Attendance already marked for this date", error: "Attendance already marked" });
    }

    const attendance = new Attendance({ tenantId: objectIdTenantId, employeeId, date });
    await attendance.save();

    res.status(201).json({ message: "Attendance marked successfully", attendance });
  } catch (error) {
    console.error("Error marking attendance:", error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get attendance summary for a month  --testing done working
const getMonthlyAttendance = async (req, res) => {
  try {
    const { Employee, Attendance } = req.models;
    let { tenantId } = req.user;

    if (!mongoose.Types.ObjectId.isValid(tenantId)) {
      return res.status(400).json({ error: "Invalid Tenant ID format" });
    }
    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);

    const { month, year } = req.query;
    if (!month || !year) {
      return res.status(400).json({ error: "Month and year are required" });
    }

    const startDate = `${year}-${month.padStart(2, "0")}-01`;
    const endDate = `${year}-${month.padStart(2, "0")}-31`;

    const attendanceRecords = await Employee.aggregate([
      {
        $match: { tenantId: objectIdTenantId },
      },
      {
        $lookup: {
          from: "attendances",
          let: { employeeId: "$_id" },
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$employeeId", "$$employeeId"] },
                tenantId: objectIdTenantId,
                date: { $gte: startDate, $lte: endDate },
              },
            },
            {
              $group: {
                _id: null,
                attendanceCount: { $sum: 1 },
              },
            },
          ],
          as: "attendanceData",
        },
      },
      {
        $project: {
          employeeId: "$_id",
          name: 1,
          attendanceCount: { $ifNull: [{ $arrayElemAt: ["$attendanceData.attendanceCount", 0] }, 0] },
        },
      },
    ]);

    res.status(200).json(attendanceRecords);
  } catch (error) {
    console.error("Error fetching monthly attendance:", error);
    res.status(500).json({ error: "Server error" });
  }
};




// Get detailed attendance for an employee  --testing done working
const getEmployeeAttendance = async (req, res) => {
  try {
    const { Employee, Attendance } = req.models;
    let { tenantId } = req.user;
    const { employeeId } = req.params;
    const { month, year } = req.query;

    if (!mongoose.Types.ObjectId.isValid(tenantId) || !mongoose.Types.ObjectId.isValid(employeeId)) {
      return res.status(400).json({ error: "Invalid Tenant ID or Employee ID format" });
    }

    const objectIdTenantId = new mongoose.Types.ObjectId(tenantId);
    const objectIdEmployeeId = new mongoose.Types.ObjectId(employeeId);

    if (!month || !year) {
      return res.status(400).json({ error: "Month and year are required" });
    }

    const startDate = `${year}-${month.padStart(2, "0")}-01`;
    const endDate = `${year}-${month.padStart(2, "0")}-31`;

    // Fetch attendance records for the employee in the given month
    const records = await Attendance.find({
      employeeId: objectIdEmployeeId,
      tenantId: objectIdTenantId,
      date: { $gte: startDate, $lte: endDate },
    }).select("date -_id");

    // Fetch employee details
    const employee = await Employee.findOne({ _id: objectIdEmployeeId, tenantId: objectIdTenantId });

    if (!employee) {
      return res.status(404).json({ error: "Employee not found" });
    }

    res.status(200).json({
      employeeId,
      name: employee.name,
      salary: employee.salary,
      daysPresent: records.map((r) => r.date),
    });
  } catch (error) {
    console.error("Error fetching employee attendance:", error);
    res.status(500).json({ error: "Server error" });
  }
};



// Add a new employee --testing done working
const addEmployee = async (req, res) => {
  try {
    const { name, salary } = req.body;
    if (!name) {
      return res.status(400).json({ error: "Employee name is required" });
    }

    // Convert tenantId to ObjectId
    const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);

    const employee = new req.models.Employee({ name, salary, tenantId });
    await employee.save();

    res.status(201).json({ message: "Employee added successfully", employee });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

// Get all employees for a specific tenant
const getEmployees = async (req, res) => {
  try {
    const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);
    const employees = await req.models.Employee.find({ tenantId });

    res.status(200).json(employees);
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};

// Delete an employee and their attendance records
const deleteEmployee = async (req, res) => {
  try {
    const { id } = req.params;
    const tenantId = new mongoose.Types.ObjectId(req.user.tenantId);

    // Ensure the employee belongs to the correct tenant before deleting
    const employee = await req.models.Employee.findOneAndDelete({ _id: id, tenantId });

    if (!employee) {
      return res.status(404).json({ error: "Employee not found" });
    }

    // Delete related attendance records
    await req.models.Attendance.deleteMany({ employeeId: id, tenantId });

    res.status(200).json({ message: "Employee and their attendance records deleted successfully" });
  } catch (error) {
    console.error(error);
    res.status(500).json({ error: "Server error" });
  }
};


module.exports = { addEmployee, getEmployees, deleteEmployee,markAttendance, getMonthlyAttendance, getEmployeeAttendance };
