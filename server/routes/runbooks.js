import { Router } from 'express';
import mongoose from 'mongoose';
import Runbook from '../models/Runbook.js';
import Simulation from '../models/Simulation.js';
import { summarize } from '../simulation.js';
import { analyzeQuality } from '../quality.js';

const router = Router();
const fields = ['title', 'description', 'service', 'category', 'status', 'steps'];
const stepFields = ['title', 'instruction', 'expectedOutcome'];
const isObject = value => value !== null && typeof value === 'object' && !Array.isArray(value);

function validate(req, res, next) {
  const body = req.body;
  const invalid = message => res.status(400).json({ message });
  if (!isObject(body) || !Object.keys(body).length) return invalid('Provide runbook fields.');
  for (const [key, value] of Object.entries(body)) {
    if (!fields.includes(key)) return invalid('Unknown or read-only runbook field.');
    if (key !== 'steps' && typeof value !== 'string') return invalid(key + ' must be text.');
  }
  if ((req.method === 'POST' || 'title' in body) && !body.title?.trim()) {
    return invalid('Enter a runbook title.');
  }
  if ('status' in body && !['draft', 'published'].includes(body.status)) {
    return invalid('Choose draft or published.');
  }
  if ('steps' in body) {
    if (!Array.isArray(body.steps)) return invalid('Steps must be an array.');
    for (const [index, step] of body.steps.entries()) {
      if (!isObject(step) || Object.keys(step).some(key => !stepFields.includes(key)) ||
          stepFields.some(key => typeof step[key] !== 'string' || !step[key].trim())) {
        return invalid('Step ' + (index + 1) + ' needs only a title, instruction and expected outcome.');
      }
    }
  }
  next();
}

router.param('id', (req, res, next, id) => {
  if (!mongoose.isObjectIdOrHexString(id)) {
    return res.status(400).json({ message: 'Invalid runbook ID.' });
  }
  next();
});

function respond(res, book) {
  if (!book) return res.status(404).json({ message: 'Runbook not found.' });
  res.json(book);
}

router.get('/', async (req, res) => {
  res.json(await Runbook.find().sort({ updatedAt: -1, _id: -1 }));
});

router.post('/', validate, async (req, res) => {
  res.status(201).json(await Runbook.create(req.body));
});

router.get('/activity', async (req, res) => {
  const limit = 10;
  const books = await Runbook.find()
    .select('title createdAt updatedAt history.title history.createdAt')
    .lean();
  const events = [];
  for (const book of books) {
    // A snapshot's createdAt is the time that version became current.
    const versions = book.history ?? [];
    const created = book.createdAt?.getTime();
    const seen = new Set();
    function add(title, date) {
      const time = date?.getTime();
      if (!Number.isFinite(time) || time < created || seen.has(time)) return;
      seen.add(time);
      events.push({ runbookId: book._id, title, action: time === created ? 'Created' : 'Updated', date });
    }
    add(book.title, book.updatedAt);
    for (const version of versions) add(version.title, version.createdAt);
    add(versions[0]?.title ?? book.title, book.createdAt);
  }
  const runs = await Simulation.find({ createdAt: { $type: 'date' }, 'outcomes.0': { $exists: true } })
    .select('runbook runbookTitle outcomes createdAt')
    .sort({ createdAt: -1, _id: -1 })
    .limit(limit)
    .lean();
  for (const run of runs) {
    const title = run.runbookTitle ?? books.find(book => String(book._id) === String(run.runbook))?.title;
    events.push({
      simulationId: run._id, runbookId: run.runbook, title: title ?? 'Deleted runbook',
      action: summarize(run.outcomes).status, date: run.createdAt
    });
  }
  res.json(events.sort((a, b) => b.date - a.date).slice(0, limit));
});

router.get('/simulations', async (req, res) => {
  const records = await Simulation.find()
    .sort({ createdAt: -1, _id: -1 })
    .populate('runbook', 'title')
    .lean();

  res.json(records.map(({ _id, createdAt, runbook, runbookTitle, outcomes }) => ({
    _id,
    createdAt,
    runbookTitle: runbookTitle ?? runbook?.title ?? 'Deleted runbook',
    ...summarize(outcomes)
  })));
});

router.get('/simulations/:simulationId', async (req, res) => {
  const { simulationId } = req.params;
  if (!mongoose.isObjectIdOrHexString(simulationId)) {
    return res.status(400).json({ message: 'Invalid simulation ID.' });
  }
  const run = await Simulation.findById(simulationId).select('+steps').lean();
  if (!run) return res.status(404).json({ message: 'Simulation not found.' });

  let { runbookTitle, steps } = run;
  if (!steps) {
    // Older simulations stored only the timestamp of the runbook used.
    const book = await Runbook.findById(run.runbook).select('+history').lean();
    const timestamp = run.runbookUpdatedAt.getTime();
    const version = book?.updatedAt?.getTime() === timestamp ? book :
      book?.history?.find(item => item.createdAt.getTime() === timestamp);
    runbookTitle = version?.title ?? (book ? 'Runbook title unavailable' : 'Deleted runbook');
    steps = version?.steps;
  }
  const matched = steps?.length === run.outcomes.length;
  res.json({
    runbookTitle, createdAt: run.createdAt, ...summarize(run.outcomes),
    steps: run.outcomes.map((outcome, index) => ({
      ...(matched ? steps[index] : {}), outcome
    }))
  });
});

router.get('/:id/quality', async (req, res) => {
  const book = await Runbook.findById(req.params.id);
  if (!book) return respond(res, book);
  res.json({ ...analyzeQuality(book.steps), runbookUpdatedAt: book.updatedAt });
});

router.get('/:id/versions', async (req, res) => {
  const book = await Runbook.findById(req.params.id).select('+history').lean();
  if (!book) return respond(res, book);
  res.json((book.history ?? []).reverse());
});

router.get('/:id/versions/:version', async (req, res) => {
  const version = Number(req.params.version);
  if (!/^[1-9]\d*$/.test(req.params.version) || !Number.isSafeInteger(version)) {
    return res.status(400).json({ message: 'Enter a positive integer version number.' });
  }
  const book = await Runbook.findById(req.params.id).select('+history').lean();
  if (!book) return respond(res, book);
  const snapshot = book.history?.find(item => item.version === version);
  if (!snapshot) return res.status(404).json({ message: 'Historical version not found.' });
  res.json(snapshot);
});

router.get('/:id', async (req, res) => {
  respond(res, await Runbook.findById(req.params.id));
});

router.patch('/:id', validate, async (req, res) => {
  const current = await Runbook.findById(req.params.id).lean();
  if (!current) return respond(res, current);

  // Legacy records have no stored version. Match that exact state on the first edit.
  const version = current.version ?? 1;
  const snapshot = {
    runbook: current._id, version, createdAt: current.updatedAt ?? current.createdAt,
    title: current.title, service: current.service ?? '', category: current.category ?? '',
    description: current.description ?? '', status: current.status, steps: current.steps
  };
  // Only one writer can advance this version and append its snapshot.
  const book = await Runbook.findOneAndUpdate(
    { _id: current._id, version: current.version ?? { $exists: false } },
    { $set: { ...req.body, version: version + 1 }, $push: { history: snapshot } },
    { returnDocument: 'after', runValidators: true });
  if (!book) return res.status(409).json({ message: 'Runbook changed. Reopen it before editing.' });
  respond(res, book);
});

router.delete('/:id', async (req, res) => {
  respond(res, await Runbook.findByIdAndDelete(req.params.id));
});

router.post('/:id/simulations', async (req, res) => {
  const { outcomes, runbookUpdatedAt } = req.body ?? {};
  if (!Array.isArray(outcomes) || !outcomes.length ||
      outcomes.some(value => !['Completed', 'Blocked'].includes(value)) ||
      typeof runbookUpdatedAt !== 'string' || !Number.isFinite(Date.parse(runbookUpdatedAt))) {
    return res.status(400).json({ message: 'Provide the runbook timestamp and mark each step Completed or Blocked.' });
  }
  const book = await Runbook.findById(req.params.id);
  if (!book) return res.status(404).json({ message: 'Runbook not found.' });
  if (book.updatedAt.toISOString() !== runbookUpdatedAt) {
    return res.status(409).json({ message: 'Runbook changed. Reopen it from the library and restart.' });
  }
  if (outcomes.length !== book.steps.length) {
    return res.status(400).json({ message: 'Provide one result per runbook step.' });
  }
  const result = await Simulation.create({
    runbook: book._id, runbookUpdatedAt, outcomes, runbookTitle: book.title, steps: book.steps
  });
  res.status(201).json(summarize(result.outcomes));
});

export default router;
