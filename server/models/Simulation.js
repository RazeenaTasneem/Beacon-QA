import mongoose from 'mongoose';
import Runbook from './Runbook.js';

const schema = new mongoose.Schema({
  runbook: { type: mongoose.Schema.Types.ObjectId, ref: 'Runbook', required: true },
  runbookUpdatedAt: { type: Date, required: true },
  runbookTitle: String,
  steps: { type: [Runbook.schema.path('steps').schema], default: undefined, select: false },
  outcomes: {
    type: [{ type: String, required: true, enum: ['Completed', 'Blocked'] }],
    validate: values => values.length > 0
  }
}, { timestamps: true, versionKey: false });

export default mongoose.model('Simulation', schema);
