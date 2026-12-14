import express from 'express';
import cors from 'cors';
import runbooks from './routes/runbooks.js';
import { notFound, handleError } from './middleware/errors.js';

const app = express();
app.use(cors({ origin: 'http://localhost:5173' }));
app.use(express.json());

app.get('/api/health', (req, res) => {
  res.json({
    status: 'ok',
    message: 'Beacon-QA API is running',
    timestamp: new Date().toISOString()
  });
});

app.use('/api/runbooks', runbooks);
app.use(notFound);
app.use(handleError);

export default app;
