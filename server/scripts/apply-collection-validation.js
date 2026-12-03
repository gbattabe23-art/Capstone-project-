import mongoose from 'mongoose';
import { collectionValidators } from '../src/database.js';

const uri = process.env.SCHEMA_MONGODB_URI || process.env.MONGODB_URI;
if (!uri) throw new Error('Set SCHEMA_MONGODB_URI (or MONGODB_URI) before applying collection validation.');

await mongoose.connect(uri);
try {
  const db = mongoose.connection.db;
  for (const [collection, validator] of Object.entries(collectionValidators)) {
    await db.command({
      collMod: collection,
      validator,
      validationLevel: 'strict',
      validationAction: 'error',
    });
    console.log(`Validation enabled for ${collection}`);
  }
} finally {
  await mongoose.disconnect();
}
