import dotenv from 'dotenv';
import path from 'path';
dotenv.config({ path: path.resolve(__dirname, '../../../.env') });
import express from 'express';
import http from 'http';
import cors from 'cors';
import { initRealtime } from './services/realtime';
import authRouter from './routes/auth';
import programsRouter from './routes/programs';
import messagesRouter from './routes/messages';

const app = express();
const httpServer = http.createServer(app);

app.use(cors());
app.use(express.json());
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/auth', authRouter);
app.use('/programs', programsRouter);
app.use('/programs', messagesRouter);

app.get('/health', (_, res) => res.json({ ok: true }));

// Realtime (Socket.io)
initRealtime(httpServer);

const PORT = process.env.PORT ?? 3000;
httpServer.listen(PORT, () => {
  console.log(`VolunteerHub API running on http://localhost:${PORT}`);
});
