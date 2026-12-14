import 'dotenv/config';
import app from './app.js';
import { connectDB } from './config/db.js';

const port = Number(process.env.PORT ?? 5000);
if (!Number.isInteger(port) || port < 1 || port > 65535) {
  throw new Error('PORT must be an integer from 1 to 65535.');
}

try {
  await connectDB();
} catch (error) {
  console.error(`${error.name} [${error.code ?? 'CONFIG'}] ${error.message}`);
  process.exit(1);
}
console.log('MongoDB connected.');

app.listen(port, () => {
  console.log('Beacon-QA listening.');
});
