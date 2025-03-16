const express = require("express");
const { addBill,deleteBill,getMonthlyExpenses,getTotalExpenses } = require("../../controllers/admin/expenseTrackerController");
const { verifyAdmin } = require("../../middlewares/adminAuth");
const {tenantMiddleware} = require("../../middlewares/tenantMiddleware")

const router = express.Router();

router.post('/addBill',verifyAdmin,tenantMiddleware, addBill);
router.delete("/:id",verifyAdmin,tenantMiddleware, deleteBill);
router.get("/monthly/:month/:year",verifyAdmin,tenantMiddleware,getMonthlyExpenses);
router.get("/total",verifyAdmin,tenantMiddleware, getTotalExpenses);


module.exports = router;
