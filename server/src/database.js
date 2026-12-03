import mongoose from 'mongoose';

const { Schema, model } = mongoose;

const userSchema = new Schema({
  firstName: { type: String, required: true, trim: true, maxlength: 80 },
  lastName: { type: String, required: true, trim: true, maxlength: 80 },
  username: { type: String, required: true, trim: true, maxlength: 40 },
  email: { type: String, required: true, trim: true, lowercase: true, maxlength: 254 },
  job: { type: String, required: true, trim: true, maxlength: 100 },
  age: { type: Number, required: true, min: 1, max: 120 },
  gender: { type: String, required: true },
  state: { type: String, required: true },
  passwordHash: { type: String, required: true, select: false },
  passwordSalt: { type: String, required: true, select: false },
  role: { type: String, enum: ['user', 'admin'], default: 'user', required: true },
}, { timestamps: true, collection: 'Users' });
userSchema.index({ username: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });
userSchema.index({ email: 1 }, { unique: true, collation: { locale: 'en', strength: 2 } });

const recognitionSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  predictedText: { type: String, required: true, trim: true, maxlength: 100 },
  confidence: { type: Number, min: 0, max: 1, default: null },
  source: { type: String, default: 'glove', maxlength: 40 },
}, { timestamps: true, collection: 'recognitions' });
recognitionSchema.index({ user: 1, createdAt: -1 });

const feedbackSchema = new Schema({
  user: { type: Schema.Types.ObjectId, ref: 'User', required: true, index: true },
  originalText: { type: String, required: true, trim: true, maxlength: 25 },
  predictedText: { type: String, required: true, trim: true, maxlength: 25 },
  comments: { type: String, default: '', maxlength: 2000 },
  status: { type: String, default: 'new' },
}, { timestamps: true, collection: 'feedbacks' });
feedbackSchema.index({ createdAt: -1 });

export const User = model('User', userSchema);
export const Recognition = model('Recognition', recognitionSchema);
export const Feedback = model('Feedback', feedbackSchema);

export const collectionValidators = {
  Users: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['firstName', 'lastName', 'username', 'email', 'job', 'age', 'gender', 'state', 'passwordHash', 'passwordSalt', 'role', 'createdAt', 'updatedAt'],
      properties: {
        firstName: { bsonType: 'string', minLength: 1, maxLength: 80 },
        lastName: { bsonType: 'string', minLength: 1, maxLength: 80 },
        username: { bsonType: 'string', minLength: 1, maxLength: 40 },
        email: { bsonType: 'string', minLength: 3, maxLength: 254 },
        job: { bsonType: 'string', minLength: 1, maxLength: 100 },
        age: { bsonType: ['int', 'long', 'double', 'decimal'], minimum: 1, maximum: 120 },
        gender: { bsonType: 'string' },
        state: { bsonType: 'string' },
        passwordHash: { bsonType: 'string' },
        passwordSalt: { bsonType: 'string' },
        role: { enum: ['user', 'admin'] },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },
  recognitions: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['user', 'predictedText', 'source', 'createdAt', 'updatedAt'],
      properties: {
        user: { bsonType: 'objectId' },
        predictedText: { bsonType: 'string', minLength: 1, maxLength: 100 },
        confidence: { bsonType: ['double', 'int', 'long', 'decimal', 'null'], minimum: 0, maximum: 1 },
        source: { bsonType: 'string', maxLength: 40 },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },
  feedbacks: {
    $jsonSchema: {
      bsonType: 'object',
      required: ['user', 'originalText', 'predictedText', 'comments', 'status', 'createdAt', 'updatedAt'],
      properties: {
        user: { bsonType: 'objectId' },
        originalText: { bsonType: 'string', minLength: 1, maxLength: 25 },
        predictedText: { bsonType: 'string', minLength: 1, maxLength: 25 },
        comments: { bsonType: 'string', maxLength: 2000 },
        status: { enum: ['new', 'reviewed', 'resolved'] },
        createdAt: { bsonType: 'date' },
        updatedAt: { bsonType: 'date' },
      },
    },
  },
};

export async function connectDatabase(uri) {
  if (!uri) throw new Error('MONGODB_URI is required. Add it to server/.env.');
  await mongoose.connect(uri);
  await Promise.all([User.createCollection(), Recognition.createCollection(), Feedback.createCollection()]);
  console.log(`MongoDB connected: ${mongoose.connection.name}`);
}

export function publicUser(user) {
  const value = user.toObject ? user.toObject() : user;
  const { passwordHash, passwordSalt, __v, _id, ...safe } = value;
  return { ...safe, id: String(_id ?? value.id) };
}
