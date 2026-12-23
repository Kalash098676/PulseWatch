import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// One field of a JSON response, for example
// { path: 'items[].price', parent: 'items[]', types: ['number'] }
const fieldSchema = new mongoose.Schema(
  { path: String, parent: String, types: [String] },
  { _id: false },
);

const changeSchema = new mongoose.Schema(
  { kind: String, path: String, expected: [String], actual: [String] },
  { _id: false },
);

const apiSchemaSchema = new mongoose.Schema({
  monitor: { type: ObjectId, ref: 'Monitor', required: true, unique: true },

  baseline: [fieldSchema], // what the owner accepted as normal
  acceptedAt: { type: Date, default: Date.now },

  latest: [fieldSchema], // the newest response, empty if it was unusable
  checkedAt: Date,
  changes: [changeSchema], // baseline compared with latest
  streak: { type: Number, default: 0 }, // same breaking changes in a row
});

export const ApiSchema = mongoose.model('ApiSchema', apiSchemaSchema);
