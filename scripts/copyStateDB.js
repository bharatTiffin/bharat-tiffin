const mongoose = require('mongoose');
require('dotenv').config();

const BASE_MONGO_URI = process.env.BASE_MONGO_URI;

/**
 * Copy entire database from production to test mode
 * Usage: node scripts/copyStateDB.js chandigarh
 */

async function copyDatabaseToTestMode(stateName) {
  if (!stateName) {
    console.error('❌ Please provide state name as argument');
    console.log('Usage: node scripts/copyStateDB.js chandigarh');
    process.exit(1);
  }

  try {
    // Generate database names
    const prodDBName = `tiffin-service-${stateName.toLowerCase().replace(/\s+/g, '-')}`;
    const testDBName = `${prodDBName}-test-db`;

    const prodURI = `${BASE_MONGO_URI}${prodDBName}`;
    const testURI = `${BASE_MONGO_URI}${testDBName}`;

    console.log('\n🔗 Connecting to databases...');
    console.log(`📦 Production: ${prodDBName}`);
    console.log(`🧪 Test: ${testDBName}\n`);

    // Create connections with better error handling
    const prodConn = mongoose.createConnection(prodURI);
    const testConn = mongoose.createConnection(testURI);

    // Wait for connections with timeout
    const connectionPromise = Promise.all([
      new Promise((resolve, reject) => {
        prodConn.on('open', () => {
          console.log('✅ Connected to production database');
          resolve();
        });
        prodConn.on('error', (err) => {
          console.error('❌ Production connection error:', err.message);
          reject(err);
        });
      }),
      new Promise((resolve, reject) => {
        testConn.on('open', () => {
          console.log('✅ Connected to test database');
          resolve();
        });
        testConn.on('error', (err) => {
          console.error('❌ Test connection error:', err.message);
          reject(err);
        });
      })
    ]);

    // Add timeout
    const timeoutPromise = new Promise((_, reject) =>
      setTimeout(() => reject(new Error('Connection timeout - 15 seconds exceeded')), 15000)
    );

    await Promise.race([connectionPromise, timeoutPromise]);
    console.log('\n✅ Both databases connected\n');

    // Get all collections from production database
    const collections = await prodConn.db.listCollections().toArray();
    
    if (collections.length === 0) {
      console.warn('⚠️  No collections found in production database');
      await prodConn.close();
      await testConn.close();
      process.exit(0);
    }

    console.log(`📋 Found ${collections.length} collections to copy:\n`);

    let totalDocuments = 0;

    // Copy each collection
    for (const collInfo of collections) {
      const collName = collInfo.name;

      try {
        // Get all documents from production collection
        const documents = await prodConn.db.collection(collName).find({}).toArray();

        if (documents.length === 0) {
          console.log(`⏭️  ${collName}: 0 documents (skipped)`);
          continue;
        }

        // Drop existing test collection (if it exists)
        try {
          await testConn.db.collection(collName).drop();
          console.log(`🗑️  Cleared existing ${collName}`);
        } catch (err) {
          // Collection doesn't exist, that's fine
        }

        // Insert all documents into test collection
        const result = await testConn.db.collection(collName).insertMany(documents);
        const insertedCount = Object.keys(result.insertedIds).length;
        
        totalDocuments += insertedCount;
        console.log(`✅ ${collName}: ${insertedCount} documents copied`);

      } catch (error) {
        console.error(`❌ Error copying ${collName}:`, error.message);
      }
    }

    console.log(`\n✨ Copy completed!`);
    console.log(`📊 Total documents copied: ${totalDocuments}`);
    console.log(`🎯 All data from ${prodDBName} → ${testDBName}\n`);

    // Close connections
    await prodConn.close();
    await testConn.close();

    console.log('🔌 Connections closed');
    process.exit(0);

  } catch (error) {
    console.error('\n❌ Error during copy process:', error.message);
    if (error.stack) {
      console.error(error.stack);
    }
    process.exit(1);
  }
}

// Get state name from command line argument
const stateName = process.argv[2];
copyDatabaseToTestMode(stateName);
