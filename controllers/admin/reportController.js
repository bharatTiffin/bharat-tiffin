// const PDFDocument = require('pdfkit');
// const mongoose = require('mongoose');
// const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
// const Tenant = require('../../models/superAdmin/Tenants');

// const generateMonthlyReport = async (req, res) => {
//   try {
//     console.log("generateMonthlyReport API called....");
//     console.log("req.body: ", req.body);
//     console.log("req.user.tenantId: ", req.user.tenantId);

//     const { month, year, monthName, totalEarning, customers } = req.body;
//     const tenantId = req.user.tenantId;
//     const { Payment, Bill } = req.models;

//     // ========== FETCH TENANT NAME ==========
//     const tenantData = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
//     if (!tenantData) {
//       return res.status(404).json({
//         success: false,
//         message: 'Tenant not found'
//       });
//     }

//     const tenantName = tenantData.tenantName;
//     console.log('📍 Tenant Name:', tenantName);

//     // ========== FETCH 6 MONTHS DATA (REVENUE, EXPENSES, NET PROFIT) ==========
//     const sixMonthsData = [];
//     const currentDate = new Date(year, month - 1, 1);

//     for (let i = 5; i >= 0; i--) {
//       const targetDate = new Date(currentDate);
//       targetDate.setMonth(currentDate.getMonth() - i);

//       const startDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
//       const endDate = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);

//       // Fetch Revenue
//       const payments = await Payment.find({
//         tenantId: new mongoose.Types.ObjectId(tenantId),
//         status: "SUCCESS",
//         createdAt: { $gte: startDate, $lte: endDate }
//       });
//       const totalRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);

//       // Fetch Expenses
//       const bills = await Bill.find({
//         tenantId: new mongoose.Types.ObjectId(tenantId),
//         date: { $gte: startDate, $lte: endDate }
//       });
//       const totalExpenses = bills.reduce((sum, bill) => sum + bill.price, 0);

//       // Calculate Net Profit
//       const netProfit = totalRevenue - totalExpenses;

//       sixMonthsData.push({
//         month: targetDate.toLocaleDateString('en-US', { month: 'short' }),
//         revenue: totalRevenue,
//         expenses: totalExpenses,
//         netProfit: netProfit
//       });
//     }

//     console.log('📊 Six Months Data:', sixMonthsData);

//     // ========== GENERATE 3 CHART IMAGES ==========
//     const width = 500;
//     const height = 220;
//     const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });

//     // Chart 1: Net Profit (Green if positive, Red if negative)
//     const netProfitConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Net Profit',
//           data: sixMonthsData.map(d => d.netProfit),
//           backgroundColor: sixMonthsData.map(d => d.netProfit >= 0 ? '#10b981' : '#ef4444'),
//           borderRadius: 6,
//           borderSkipped: false,
//         }]
//       },
//       options: {
//         responsive: false,
//         plugins: {
//           legend: { display: false },
//           title: {
//             display: true,
//             text: 'Net Profit (Last 6 Months)',
//             font: { size: 16, weight: 'bold' },
//             color: '#1e293b'
//           }
//         },
//         scales: {
//           y: {
//             beginAtZero: true,
//             ticks: {
//               callback: function(value) {
//                 return '₹' + value.toLocaleString();
//               }
//             }
//           }
//         }
//       }
//     };
//     const netProfitChart = await chartJSNodeCanvas.renderToBuffer(netProfitConfig);

//     // Chart 2: Total Expenses (Red)
//     const expensesConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Expenses',
//           data: sixMonthsData.map(d => d.expenses),
//           backgroundColor: '#ef4444',
//           borderRadius: 6,
//           borderSkipped: false,
//         }]
//       },
//       options: {
//         responsive: false,
//         plugins: {
//           legend: { display: false },
//           title: {
//             display: true,
//             text: 'Total Expenses (Last 6 Months)',
//             font: { size: 16, weight: 'bold' },
//             color: '#1e293b'
//           }
//         },
//         scales: {
//           y: {
//             beginAtZero: true,
//             ticks: {
//               callback: function(value) {
//                 return '₹' + value.toLocaleString();
//               }
//             }
//           }
//         }
//       }
//     };
//     const expensesChart = await chartJSNodeCanvas.renderToBuffer(expensesConfig);

//     // Chart 3: Total Revenue (Blue)
//     const revenueConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Revenue',
//           data: sixMonthsData.map(d => d.revenue),
//           backgroundColor: '#6366f1',
//           borderRadius: 6,
//           borderSkipped: false,
//         }]
//       },
//       options: {
//         responsive: false,
//         plugins: {
//           legend: { display: false },
//           title: {
//             display: true,
//             text: 'Total Revenue (Last 6 Months)',
//             font: { size: 16, weight: 'bold' },
//             color: '#1e293b'
//           }
//         },
//         scales: {
//           y: {
//             beginAtZero: true,
//             ticks: {
//               callback: function(value) {
//                 return '₹' + value.toLocaleString();
//               }
//             }
//           }
//         }
//       }
//     };
//     const revenueChart = await chartJSNodeCanvas.renderToBuffer(revenueConfig);

//     // ========== GET CURRENT MONTH EXPENSES ==========
//     const currentMonthStart = new Date(year, month - 1, 1);
//     const currentMonthEnd = new Date(year, month, 0, 23, 59, 59, 999);
    
//     const currentMonthBills = await Bill.find({
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       date: { $gte: currentMonthStart, $lte: currentMonthEnd }
//     });
//     const currentMonthExpenses = currentMonthBills.reduce((sum, bill) => sum + bill.price, 0);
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
//       res.status(500).json({
//         success: false,
//         message: 'PDF generation failed'
//       });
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
//       .moveDown(1.5);

//     // ========== BUSINESS OVERVIEW BOX (UPDATED WITH 3 CARDS) ==========
//     const overviewY = doc.y;
//     const boxWidth = 515;
//     const boxHeight = 160;

//     doc.rect(40, overviewY, boxWidth, boxHeight)
//       .fillAndStroke('#6366f1', '#6366f1')
//       .fill();

//     doc.rect(45, overviewY + 5, boxWidth - 10, boxHeight - 10)
//       .fillOpacity(0.1)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(16)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text('BUSINESS OVERVIEW', 55, overviewY + 15);

//     const cardY = overviewY + 45;
//     const cardWidth = 160;
//     const cardHeight = 50;
//     const cardGap = 15;

//     // Card 1: Revenue
//     doc.roundedRect(55, cardY, cardWidth, cardHeight, 6)
//       .fillOpacity(0.2)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(20)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`₹${totalEarning.toLocaleString()}`, 65, cardY + 8, {
//         width: cardWidth - 20,
//         align: 'center'
//       });

//     doc.fontSize(10)
//       .fillColor('#e0e7ff')
//       .font('Helvetica')
//       .text('REVENUE', 65, cardY + 33, {
//         width: cardWidth - 20,
//         align: 'center'
//       });

//     // Card 2: Expenses
//     const expenseCardX = 55 + cardWidth + cardGap;
//     doc.roundedRect(expenseCardX, cardY, cardWidth, cardHeight, 6)
//       .fillOpacity(0.2)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(20)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`₹${currentMonthExpenses.toLocaleString()}`, expenseCardX + 10, cardY + 8, {
//         width: cardWidth - 20,
//         align: 'center'
//       });

//     doc.fontSize(10)
//       .fillColor('#e0e7ff')
//       .font('Helvetica')
//       .text('EXPENSES', expenseCardX + 10, cardY + 33, {
//         width: cardWidth - 20,
//         align: 'center'
//       });

//     // Card 3: Net Profit
//     const profitCardX = expenseCardX + cardWidth + cardGap;
//     doc.roundedRect(profitCardX, cardY, cardWidth, cardHeight, 6)
//       .fillOpacity(0.2)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     doc.fontSize(20)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`₹${currentMonthNetProfit.toLocaleString()}`, profitCardX + 10, cardY + 8, {
//         width: cardWidth - 20,
//         align: 'center'
//       });

//     doc.fontSize(10)
//       .fillColor('#e0e7ff')
//       .font('Helvetica')
//       .text('NET PROFIT', profitCardX + 10, cardY + 33, {
//         width: cardWidth - 20,
//         align: 'center'
//       });

//     // Members & Avg Revenue Row
//     const avgY = cardY + cardHeight + 15;
//     doc.roundedRect(55, avgY, boxWidth - 30, 40, 6)
//       .fillOpacity(0.25)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;

//     doc.fontSize(11)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Members: ${customers.length}`, 65, avgY + 8);

//     doc.fontSize(11)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Avg Revenue/Member: ₹${avgRevenue.toLocaleString()}`, 65, avgY + 24);

//     doc.moveDown(5);

//     // ========== CHARTS SECTION (3 GRAPHS) ==========
//     const chartStartY = doc.y;

//     // Net Profit Chart
//     doc.fontSize(16)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('NET PROFIT ANALYSIS', 40, chartStartY)
//       .moveDown(0.5);
    
//     doc.image(netProfitChart, 57, doc.y, { width: 480, height: 220 });
//     doc.moveDown(12);

//     // Expenses Chart
//     doc.fontSize(16)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('EXPENSE ANALYSIS', 40, doc.y)
//       .moveDown(0.5);
    
//     doc.image(expensesChart, 57, doc.y, { width: 480, height: 220 });
    
//     // Check if we need a new page
//     if (doc.y > 600) {
//       doc.addPage();
//     } else {
//       doc.moveDown(12);
//     }

//     // Revenue Chart
//     doc.fontSize(16)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('REVENUE ANALYSIS', 40, doc.y)
//       .moveDown(0.5);
    
//     doc.image(revenueChart, 57, doc.y, { width: 480, height: 220 });
//     doc.moveDown(12);

//     // ========== CUSTOMER TABLE (NEW PAGE) ==========
//     doc.addPage();

//     doc.fontSize(18)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text(`MESS MEMBERS (${customers.length} total)`, 40, 50)
//       .moveDown(0.8);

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
//     doc.roundedRect(40, tableTop, totalTableWidth, 30, 8)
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

//     let currentY = tableTop + 30;

//     // Table Rows
//     customers.forEach((customer, idx) => {
//       if (currentY > 720) {
//         doc.addPage();
//         currentY = 50;
//       }

//       xPos = 40;
//       const rowHeight = 28;

//       doc.rect(40, currentY, totalTableWidth, rowHeight)
//         .fillAndStroke(idx % 2 === 0 ? '#ffffff' : '#f8fafc', '#f1f5f9')
//         .fill();

//       doc.fillColor('#334155')
//         .fontSize(8)
//         .font('Helvetica');

//       doc.text(customer.name, xPos + 5, currentY + 10, {
//         width: colWidths.name - 10,
//         ellipsis: true
//       });
//       xPos += colWidths.name;

//       doc.text(customer.planName, xPos + 5, currentY + 10, {
//         width: colWidths.plan - 10,
//         ellipsis: true
//       });
//       xPos += colWidths.plan;

//       doc.text(customer.startDate, xPos + 5, currentY + 10, {
//         width: colWidths.start - 10
//       });
//       xPos += colWidths.start;

//       doc.text(customer.endDate, xPos + 5, currentY + 10, {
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
//           .text(text, xPos + 5, currentY + 10, {
//             width: colWidths.mealType - 10,
//             align: 'center'
//           });
//         xPos += colWidths.mealType;
//       });

//       currentY += rowHeight;
//     });

//     // ========== FOOTER ==========
//     doc.fontSize(9)
//       .fillColor('#64748b')
//       .font('Helvetica')
//       .text(
//         `Generated on ${new Date().toLocaleDateString('en-IN')} | ${tenantName}`,
//         40,
//         doc.page.height - 50,
//         { align: 'center', width: 515 }
//       );

//     doc.end();

//   } catch (error) {
//     console.error('❌ Error generating PDF report:', error);
//     return res.status(500).json({
//       success: false,
//       message: 'Failed to generate PDF report'
//     });
//   }
// };

// module.exports = { generateMonthlyReport };


// const PDFDocument = require('pdfkit');
// const mongoose = require('mongoose');
// const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
// const Tenant = require('../../models/superAdmin/Tenants');

// const generateMonthlyReport = async (req, res) => {
//   try {
//     console.log("generateMonthlyReport API called....");
//     console.log("req.body: ", req.body);
//     console.log("req.user.tenantId: ", req.user.tenantId);

//     const { month, year, monthName, totalEarning, customers } = req.body;
//     const tenantId = req.user.tenantId;
//     const { Payment, Bill } = req.models;

//     // ========== FETCH TENANT NAME ==========
//     const tenantData = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
//     if (!tenantData) {
//       return res.status(404).json({
//         success: false,
//         message: 'Tenant not found'
//       });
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

//       // Fetch Revenue
//       const payments = await Payment.find({
//         tenantId: new mongoose.Types.ObjectId(tenantId),
//         status: "SUCCESS",
//         createdAt: { $gte: startDate, $lte: endDate }
//       });
//       const totalRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);

//       // Fetch Expenses
//       const bills = await Bill.find({
//         tenantId: new mongoose.Types.ObjectId(tenantId),
//         date: { $gte: startDate, $lte: endDate }
//       });
//       const totalExpenses = bills.reduce((sum, bill) => sum + bill.price, 0);

//       // Calculate Net Profit (always positive or zero for simplicity)
//       const netProfit = Math.max(0, totalRevenue - totalExpenses);

//       sixMonthsData.push({
//         month: targetDate.toLocaleDateString('en-US', { month: 'short' }),
//         revenue: totalRevenue,
//         expenses: totalExpenses,
//         netProfit: netProfit
//       });
//     }

//     console.log('📊 Six Months Data:', sixMonthsData);

//     // ========== GENERATE 3 CHART IMAGES ==========
//     const width = 480;
//     const height = 200;
//     const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });

//     // Chart 1: Net Profit (Simple - Green bars only)
//     const netProfitConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Net Profit',
//           data: sixMonthsData.map(d => d.netProfit),
//           backgroundColor: '#10b981',
//           borderRadius: 6,
//           borderSkipped: false,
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
//     const netProfitChart = await chartJSNodeCanvas.renderToBuffer(netProfitConfig);

//     // Chart 2: Total Expenses (Red)
//     const expensesConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Expenses',
//           data: sixMonthsData.map(d => d.expenses),
//           backgroundColor: '#ef4444',
//           borderRadius: 6,
//           borderSkipped: false,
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
//     const expensesChart = await chartJSNodeCanvas.renderToBuffer(expensesConfig);

//     // Chart 3: Total Revenue (Blue)
//     const revenueConfig = {
//       type: 'bar',
//       data: {
//         labels: sixMonthsData.map(d => d.month),
//         datasets: [{
//           label: 'Revenue',
//           data: sixMonthsData.map(d => d.revenue),
//           backgroundColor: '#6366f1',
//           borderRadius: 6,
//           borderSkipped: false,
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
//     const revenueChart = await chartJSNodeCanvas.renderToBuffer(revenueConfig);

//     // ========== GET CURRENT MONTH EXPENSES ==========
//     const currentMonthStart = new Date(year, month - 1, 1);
//     const currentMonthEnd = new Date(year, month, 0, 23, 59, 59, 999);
    
//     const currentMonthBills = await Bill.find({
//       tenantId: new mongoose.Types.ObjectId(tenantId),
//       date: { $gte: currentMonthStart, $lte: currentMonthEnd }
//     });
//     const currentMonthExpenses = currentMonthBills.reduce((sum, bill) => sum + bill.price, 0);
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
//       res.status(500).json({
//         success: false,
//         message: 'PDF generation failed'
//       });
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
//     const avgY = cardY + cardHeight + 12;
//     doc.roundedRect(55, avgY, boxWidth - 30, 38, 6)
//       .fillOpacity(0.25)
//       .fillAndStroke('#ffffff', '#ffffff')
//       .fill()
//       .fillOpacity(1);

//     const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;

//     doc.fontSize(10)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Total Members: ${customers.length}`, 65, avgY + 8);

//     doc.fontSize(10)
//       .fillColor('#ffffff')
//       .font('Helvetica-Bold')
//       .text(`Avg Revenue per Member: Rs ${avgRevenue.toLocaleString()}`, 65, avgY + 22);

//     doc.moveDown(4);

//     // ========== NET PROFIT CHART WITH DATA ==========
//     const chart1Y = doc.y;
//     doc.fontSize(14)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('NET PROFIT ANALYSIS', 40, chart1Y)
//       .moveDown(0.3);
    
//     doc.image(netProfitChart, 57, doc.y, { width: 480, height: 200 });
//     doc.moveDown(10.5);

//     // Month-by-month Net Profit data
//     doc.fontSize(9)
//       .fillColor('#475569')
//       .font('Helvetica');
    
//     let dataText = '';
//     sixMonthsData.forEach((data, idx) => {
//       dataText += `${data.month}: Rs ${data.netProfit.toLocaleString()}`;
//       if (idx < sixMonthsData.length - 1) dataText += '  |  ';
//     });
//     doc.text(dataText, 40, doc.y, { align: 'center', width: 515 });
//     doc.moveDown(1.5);

//     // ========== EXPENSES CHART WITH DATA ==========
//     doc.fontSize(14)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('EXPENSE ANALYSIS', 40, doc.y)
//       .moveDown(0.3);
    
//     doc.image(expensesChart, 57, doc.y, { width: 480, height: 200 });
//     doc.moveDown(10.5);

//     // Month-by-month Expenses data
//     doc.fontSize(9)
//       .fillColor('#475569')
//       .font('Helvetica');
    
//     dataText = '';
//     sixMonthsData.forEach((data, idx) => {
//       dataText += `${data.month}: Rs ${data.expenses.toLocaleString()}`;
//       if (idx < sixMonthsData.length - 1) dataText += '  |  ';
//     });
//     doc.text(dataText, 40, doc.y, { align: 'center', width: 515 });
//     doc.moveDown(2);

//     // ========== REVENUE CHART WITH DATA (NEW PAGE) ==========
//     doc.addPage();
    
//     doc.fontSize(14)
//       .fillColor('#1e293b')
//       .font('Helvetica-Bold')
//       .text('REVENUE ANALYSIS', 40, 50)
//       .moveDown(0.3);
    
//     doc.image(revenueChart, 57, doc.y, { width: 480, height: 200 });
//     doc.moveDown(10.5);

//     // Month-by-month Revenue data
//     doc.fontSize(9)
//       .fillColor('#475569')
//       .font('Helvetica');
    
//     dataText = '';
//     sixMonthsData.forEach((data, idx) => {
//       dataText += `${data.month}: Rs ${data.revenue.toLocaleString()}`;
//       if (idx < sixMonthsData.length - 1) dataText += '  |  ';
//     });
//     doc.text(dataText, 40, doc.y, { align: 'center', width: 515 });
//     doc.moveDown(2);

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

// module.exports = { generateMonthlyReport };


const PDFDocument = require('pdfkit');
const mongoose = require('mongoose');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
const Tenant = require('../../models/superAdmin/Tenants');

const generateMonthlyReport = async (req, res) => {
  try {
    console.log("generateMonthlyReport API called....");
    console.log("req.body: ", req.body);
    console.log("req.user.tenantId: ", req.user.tenantId);

    const { month, year, monthName, totalEarning, customers } = req.body;
    const tenantId = req.user.tenantId;
    const { Payment, Bill } = req.models;

    // ========== FETCH TENANT NAME ==========
    const tenantData = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
    if (!tenantData) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }

    const tenantName = tenantData.tenantName;
    console.log('📍 Tenant Name:', tenantName);

    // ========== FETCH 6 MONTHS DATA ==========
    const sixMonthsData = [];
    const currentDate = new Date(year, month - 1, 1);

    for (let i = 5; i >= 0; i--) {
      const targetDate = new Date(currentDate);
      targetDate.setMonth(currentDate.getMonth() - i);

      const startDate = new Date(targetDate.getFullYear(), targetDate.getMonth(), 1);
      const endDate = new Date(targetDate.getFullYear(), targetDate.getMonth() + 1, 0, 23, 59, 59, 999);

      // Fetch Revenue
      const payments = await Payment.find({
        tenantId: new mongoose.Types.ObjectId(tenantId),
        status: "SUCCESS",
        createdAt: { $gte: startDate, $lte: endDate }
      });
      const totalRevenue = payments.reduce((sum, payment) => sum + payment.amount, 0);

      // Fetch Expenses
      const bills = await Bill.find({
        tenantId: new mongoose.Types.ObjectId(tenantId),
        date: { $gte: startDate, $lte: endDate }
      });
      const totalExpenses = bills.reduce((sum, bill) => sum + bill.price, 0);

      // Calculate Net Profit (always positive or zero for simplicity)
      const netProfit = Math.max(0, totalRevenue - totalExpenses);

      sixMonthsData.push({
        month: targetDate.toLocaleDateString('en-US', { month: 'short' }),
        revenue: totalRevenue,
        expenses: totalExpenses,
        netProfit: netProfit
      });
    }

    console.log('📊 Six Months Data:', sixMonthsData);

    // ========== GENERATE 3 CHART IMAGES ==========
    const width = 480;
    const height = 200;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });

    // Chart 1: Net Profit (Simple - Green bars only)
    const netProfitConfig = {
      type: 'bar',
      data: {
        labels: sixMonthsData.map(d => d.month),
        datasets: [{
          label: 'Net Profit',
          data: sixMonthsData.map(d => d.netProfit),
          backgroundColor: '#10b981',
          borderRadius: 6,
          borderSkipped: false,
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
    const netProfitChart = await chartJSNodeCanvas.renderToBuffer(netProfitConfig);

    // Chart 2: Total Expenses (Red)
    const expensesConfig = {
      type: 'bar',
      data: {
        labels: sixMonthsData.map(d => d.month),
        datasets: [{
          label: 'Expenses',
          data: sixMonthsData.map(d => d.expenses),
          backgroundColor: '#ef4444',
          borderRadius: 6,
          borderSkipped: false,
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
    const expensesChart = await chartJSNodeCanvas.renderToBuffer(expensesConfig);

    // Chart 3: Total Revenue (Blue)
    const revenueConfig = {
      type: 'bar',
      data: {
        labels: sixMonthsData.map(d => d.month),
        datasets: [{
          label: 'Revenue',
          data: sixMonthsData.map(d => d.revenue),
          backgroundColor: '#6366f1',
          borderRadius: 6,
          borderSkipped: false,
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
    const revenueChart = await chartJSNodeCanvas.renderToBuffer(revenueConfig);

    // ========== GET CURRENT MONTH EXPENSES ==========
    const currentMonthStart = new Date(year, month - 1, 1);
    const currentMonthEnd = new Date(year, month, 0, 23, 59, 59, 999);
    
    const currentMonthBills = await Bill.find({
      tenantId: new mongoose.Types.ObjectId(tenantId),
      date: { $gte: currentMonthStart, $lte: currentMonthEnd }
    });
    const currentMonthExpenses = currentMonthBills.reduce((sum, bill) => sum + bill.price, 0);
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
      res.status(500).json({
        success: false,
        message: 'PDF generation failed'
      });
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
    const avgY = cardY + cardHeight + 12;
    doc.roundedRect(55, avgY, boxWidth - 30, 38, 6)
      .fillOpacity(0.25)
      .fillAndStroke('#ffffff', '#ffffff')
      .fill()
      .fillOpacity(1);

    const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;

    doc.fontSize(10)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Total Members: ${customers.length}`, 65, avgY + 8);

    doc.fontSize(10)
      .fillColor('#ffffff')
      .font('Helvetica-Bold')
      .text(`Avg Revenue per Member: Rs ${avgRevenue.toLocaleString()}`, 65, avgY + 22);

    doc.moveDown(4);

    // ========== NET PROFIT CHART WITH DATA ==========
    const chart1Y = doc.y;
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('NET PROFIT ANALYSIS', 40, chart1Y)
      .moveDown(0.3);
    
    doc.image(netProfitChart, 57, doc.y, { width: 480, height: 200 });
    doc.moveDown(12);

    // Month-by-month Net Profit data
    // doc.fontSize(9)
    //   .fillColor('#475569')
    //   .font('Helvetica');
    
    // let dataText = '';
    // sixMonthsData.forEach((data, idx) => {
    //   dataText += `${data.month}: Rs ${data.netProfit.toLocaleString()}`;
    //   if (idx < sixMonthsData.length - 1) dataText += '  |  ';
    // });
    // doc.text(dataText, 40, doc.y, { align: 'center', width: 515 });
    // doc.moveDown(1.5);

    // ========== EXPENSES CHART WITH DATA ==========
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('EXPENSE ANALYSIS', 40, doc.y)
      .moveDown(0.3);
    
    doc.image(expensesChart, 57, doc.y, { width: 480, height: 200 });
    doc.moveDown(10.5);

    // Month-by-month Expenses data
    // doc.fontSize(9)
    //   .fillColor('#475569')
    //   .font('Helvetica');
    
    // dataText = '';
    // sixMonthsData.forEach((data, idx) => {
    //   dataText += `${data.month}: Rs ${data.expenses.toLocaleString()}`;
    //   if (idx < sixMonthsData.length - 1) dataText += '  |  ';
    // });
    // doc.text(dataText, 40, doc.y, { align: 'center', width: 515 });
    // doc.moveDown(2);

    // ========== REVENUE CHART WITH DATA (NEW PAGE) ==========
    doc.addPage();
    
    doc.fontSize(14)
      .fillColor('#1e293b')
      .font('Helvetica-Bold')
      .text('REVENUE ANALYSIS', 40, 50)
      .moveDown(0.3);
    
    doc.image(revenueChart, 57, doc.y, { width: 480, height: 200 });
    doc.moveDown(14);

    // Month-by-month Revenue data
    // doc.fontSize(9)
    //   .fillColor('#475569')
    //   .font('Helvetica');
    
    // dataText = '';
    // sixMonthsData.forEach((data, idx) => {
    //   dataText += `${data.month}: Rs ${data.revenue.toLocaleString()}`;
    //   if (idx < sixMonthsData.length - 1) dataText += '  |  ';
    // });
    // doc.text(dataText, 40, doc.y, { align: 'center', width: 515 });
    // doc.moveDown(2);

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
