const express = require("express");
const router = express.Router();
const {
  markAttendance,
  getMonthlyAttendance,
  getEmployeeAttendance,
  addEmployee,
  getEmployees,
  deleteEmployee,
} = require("../../controllers/admin/attandanceController");
const { verifyAdmin } = require("../../middlewares/adminAuth");
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

router.post("/markAttendance",verifyAdmin,tenantMiddleware, markAttendance);
router.get("/monthly", verifyAdmin,tenantMiddleware,getMonthlyAttendance);
router.get("/:employeeId",verifyAdmin,tenantMiddleware, getEmployeeAttendance);

router.post("/addemployee",verifyAdmin,tenantMiddleware, addEmployee);
router.get("/getOneemployee",verifyAdmin,tenantMiddleware, getEmployees);
router.delete("/employees/:id",verifyAdmin,tenantMiddleware, deleteEmployee);

module.exports = router;
