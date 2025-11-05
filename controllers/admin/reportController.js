const PDFDocument = require('pdfkit');
const mongoose = require('mongoose');
const Tenant = require('../../models/superAdmin/Tenants');
const axios = require('axios');

// const generateMonthlyReport = async (req, res) => {
//   try {
//     console.log("generateMonthlyReport API called....");
//     const { month, year, monthName, totalEarning, customers } = req.body;
//     const tenantId = req.user.tenantId;
//     const { Payment, Bill } = req.models;

//     const tenantData = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
//     if (!tenantData) {
//       return res.status(404).json({ success: false, message: 'Tenant not found' });
//     }

//     const tenantName = tenantData.tenantName;
//     console.log('📍 Tenant Name:', tenantName);

//     // ========== FETCH 6 MONTHS DATA ==========
//     const sixMonthsData = [];
//     const currentDate = new Date(year, month - 1, 1);

//     for (let i = 5; i >= 0; i--) {
//       const targetDate = new Date(currentDate);
//       targetDate.setMonth(currentDate.getMonth() - i);
//       const startDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
//       const endDate = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);

//       const payments = await Payment.find({
//         tenantId: new mongoose.Types.ObjectId(tenantId),
//         status: "SUCCESS",
//         createdAt: { $gte: startDate, $lte: endDate }
//       });
//       const totalRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);

//       const bills = await Bill.find({
//         tenantId: new mongoose.Types.ObjectId(tenantId),
//         date: { $gte: startDate, $lte: endDate }
//       });
//       const totalExpenses = bills.reduce((sum, bill) => sum + bill.price, 0);
//       const netProfit = Math.max(0, totalRevenue - totalExpenses);

//       sixMonthsData.push({
//         month: targetDate.toLocaleDateString('en-US', { month: 'short' }),
//         revenue: totalRevenue,
//         expenses: totalExpenses,
//         netProfit: netProfit
//       });
//     }

//     console.log('📊 Six Months Data:', sixMonthsData);

//     // ========== GENERATE CHART IMAGES USING QUICKCHART ==========
//     const width = 480;
//     const height = 200;

//     const netProfitConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Net Profit',
//           data: sixMonthsData.map(d => d.netProfit),
//           backgroundColor: '#10b981',
//           borderRadius: 6
//         }]
//       },
//       options: {
//         responsive: false,
//         plugins: {
//           legend: { display: false },
//           title: {
//             display: true,
//             text: 'Net Profit (Last 6 Months)',
//             font: { size: 14, weight: 'bold' },
//             color: '#1e293b'
//           }
//         },
//         scales: {
//           y: {
//             beginAtZero: true,
//             ticks: {
//               callback: function(value) {
//                 return 'Rs ' + value.toLocaleString();
//               }
//             }
//           }
//         }
//       }
//     };

//     const expensesConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Expenses',
//           data: sixMonthsData.map(d => d.expenses),
//           backgroundColor: '#ef4444',
//           borderRadius: 6
//         }]
//       },
//       options: {
//         responsive: false,
//         plugins: {
//           legend: { display: false },
//           title: {
//             display: true,
//             text: 'Total Expenses (Last 6 Months)',
//             font: { size: 14, weight: 'bold' },
//             color: '#1e293b'
//           }
//         },
//         scales: {
//           y: {
//             beginAtZero: true,
//             ticks: {
//               callback: function(value) {
//                 return 'Rs ' + value.toLocaleString();
//               }
//             }
//           }
//         }
//       }
//     };

//     const revenueConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Revenue',
//           data: sixMonthsData.map(d => d.revenue),
//           backgroundColor: '#6366f1',
//           borderRadius: 6
//         }]
//       },
//       options: {
//         responsive: false,
//         plugins: {
//           legend: { display: false },
//           title: {
//             display: true,
//             text: 'Total Revenue (Last 6 Months)',
//             font: { size: 14, weight: 'bold' },
//             color: '#1e293b'
//           }
//         },
//         scales: {
//           y: {
//             beginAtZero: true,
//             ticks: {
//               callback: function(value) {
//                 return 'Rs ' + value.toLocaleString();
//               }
//             }
//           }
//         }
//       }
//     };

//     const quickchartUrl = 'https://quickchart.io/chart';
//     const [netProfitChart, expensesChart, revenueChart] = await Promise.all([
//       axios.get(quickchartUrl, {
//         params: { c: JSON.stringify(netProfitConfig), width, height },
//         responseType: 'arraybuffer'
//       }),
//       axios.get(quickchartUrl, {
//         params: { c: JSON.stringify(expensesConfig), width, height },
//         responseType: 'arraybuffer'
//       }),
//       axios.get(quickchartUrl, {
//         params: { c: JSON.stringify(revenueConfig), width, height },
//         responseType: 'arraybuffer'
//       })
//     ]);

//     // ========== GET CURRENT MONTH EXPENSES ==========
//     const currentMonthStart = new Date(year, month - 1, 1);
//     const currentMonthEnd = new Date(year, month, 0, 23, 59, 59, 999);
//     const currentMonthBills = await Bill.find({
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       date: { $gte: currentMonthStart, $lte: currentMonthEnd }
//     });
//     const currentMonthExpenses = currentMonthBills.reduce((sum, bill) => sum + bill.price, 0);
//     // Get  repeated customers for this month (only ACTIVE customers)
// const repeatedCustomers = await Payment.aggregate([
//   {
//     $match: {
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       status: "SUCCESS",
//       createdAt: { $gte: currentMonthStart, $lte: currentMonthEnd }
//     }
//   },
//   {
//     $group: {
//       _id: "$userId",
//       paymentCount: { $sum: 1 },
//       totalSpent: { $sum: "$amount" },
//       customerName: { $first: "$name" }
//     }
//   },
//   {
//     $match: {
//       paymentCount: { $gt: 1 } // More than 1 payment = repeated
//     }
//   },
//   {
//     $lookup: {
//       from: "credits", // Join with Credit collection
//       let: { userId: "$_id" },
//       pipeline: [
//         {
//           $match: {
//             $expr: {
//               $and: [
//                 { $eq: ["$user", "$$userId"] },
//                 { $eq: ["$tenantId", new mongoose.Types.ObjectId(tenantId)] }
//               ]
//             }
//           }
//         }
//       ],
//       as: "creditInfo"
//     }
//   },
//   {
//     $unwind: "$creditInfo" // Flatten the credit info
//   },
//   {
//     $match: {
//       // Only include if plan is still ACTIVE (not expired)
//       "creditInfo.mealPlanExpiryDate": { $gte: new Date() }
//     }
//   },
//   {
//     $sort: { paymentCount: -1 }
//   }
// ]);

// const repeatedCustomersCount = repeatedCustomers.length;
// console.log('Active Repeated Customers:', repeatedCustomersCount);

//     const currentMonthNetProfit = totalEarning - currentMonthExpenses;

//     console.log('💰 Current Month Expenses:', currentMonthExpenses);
//     console.log('💰 Current Month Net Profit:', currentMonthNetProfit);

//     // ========== CREATE PDF ==========
//     const doc = new PDFDocument({
//       size: 'A4',
//       margins: { top: 40, bottom: 40, left: 40, right: 40 },
//       bufferPages: true
//     });

//     const chunks = [];
//     doc.on('data', (chunk) => chunks.push(chunk));
//     doc.on('end', () => {
//       const pdfBuffer = Buffer.concat(chunks);
//       const base64PDF = pdfBuffer.toString('base64');
//       console.log('✅ PDF report generated successfully');
//       res.json({
//         success: true,
//         pdfData: base64PDF,
//         filename: `${tenantName.replace(/\s+/g, '_')}_Report_${month}_${year}.pdf`
//       });
//     });

//     doc.on('error', (err) => {
//       console.error('PDF generation error:', err);
//       res.status(500).json({ success: false, message: 'PDF generation failed' });
//     });

//     // ========== HEADER SECTION ==========
//     doc.fontSize(26)
//       .font('Helvetica-Bold')
//       .fillColor('#1e293b')
//       .text(tenantName.toUpperCase(), { align: 'center' })
//       .moveDown(0.3);

//     doc.fontSize(14)
//       .fillColor('#64748b')
//       .font('Helvetica')
//       .text(`Monthly Analytics Report - ${monthName} ${year}`, { align: 'center' })
//       .moveDown(1.2);

//     // ========== BUSINESS OVERVIEW BOX ==========
//     const overviewY = doc.y;
//     const boxWidth = 515;
//     const boxHeight = 150;

//     doc.rect(40, overviewY, boxWidth, boxHeight)
//       .fillAndStroke('#6366f1', '#6366f1')
//       .fill();

//     doc.rect(45, overviewY + 5, boxWidth - 10, boxHeight - 10)
//       .fillOpacity(0.1)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(15)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text('BUSINESS OVERVIEW', 55, overviewY + 12);

//     const cardY = overviewY + 40;
//     const cardWidth = 155;
//     const cardHeight = 48;
//     const cardGap = 12;

//     // Card 1: Revenue
//     doc.roundedRect(55, cardY, cardWidth, cardHeight, 6)
//       .fillOpacity(0.2)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(18)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Rs ${totalEarning.toLocaleString()}`, 60, cardY + 8, {
//         width: cardWidth - 10,
//         align: 'center'
//       });

//     doc.fontSize(9)
//       .fillColor('#e0e7ff')
//       .font('Helvetica')
//       .text('REVENUE', 60, cardY + 32, {
//         width: cardWidth - 10,
//         align: 'center'
//       });

//     // Card 2: Expenses
//     const expenseCardX = 55 + cardWidth + cardGap;
//     doc.roundedRect(expenseCardX, cardY, cardWidth, cardHeight, 6)
//       .fillOpacity(0.2)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(18)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Rs ${currentMonthExpenses.toLocaleString()}`, expenseCardX + 5, cardY + 8, {
//         width: cardWidth - 10,
//         align: 'center'
//       });

//     doc.fontSize(9)
//       .fillColor('#e0e7ff')
//       .font('Helvetica')
//       .text('EXPENSES', expenseCardX + 5, cardY + 32, {
//         width: cardWidth - 10,
//         align: 'center'
//       });

//     // Card 3: Net Profit
//     const profitCardX = expenseCardX + cardWidth + cardGap;
//     doc.roundedRect(profitCardX, cardY, cardWidth, cardHeight, 6)
//       .fillOpacity(0.2)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(18)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Rs ${currentMonthNetProfit.toLocaleString()}`, profitCardX + 5, cardY + 8, {
//         width: cardWidth - 10,
//         align: 'center'
//       });

//     doc.fontSize(9)
//       .fillColor('#e0e7ff')
//       .font('Helvetica')
//       .text('NET PROFIT', profitCardX + 5, cardY + 32, {
//         width: cardWidth - 10,
//         align: 'center'
//       });

//     // Members & Avg Revenue Row
//     // const avgY = cardY + cardHeight + 12;

    
//     // Members & Avg Revenue Row
// const avgY = cardY + cardHeight + 12;
// doc.roundedRect(55, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
//   .fillOpacity(0.25)
//   .fillAndStroke("#ffffff", "#ffffff")
//   .fill();

// const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;
// doc.fontSize(10)
//   .fillColor("#ffffff")
//   .font("Helvetica-Bold")
//   .text(`Total Members: ${customers.length}`, 65, avgY + 8);

// doc.fontSize(10)
//   .fillColor("#ffffff")
//   .font("Helvetica-Bold")
//   .text(`Avg Revenue per Member: ₹${avgRevenue.toLocaleString()}`, 65, avgY + 22);

// // Repeated Customers Card (NEW)
// // const repeatCardX = 55 + (boxWidth - 30) / 2 + 6;
// // doc.roundedRect(repeatCardX, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
// //   .fillOpacity(0.25)
// //   .fillAndStroke("#ffffff", "#ffffff")
// //   .fill();

// // doc.fontSize(10)
// //   .fillColor("#ffffff")
// //   .font("Helvetica-Bold")
// //   .text(`Repeat Customers: ${repeatedCustomersCount}`, repeatCardX + 10, avgY + 8);

// // doc.fontSize(10)
// //   .fillColor("#10b981")
// //   .font("Helvetica-Bold")
// //   .text(`${customers.length > 0 ? Math.round((repeatedCustomersCount / customers.length) * 100) : 0}% Retention`, repeatCardX + 10, avgY + 22);
// // Repeated Customers Card (NEW)
// // const repeatCardX = 55 + (boxWidth - 30) / 2 + 6;
// // doc.roundedRect(repeatCardX, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
// //   .fillOpacity(0.25)
// //   .fillAndStroke("#ffffff", "#ffffff")
// //   .fill();

// // doc.fontSize(10)
// //   // .fillColor("#0c1016ff")  // ✅ DARK SLATE - highly visible
// //   .fillColor("#ffffff")
// //   .font("Helvetica-Bold")
// //   .text(`Repeat Customers: ${repeatedCustomersCount}`, repeatCardX + 10, avgY + 8);

// // doc.fontSize(10)
// //   .fillColor("#07df35ff")  // ✅ DARKER GREEN - much better visibility
// //   .font("Helvetica-Bold")
// //   .text(`${customers.length > 0 ? Math.round((repeatedCustomersCount / customers.length) * 100) : 0}% Retention`, repeatCardX + 10, avgY + 22);

// // Repeated Customers Card (NEW)
// const repeatCardX = 55 + (boxWidth - 30) / 2 + 6;
// doc.roundedRect(repeatCardX, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
//   .fillOpacity(0.25)
//   .fillAndStroke("#ffffff", "#ffffff")
//   .fill()
//   .fillOpacity(1);  // ✅ RESET OPACITY TO 100%!

// doc.fontSize(10)
//   .fillColor("#1e293b")  // Dark color
//   .font("Helvetica-Bold")
//   .text(`Repeat Customers: ${repeatedCustomersCount}`, repeatCardX + 10, avgY + 8);

// doc.fontSize(10)
//   .fillColor("#059669")  // Dark green
//   .font("Helvetica-Bold")
//   .text(`${customers.length > 0 ? Math.round((repeatedCustomersCount / customers.length) * 100) : 0}% Retention`, repeatCardX + 10, avgY + 22);


//     doc.roundedRect(55, avgY, boxWidth - 30, 38, 6)
//       .fillOpacity(0.25)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     // const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;

//     doc.fontSize(10)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Total Members: ${customers.length}`, 65, avgY + 8);

//     doc.fontSize(10)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Avg Revenue per Member: Rs ${avgRevenue.toLocaleString()}`, 65, avgY + 22);

//     doc.moveDown(4);

//     // ========== NET PROFIT CHART ==========
//     const chart1Y = doc.y;
//     doc.fontSize(14)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('NET PROFIT ANALYSIS', 40, chart1Y)
//       .moveDown(0.3);

//     doc.image(Buffer.from(netProfitChart.data), 57, doc.y, { width: 480, height: 200 });
//     doc.moveDown(12);

//     // ========== EXPENSES CHART ==========
//     doc.fontSize(14)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('EXPENSE ANALYSIS', 40, doc.y)
//       .moveDown(0.3);

//     doc.image(Buffer.from(expensesChart.data), 57, doc.y, { width: 480, height: 200 });
//     doc.moveDown(10.5);

//     // ========== REVENUE CHART (NEW PAGE) ==========
//     doc.addPage();
//     doc.fontSize(14)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('REVENUE ANALYSIS', 40, 50)
//       .moveDown(0.3);

//     doc.image(Buffer.from(revenueChart.data), 57, doc.y, { width: 480, height: 200 });
//     doc.moveDown(14);

//     // ========== CUSTOMER TABLE ==========
//     doc.fontSize(16)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text(`MESS MEMBERS (${customers.length} total)`, 40, doc.y)
//       .moveDown(0.6);

//     const mealTypes = [...new Set(
//       customers.flatMap(c => c.mealAllowances?.map(m => m.mealType) || [])
//     )];

//     const tableTop = doc.y;
//     const totalTableWidth = 515;
//     const fixedColsWidth = 90 + 90 + 70 + 70;
//     const mealTypeWidth = mealTypes.length > 0
//       ? Math.floor((totalTableWidth - fixedColsWidth) / mealTypes.length)
//       : 0;

//     const colWidths = {
//       name: 90,
//       plan: 90,
//       start: 70,
//       end: 70,
//       mealType: mealTypeWidth
//     };

//     let xPos = 40;

//     // Table Header
//     doc.roundedRect(40, tableTop, totalTableWidth, 28, 8)
//       .fillAndStroke('#f8fafc', '#e2e8f0')
//       .fill();

//     doc.fillColor('#475569')
//       .fontSize(9)
//       .font('Helvetica-Bold');

//     doc.text('Name', xPos + 5, tableTop + 10, { width: colWidths.name - 10 });
//     xPos += colWidths.name;
//     doc.text('Plan', xPos + 5, tableTop + 10, { width: colWidths.plan - 10 });
//     xPos += colWidths.plan;
//     doc.text('Start', xPos + 5, tableTop + 10, { width: colWidths.start - 10 });
//     xPos += colWidths.start;
//     doc.text('End', xPos + 5, tableTop + 10, { width: colWidths.end - 10 });
//     xPos += colWidths.end;

//     mealTypes.forEach((mealType) => {
//       doc.text(mealType.substring(0, 7), xPos + 5, tableTop + 10, {
//         width: colWidths.mealType - 10,
//         align: 'center'
//       });
//       xPos += colWidths.mealType;
//     });

//     let currentY = tableTop + 28;

//     // Table Rows
//     customers.forEach((customer, idx) => {
//       if (currentY > 720) {
//         doc.addPage();
//         currentY = 50;
//       }

//       xPos = 40;
//       const rowHeight = 26;

//       doc.rect(40, currentY, totalTableWidth, rowHeight)
//         .fillAndStroke(idx % 2 === 0 ? '#ffffff' : '#f8fafc', '#f1f5f9')
//         .fill();

//       doc.fillColor('#334155')
//         .fontSize(8)
//         .font('Helvetica');

//       doc.text(customer.name, xPos + 5, currentY + 9, {
//         width: colWidths.name - 10,
//         ellipsis: true
//       });
//       xPos += colWidths.name;

//       doc.text(customer.planName, xPos + 5, currentY + 9, {
//         width: colWidths.plan - 10,
//         ellipsis: true
//       });
//       xPos += colWidths.plan;

//       doc.text(customer.startDate, xPos + 5, currentY + 9, {
//         width: colWidths.start - 10
//       });
//       xPos += colWidths.start;

//       doc.text(customer.endDate, xPos + 5, currentY + 9, {
//         width: colWidths.end - 10
//       });
//       xPos += colWidths.end;

//       mealTypes.forEach((mealType) => {
//         const allowance = customer.mealAllowances?.find(m => m.mealType === mealType);
//         const text = allowance
//           ? `${allowance.quantity - allowance.remaining}/${allowance.quantity}`
//           : '';

//         doc.fillColor('#6366f1')
//           .font('Helvetica-Bold')
//           .text(text, xPos + 5, currentY + 9, {
//             width: colWidths.mealType - 10,
//             align: 'center'
//           });
//         xPos += colWidths.mealType;
//       });

//       currentY += rowHeight;
//     });

//     // ========== FOOTER ==========
//     const pageCount = doc.bufferedPageRange().count;
//     for (let i = 0; i < pageCount; i++) {
//       doc.switchToPage(i);
//       doc.fontSize(8)
//         .fillColor('#64748b')
//         .font('Helvetica')
//         .text(
//           `Generated on ${new Date().toLocaleDateString('en-IN')} | ${tenantName} | Page ${i + 1} of ${pageCount}`,
//           40,
//           doc.page.height - 30,
//           { align: 'center', width: 515 }
//         );
//     }

//     doc.end();

//   } catch (error) {
//     console.error('❌ Error generating PDF report:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to generate PDF report'
//     });
//   }
// };



const generateMonthlyReport = async (req, res) => {
  try {
    console.log("generateMonthlyReport API called....");
    const { month, year, monthName, totalEarning, customers } = req.body;
    const tenantId = req.user.tenantId;
    const { Payment, Bill } = req.models;

    const tenantData = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
    if (!tenantData) {
      return res.status(404).json({ success: false, message: 'Tenant not found' });
    }

    const tenantName = tenantData.tenantName;
    console.log('📍 Tenant Name:', tenantName);

    // ===== PLAN GROUPING (dynamic, adapts to any number of plans) =====
    const planGroupsMap = new Map();
    (customers || []).forEach((customer) => {
      const key = customer.planName || 'Unknown';
      if (!planGroupsMap.has(key)) {
        planGroupsMap.set(key, { name: key, users: [] });
      }
      planGroupsMap.get(key).users.push(customer);
    });
    const planGroups = Array.from(planGroupsMap.values())
      .sort((a, b) => b.users.length - a.users.length);

    // ========== FETCH 6 MONTHS DATA ==========
    const sixMonthsData = [];
    const currentDate = new Date(year, month - 1, 1);

    for (let i = 5; i >= 0; i--) {
      const targetDate = new Date(currentDate);
      targetDate.setMonth(currentDate.getMonth() - i);
      const startDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      const endDate = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);

      const payments = await Payment.find({
        tenantId: new mongoose.Types.ObjectId(tenantId),
        status: "SUCCESS",
        createdAt: { $gte: startDate, $lte: endDate }
      });
      const totalRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);

      const bills = await Bill.find({
        tenantId: new mongoose.Types.ObjectId(tenantId),
        date: { $gte: startDate, $lte: endDate }
      });
      const totalExpenses = bills.reduce((sum, bill) => sum + bill.price, 0);
      const netProfit = Math.max(0, totalRevenue - totalExpenses);

      sixMonthsData.push({
        month: targetDate.toLocaleDateString('en-US', { month: 'short' }),
        revenue: totalRevenue,
        expenses: totalExpenses,
        netProfit: netProfit
      });
    }

    console.log('📊 Six Months Data:', sixMonthsData);

    // ========== GENERATE CHART IMAGES USING QUICKCHART ==========
    const width = 480;
    const height = 200;

    const netProfitConfig = {
      type: 'bar',
      data: {
        labels: sixMonthsData.map(d => d.month),
        datasets: [{
          label: 'Net Profit',
          data: sixMonthsData.map(d => d.netProfit),
          backgroundColor: '#10b981',
          borderRadius: 6
        }]
      },
      options: {
        responsive: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: 'Net Profit (Last 6 Months)',
            font: { size: 14, weight: 'bold' },
            color: '#1e293b'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: function(value) {
                return 'Rs ' + value.toLocaleString();
              }
            }
          }
        }
      }
    };

    const expensesConfig = {
      type: 'bar',
      data: {
        labels: sixMonthsData.map(d => d.month),
        datasets: [{
          label: 'Expenses',
          data: sixMonthsData.map(d => d.expenses),
          backgroundColor: '#ef4444',
          borderRadius: 6
        }]
      },
      options: {
        responsive: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: 'Total Expenses (Last 6 Months)',
            font: { size: 14, weight: 'bold' },
            color: '#1e293b'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: function(value) {
                return 'Rs ' + value.toLocaleString();
              }
            }
          }
        }
      }
    };

    const revenueConfig = {
      type: 'bar',
      data: {
        labels: sixMonthsData.map(d => d.month),
        datasets: [{
          label: 'Revenue',
          data: sixMonthsData.map(d => d.revenue),
          backgroundColor: '#6366f1',
          borderRadius: 6
        }]
      },
      options: {
        responsive: false,
        plugins: {
          legend: { display: false },
          title: {
            display: true,
            text: 'Total Revenue (Last 6 Months)',
            font: { size: 14, weight: 'bold' },
            color: '#1e293b'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: function(value) {
                return 'Rs ' + value.toLocaleString();
              }
            }
          }
        }
      }
    };

    const quickchartUrl = 'https://quickchart.io/chart';
    const [netProfitChart, expensesChart, revenueChart] = await Promise.all([
      axios.get(quickchartUrl, {
        params: { c: JSON.stringify(netProfitConfig), width, height },
        responseType: 'arraybuffer'
      }),
      axios.get(quickchartUrl, {
        params: { c: JSON.stringify(expensesConfig), width, height },
        responseType: 'arraybuffer'
      }),
      axios.get(quickchartUrl, {
        params: { c: JSON.stringify(revenueConfig), width, height },
        responseType: 'arraybuffer'
      })
    ]);

    // ========== GET CURRENT MONTH EXPENSES ==========
    const currentMonthStart = new Date(year, month - 1, 1);
    const currentMonthEnd = new Date(year, month, 0, 23, 59, 59, 999);
    const currentMonthBills = await Bill.find({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      date: { $gte: currentMonthStart, $lte: currentMonthEnd }
    });
    const currentMonthExpenses = currentMonthBills.reduce((sum, bill) => sum + bill.price, 0);
    // Get  repeated customers for this month (only ACTIVE customers)
// Get repeated customers for this month (only ACTIVE customers)

// ===== GET REPEATED CUSTOMERS COUNT (CURRENT VS. PREVIOUS MONTH) =====
const previousMonthDate = new Date(currentMonthStart);
previousMonthDate.setMonth(previousMonthDate.getMonth() - 1);
const previousMonthStart = new Date(previousMonthDate.getFullYear(), previousMonthDate.getMonth(), 1);
const previousMonthEnd = new Date(previousMonthDate.getFullYear(), previousMonthDate.getMonth() + 1, 0, 23, 59, 59, 999);

// Aggregation to find and count repeated users across months
const repeatedCustomersAggregation = await Payment.aggregate([
  {
    // 1. Match payments in the last two months for efficiency
    $match: {
      tenantId: new mongoose.Types.ObjectId(tenantId),
      status: "SUCCESS",
      createdAt: { $gte: previousMonthStart, $lte: currentMonthEnd }
    }
  },
  {
    // 2. Use $facet to create two lists of users: one for each month
    $facet: {
      currentMonthUsers: [
        { $match: { createdAt: { $gte: currentMonthStart, $lte: currentMonthEnd } } },
        { $group: { _id: "$userId" } }
      ],
      previousMonthUsers: [
        { $match: { createdAt: { $gte: previousMonthStart, $lte: previousMonthEnd } } },
        { $group: { _id: "$userId" } }
      ]
    }
  },
  {
    // 3. Find the intersection and get the count
    $project: {
      repeatedCount: {
        $size: {
          $setIntersection: ["$currentMonthUsers._id", "$previousMonthUsers._id"]
        }
      }
    }
  }
]);

const repeatedCustomersCount = repeatedCustomersAggregation[0]?.repeatedCount || 0;
console.log('Repeated Customers (Current vs. Last Month):', repeatedCustomersCount);





    const currentMonthNetProfit = totalEarning - currentMonthExpenses;

    console.log('💰 Current Month Expenses:', currentMonthExpenses);
    console.log('💰 Current Month Net Profit:', currentMonthNetProfit);

    // ========== CREATE PDF ==========
    const doc = new PDFDocument({
      size: 'A4',
      margins: { top: 40, bottom: 40, left: 40, right: 40 },
      bufferPages: true
    });

    const chunks = [];
    doc.on('data', (chunk) => chunks.push(chunk));
    doc.on('end', () => {
      const pdfBuffer = Buffer.concat(chunks);
      const base64PDF = pdfBuffer.toString('base64');
      console.log('✅ PDF report generated successfully');
      res.json({
        success: true,
        pdfData: base64PDF,
        filename: `${tenantName.replace(/\s+/g, '_')}_Report_${month}_${year}.pdf`
      });
    });

    doc.on('error', (err) => {
      console.error('PDF generation error:', err);
      res.status(500).json({ success: false, message: 'PDF generation failed' });
    });

    // ========== HEADER SECTION ==========
    doc.fontSize(26)
      .font('Helvetica-Bold')
      .fillColor('#1e293b')
      .text(tenantName.toUpperCase(), { align: 'center' })
      .moveDown(0.3);

    doc.fontSize(14)
      .fillColor('#64748b')
      .font('Helvetica')
      .text(`Monthly Analytics Report - ${monthName} ${year}`, { align: 'center' })
      .moveDown(1.2);

    // ========== BUSINESS OVERVIEW BOX ==========
    const overviewY = doc.y;
    const boxWidth = 515;
    const boxHeight = 150;

    doc.rect(40, overviewY, boxWidth, boxHeight)
      .fillAndStroke('#6366f1', '#6366f1')
      .fill();

    doc.rect(45, overviewY + 5, boxWidth - 10, boxHeight - 10)
      .fillOpacity(0.1)
      .fillAndStroke('#ffffff', '#ffffff')
      .fill()
      .fillOpacity(1);

    doc.fontSize(15)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text('BUSINESS OVERVIEW', 55, overviewY + 12);

    const cardY = overviewY + 40;
    const cardWidth = 155;
    const cardHeight = 48;
    const cardGap = 12;

    // Card 1: Revenue
    doc.roundedRect(55, cardY, cardWidth, cardHeight, 6)
      .fillOpacity(0.2)
      .fillAndStroke('#ffffff', '#ffffff')
      .fill()
      .fillOpacity(1);

    doc.fontSize(18)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Rs ${totalEarning.toLocaleString()}`, 60, cardY + 8, {
        width: cardWidth - 10,
        align: 'center'
      });

    doc.fontSize(9)
      .fillColor('#e0e7ff')
      .font('Helvetica')
      .text('REVENUE', 60, cardY + 32, {
        width: cardWidth - 10,
        align: 'center'
      });

    // Card 2: Expenses
    const expenseCardX = 55 + cardWidth + cardGap;
    doc.roundedRect(expenseCardX, cardY, cardWidth, cardHeight, 6)
      .fillOpacity(0.2)
      .fillAndStroke('#ffffff', '#ffffff')
      .fill()
      .fillOpacity(1);

    doc.fontSize(18)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Rs ${currentMonthExpenses.toLocaleString()}`, expenseCardX + 5, cardY + 8, {
        width: cardWidth - 10,
        align: 'center'
      });

    doc.fontSize(9)
      .fillColor('#e0e7ff')
      .font('Helvetica')
      .text('EXPENSES', expenseCardX + 5, cardY + 32, {
        width: cardWidth - 10,
        align: 'center'
      });

    // Card 3: Net Profit
    const profitCardX = expenseCardX + cardWidth + cardGap;
    doc.roundedRect(profitCardX, cardY, cardWidth, cardHeight, 6)
      .fillOpacity(0.2)
      .fillAndStroke('#ffffff', '#ffffff')
      .fill()
      .fillOpacity(1);

    doc.fontSize(18)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Rs ${currentMonthNetProfit.toLocaleString()}`, profitCardX + 5, cardY + 8, {
        width: cardWidth - 10,
        align: 'center'
      });

    doc.fontSize(9)
      .fillColor('#e0e7ff')
      .font('Helvetica')
      .text('NET PROFIT', profitCardX + 5, cardY + 32, {
        width: cardWidth - 10,
        align: 'center'
      });

    // Members & Avg Revenue Row
    // const avgY = cardY + cardHeight + 12;

    
    // Members & Avg Revenue Row
const avgY = cardY + cardHeight + 12;
doc.roundedRect(55, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
  .fillOpacity(0.25)
  .fillAndStroke("#ffffff", "#ffffff")
  .fill();

const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;
doc.fontSize(10)
  .fillColor("#ffffff")
  .font("Helvetica-Bold")
  .text(`Total Members: ${customers.length}`, 65, avgY + 8);

doc.fontSize(10)
  .fillColor("#ffffff")
  .font("Helvetica-Bold")
  .text(`Avg Revenue per Member: ₹${avgRevenue.toLocaleString()}`, 65, avgY + 22);

// Repeated Customers Card (NEW)
// const repeatCardX = 55 + (boxWidth - 30) / 2 + 6;
// doc.roundedRect(repeatCardX, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
//   .fillOpacity(0.25)
//   .fillAndStroke("#ffffff", "#ffffff")
//   .fill();

// doc.fontSize(10)
//   .fillColor("#ffffff")
//   .font("Helvetica-Bold")
//   .text(`Repeat Customers: ${repeatedCustomersCount}`, repeatCardX + 10, avgY + 8);

// doc.fontSize(10)
//   .fillColor("#10b981")
//   .font("Helvetica-Bold")
//   .text(`${customers.length > 0 ? Math.round((repeatedCustomersCount / customers.length) * 100) : 0}% Retention`, repeatCardX + 10, avgY + 22);
// Repeated Customers Card (NEW)
// const repeatCardX = 55 + (boxWidth - 30) / 2 + 6;
// doc.roundedRect(repeatCardX, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
//   .fillOpacity(0.25)
//   .fillAndStroke("#ffffff", "#ffffff")
//   .fill();

// doc.fontSize(10)
//   // .fillColor("#0c1016ff")  // ✅ DARK SLATE - highly visible
//   .fillColor("#ffffff")
//   .font("Helvetica-Bold")
//   .text(`Repeat Customers: ${repeatedCustomersCount}`, repeatCardX + 10, avgY + 8);

// doc.fontSize(10)
//   .fillColor("#07df35ff")  // ✅ DARKER GREEN - much better visibility
//   .font("Helvetica-Bold")
//   .text(`${customers.length > 0 ? Math.round((repeatedCustomersCount / customers.length) * 100) : 0}% Retention`, repeatCardX + 10, avgY + 22);

// Repeated Customers Card (NEW)
const repeatCardX = 55 + (boxWidth - 30) / 2 + 6;
doc.roundedRect(repeatCardX, avgY, (boxWidth - 30) / 2 - 6, 38, 6)
  .fillOpacity(0.25)
  .fillAndStroke("#ffffff", "#ffffff")
  .fill()
  .fillOpacity(1);  // ✅ RESET OPACITY TO 100%!

doc.fontSize(10)
  .fillColor("#1e293b")  // Dark color
  .font("Helvetica-Bold")
  .text(`Repeat Customers: ${repeatedCustomersCount}`, repeatCardX + 10, avgY + 8);

doc.fontSize(10)
  .fillColor("#059669")  // Dark green
  .font("Helvetica-Bold")
  .text(`${customers.length > 0 ? Math.round((repeatedCustomersCount / customers.length) * 100) : 0}% Retention`, repeatCardX + 10, avgY + 22);


    doc.roundedRect(55, avgY, boxWidth - 30, 38, 6)
      .fillOpacity(0.25)
      .fillAndStroke('#ffffff', '#ffffff')
      .fill()
      .fillOpacity(1);

    // const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;

    doc.fontSize(10)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Total Members: ${customers.length}`, 65, avgY + 8);

    doc.fontSize(10)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Avg Revenue per Member: Rs ${avgRevenue.toLocaleString()}`, 65, avgY + 22);

    // ===== PLAN DISTRIBUTION (responsive grid) =====
    doc.moveDown(2);
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('PLAN DISTRIBUTION', 40, doc.y)
      .moveDown(0.5);

    const gridStartX = 45;
    let gridY = doc.y + 4;
    const gridCardWidth = 160;
    const gridCardHeight = 56;
    const gridGapX = 12;
    const gridGapY = 10;
    const maxCardsPerRow = 3; // auto-wrap when exceeded

    planGroups.forEach((group, index) => {
      const row = Math.floor(index / maxCardsPerRow);
      const col = index % maxCardsPerRow;
      const x = gridStartX + col * (gridCardWidth + gridGapX);
      const y = gridY + row * (gridCardHeight + gridGapY);

      // If near page bottom, wrap to next page
      if (y + gridCardHeight > (doc.page.height - 100)) {
        doc.addPage();
        gridY = 50; // reset grid start Y on new page
      }

      const totalMembers = customers.length || 0;
      const count = group.users.length;
      const percent = totalMembers > 0 ? Math.round((count / totalMembers) * 100) : 0;

      doc.roundedRect(x, y, gridCardWidth, gridCardHeight, 8)
        .fillAndStroke('#f8fafc', '#e2e8f0')
        .fill();

      doc.fillColor('#334155').font('Helvetica-Bold').fontSize(11)
        .text(group.name, x + 10, y + 10, { width: gridCardWidth - 20, ellipsis: true });
      doc.fillColor('#6366f1').font('Helvetica-Bold').fontSize(16)
        .text(String(count), x + 10, y + 28, { width: 60, align: 'left' });
      doc.fillColor('#64748b').font('Helvetica').fontSize(9)
        .text(`${percent}% of members`, x + 70, y + 34, { width: gridCardWidth - 80, align: 'left' });
    });

    doc.moveDown(2);

    // ========== NET PROFIT CHART ==========
    const chart1Y = doc.y;
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('NET PROFIT ANALYSIS', 40, chart1Y)
      .moveDown(0.3);

    doc.image(Buffer.from(netProfitChart.data), 57, doc.y, { width: 480, height: 200 });
    doc.moveDown(12);

    // ========== EXPENSES CHART ==========
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('EXPENSE ANALYSIS', 40, doc.y)
      .moveDown(0.3);

    doc.image(Buffer.from(expensesChart.data), 57, doc.y, { width: 480, height: 200 });
    doc.moveDown(10.5);

    // ========== REVENUE CHART (NEW PAGE) ==========
    doc.addPage();
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('REVENUE ANALYSIS', 40, 50)
      .moveDown(0.3);

    doc.image(Buffer.from(revenueChart.data), 57, doc.y, { width: 480, height: 200 });
    doc.moveDown(14);

    // ========== CUSTOMER TABLE ==========
    doc.fontSize(16)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text(`MESS MEMBERS (${customers.length} total)`, 40, doc.y)
      .moveDown(0.6);

    const mealTypes = [...new Set(
      customers.flatMap(c => c.mealAllowances?.map(m => m.mealType) || [])
    )];

    const tableTop = doc.y;
    const totalTableWidth = 515;
    const fixedColsWidth = 90 + 90 + 70 + 70;
    const mealTypeWidth = mealTypes.length > 0
      ? Math.floor((totalTableWidth - fixedColsWidth) / mealTypes.length)
      : 0;

    const colWidths = {
      name: 90,
      plan: 90,
      start: 70,
      end: 70,
      mealType: mealTypeWidth
    };

    let xPos = 40;

    // Table Header
    doc.roundedRect(40, tableTop, totalTableWidth, 28, 8)
      .fillAndStroke('#f8fafc', '#e2e8f0')
      .fill();

    doc.fillColor('#475569')
      .fontSize(9)
      .font('Helvetica-Bold');

    doc.text('Name', xPos + 5, tableTop + 10, { width: colWidths.name - 10 });
    xPos += colWidths.name;
    doc.text('Plan', xPos + 5, tableTop + 10, { width: colWidths.plan - 10 });
    xPos += colWidths.plan;
    doc.text('Start', xPos + 5, tableTop + 10, { width: colWidths.start - 10 });
    xPos += colWidths.start;
    doc.text('End', xPos + 5, tableTop + 10, { width: colWidths.end - 10 });
    xPos += colWidths.end;

    mealTypes.forEach((mealType) => {
      doc.text(mealType.substring(0, 7), xPos + 5, tableTop + 10, {
        width: colWidths.mealType - 10,
        align: 'center'
      });
      xPos += colWidths.mealType;
    });

    let currentY = tableTop + 28;

    // Table Rows
    customers.forEach((customer, idx) => {
      if (currentY > 720) {
        doc.addPage();
        currentY = 50;
      }

      xPos = 40;
      const rowHeight = 26;

      doc.rect(40, currentY, totalTableWidth, rowHeight)
        .fillAndStroke(idx % 2 === 0 ? '#ffffff' : '#f8fafc', '#f1f5f9')
        .fill();

      doc.fillColor('#334155')
        .fontSize(8)
        .font('Helvetica');

      doc.text(customer.name, xPos + 5, currentY + 9, {
        width: colWidths.name - 10,
        ellipsis: true
      });
      xPos += colWidths.name;

      doc.text(customer.planName, xPos + 5, currentY + 9, {
        width: colWidths.plan - 10,
        ellipsis: true
      });
      xPos += colWidths.plan;

      doc.text(customer.startDate, xPos + 5, currentY + 9, {
        width: colWidths.start - 10
      });
      xPos += colWidths.start;

      doc.text(customer.endDate, xPos + 5, currentY + 9, {
        width: colWidths.end - 10
      });
      xPos += colWidths.end;

      mealTypes.forEach((mealType) => {
        const allowance = customer.mealAllowances?.find(m => m.mealType === mealType);
        const text = allowance
          ? `${allowance.quantity - allowance.remaining}/${allowance.quantity}`
          : '';

        doc.fillColor('#6366f1')
          .font('Helvetica-Bold')
          .text(text, xPos + 5, currentY + 9, {
            width: colWidths.mealType - 10,
            align: 'center'
          });
        xPos += colWidths.mealType;
      });

      currentY += rowHeight;
    });

    // ========== FOOTER ==========
    const pageCount = doc.bufferedPageRange().count;
    for (let i = 0; i < pageCount; i++) {
      doc.switchToPage(i);
      doc.fontSize(8)
        .fillColor('#64748b')
        .font('Helvetica')
        .text(
          `Generated on ${new Date().toLocaleDateString('en-IN')} | ${tenantName} | Page ${i + 1} of ${pageCount}`,
          40,
          doc.page.height - 30,
          { align: 'center', width: 515 }
        );
    }

    doc.end();

  } catch (error) {
    console.error('❌ Error generating PDF report:', error);
    return res.status(500).json({
      success: false,
      message: 'Failed to generate PDF report'
    });
  }
};
module.exports = { generateMonthlyReport };



// module.exports = { generateMonthlyReport };
