import 'dotenv/config';
import express from 'express';
import helmet from 'helmet';
import cors from 'cors';
import { requestLogger, errorHandler } from './middleware';
import routes from './routes';
import { logger } from './logger';

const app = express();
app.use(helmet());
app.use(cors());
app.use(express.json());
app.use(requestLogger);

app.use('/api/auth', routes);

app.use((_req, res) => {
  res.status(404).json({ error: 'Not Found' });
});

app.use(errorHandler);

const port = Number(process.env.PORT) || 4001;
app.listen(port, () => logger.info(`auth-service listening on :${port}`));


