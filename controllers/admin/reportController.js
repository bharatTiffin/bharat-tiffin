const PDFDocument = require('pdfkit');
const mongoose = require('mongoose');
const { ChartJSNodeCanvas } = require('chartjs-node-canvas');
const Tenant = require('../../models/superAdmin/Tenants'); // Import Tenant model directly

const generateMonthlyReport = async (req, res) => {
  try {
    console.log("generateMonthlyReport API called....");
    console.log("req.body: ", req.body);
    console.log("req.user.tenantId: ", req.user.tenantId);
    
    const { month, year, monthName, totalEarning, customers } = req.body;
    const tenantId = req.user.tenantId;
    const { Payment } = req.models;

    // ========== FETCH TENANT NAME (USING DEFAULT CONNECTION) ==========
    const tenantData = await Tenant.findOne({ tenantId: new mongoose.Types.ObjectId(tenantId) });
    
    if (!tenantData) {
      return res.status(404).json({
        success: false,
        message: 'Tenant not found'
      });
    }
    
    const tenantName = tenantData.tenantName;
    console.log('📍 Tenant Name:', tenantName);

    // ========== FETCH 6 MONTHS REVENUE DATA ==========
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
      
      sixMonthsData.push({
        month: targetDate.toLocaleDateString('en-US', { month: 'short' }),
        revenue: totalRevenue
      });
    }

    // ========== GENERATE CHART IMAGE ==========
    const width = 500;
    const height = 250;
    const chartJSNodeCanvas = new ChartJSNodeCanvas({ width, height });
    
    const configuration = {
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
            text: 'Last 6 Months Revenue',
            font: { size: 16, weight: 'bold' },
            color: '#1e293b'
          }
        },
        scales: {
          y: {
            beginAtZero: true,
            ticks: {
              callback: function(value) {
                return '₹' + value.toLocaleString();
              }
            }
          }
        }
      }
    };
    
    const chartImage = await chartJSNodeCanvas.renderToBuffer(configuration);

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
       .moveDown(1.5);

    // ========== BUSINESS OVERVIEW BOX ==========
    const overviewY = doc.y;
    const boxWidth = 515;
    const boxHeight = 140;
    
    doc.rect(40, overviewY, boxWidth, boxHeight)
       .fillAndStroke('#6366f1', '#6366f1')
       .fill();
    
    doc.rect(45, overviewY + 5, boxWidth - 10, boxHeight - 10)
       .fillOpacity(0.1)
       .fillAndStroke('#ffffff', '#ffffff')
       .fill()
       .fillOpacity(1);

    doc.fontSize(16)
       .fillColor('#ffffff')
       .font('Helvetica-Bold')
       .text('MESS BUSINESS OVERVIEW', 55, overviewY + 15);

    const cardY = overviewY + 45;
    const cardWidth = 240;
    const cardHeight = 50;
    
    // Revenue Card
    doc.roundedRect(55, cardY, cardWidth, cardHeight, 6)
       .fillOpacity(0.2)
       .fillAndStroke('#ffffff', '#ffffff')
       .fill()
       .fillOpacity(1);
    
    doc.fontSize(24)
       .fillColor('#ffffff')
       .font('Helvetica-Bold')
       .text(`Rs ${totalEarning.toLocaleString()}`, 65, cardY + 8, { 
         width: cardWidth - 20, 
         align: 'center' 
       });
    
    doc.fontSize(11)
       .fillColor('#e0e7ff')
       .font('Helvetica')
       .text('REVENUE', 65, cardY + 35, { 
         width: cardWidth - 20, 
         align: 'center' 
       });

    // Members Card
    const rightCardX = 315;
    doc.roundedRect(rightCardX, cardY, cardWidth, cardHeight, 6)
       .fillOpacity(0.2)
       .fillAndStroke('#ffffff', '#ffffff')
       .fill()
       .fillOpacity(1);
    
    doc.fontSize(24)
       .fillColor('#ffffff')
       .font('Helvetica-Bold')
       .text(customers.length.toString(), rightCardX + 10, cardY + 8, { 
         width: cardWidth - 20, 
         align: 'center' 
       });
    
    doc.fontSize(11)
       .fillColor('#e0e7ff')
       .font('Helvetica')
       .text('MEMBERS', rightCardX + 10, cardY + 35, { 
         width: cardWidth - 20, 
         align: 'center' 
       });

    // Avg Revenue
    const avgY = overviewY + 105;
    doc.roundedRect(55, avgY, boxWidth - 30, 35, 6)
       .fillOpacity(0.25)
       .fillAndStroke('#ffffff', '#ffffff')
       .fill()
       .fillOpacity(1);
    
    const avgRevenue = customers.length > 0 ? Math.round(totalEarning / customers.length) : 0;
    doc.fontSize(13)
       .fillColor('#ffffff')
       .font('Helvetica-Bold')
       .text(`Avg Revenue per Member: Rs ${avgRevenue.toLocaleString()}`, 
             65, avgY + 10, { 
               width: boxWidth - 50, 
               align: 'center' 
             });

    doc.moveDown(4.5);

    // ========== CHART ==========
    const chartY = doc.y;
    doc.image(chartImage, 57, chartY, { width: 480, height: 240 });
    doc.y = chartY + 240 + 30;

    // ========== TABLE ==========
    doc.fontSize(18)
       .fillColor('#1e293b')
       .font('Helvetica-Bold')
       .text(`MESS MEMBERS (${customers.length} total)`, 40, doc.y)
       .moveDown(0.8);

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

    doc.roundedRect(40, tableTop, totalTableWidth, 30, 8)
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

    let currentY = tableTop + 30;

    customers.forEach((customer, idx) => {
      if (currentY > 720) {
        doc.addPage();
        currentY = 50;
      }

      xPos = 40;
      const rowHeight = 28;

      doc.rect(40, currentY, totalTableWidth, rowHeight)
         .fillAndStroke(idx % 2 === 0 ? '#ffffff' : '#f8fafc', '#f1f5f9')
         .fill();

      doc.fillColor('#334155')
         .fontSize(8)
         .font('Helvetica');

      doc.text(customer.name, xPos + 5, currentY + 10, {
        width: colWidths.name - 10,
        ellipsis: true
      });
      xPos += colWidths.name;

      doc.text(customer.planName, xPos + 5, currentY + 10, {
        width: colWidths.plan - 10,
        ellipsis: true
      });
      xPos += colWidths.plan;

      doc.text(customer.startDate, xPos + 5, currentY + 10, {
        width: colWidths.start - 10
      });
      xPos += colWidths.start;

      doc.text(customer.endDate, xPos + 5, currentY + 10, {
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
           .text(text, xPos + 5, currentY + 10, {
             width: colWidths.mealType - 10,
             align: 'center'
           });
        xPos += colWidths.mealType;
      });

      currentY += rowHeight;
    });

    // ========== FOOTER ==========
    doc.fontSize(9)
       .fillColor('#64748b')
       .font('Helvetica')
       .text(
         `Generated on ${new Date().toLocaleDateString('en-IN')} | ${tenantName}`,
         40,
         doc.page.height - 50,
         { align: 'center', width: 515 }
       );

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
