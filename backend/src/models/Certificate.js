import mongoose from 'mongoose';

const { ObjectId } = mongoose.Schema.Types;

// The SSL certificate last seen for a monitor. One document per monitor.
const certificateSchema = new mongoose.Schema({
  monitor: { type: ObjectId, ref: 'Monitor', required: true, unique: true },
  host: { type: String, required: true }, // the certificate belongs to this host
  validFrom: Date,
  validTo: Date,
  issuer: String,
  problem: String, // why browsers would reject it, empty when they accept it
  error: String, // set when no certificate could be read at all
  warnedDays: Number, // last warning sent for this certificate: 30, 14 or 7
  checkedAt: Date,
  nextCheckAt: { type: Date, required: true },
});

export const Certificate = mongoose.model('Certificate', certificateSchema);
