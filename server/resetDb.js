require('dotenv').config();
const mongoose = require('mongoose');

async function reset() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log("Connected to MongoDB.");
  const db = mongoose.connection.db;
  
  const collections = await db.listCollections().toArray();
  for (let collection of collections) {
    await db.collection(collection.name).drop();
    console.log(`Dropped collection: ${collection.name}`);
  }
  
  await mongoose.disconnect();
  console.log("Database reset complete.");
}

reset().catch(err => { console.error(err); process.exit(1); });
