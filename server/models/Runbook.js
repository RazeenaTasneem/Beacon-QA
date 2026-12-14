import mongoose from 'mongoose';

const text = (required = false) => ({ type: String, trim: true, required, cast: false });
const stepSchema = new mongoose.Schema({
  title: text(true),
  instruction: text(true),
  expectedOutcome: text(true)
}, { _id: false, strict: 'throw' });

const content = {
  title: text(true),
  description: text(),
  service: text(),
  category: text(),
  status: { ...text(true), enum: ['draft', 'published'], default: 'draft' },
  steps: { type: [stepSchema], required: true, validate: steps => steps.every(Boolean) }
};

const versionSchema = new mongoose.Schema({
  ...content,
  runbook: { type: mongoose.Schema.Types.ObjectId, required: true },
  version: { type: Number, required: true, min: 1 },
  createdAt: { type: Date, required: true }
}, { _id: false, strict: 'throw' });

const schema = new mongoose.Schema({
  ...content,
  version: { type: Number, default: 1, min: 1 },
  history: { type: [versionSchema], select: false, default: undefined }
}, { timestamps: true, strict: 'throw', versionKey: false });

export default mongoose.model('Runbook', schema);
