import express from 'express';
import cors from 'cors';
import helmet from 'helmet';
import morgan from 'morgan';
import swaggerUi from 'swagger-ui-express';
import { appConfig } from './config';
import { swaggerSpec } from './config/swagger';
import routes from './routes';

const app = express();

// Middleware
app.use(helmet());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Routes
app.use('/api/v1', routes);

// Swagger API Documentation
app.use('/api-docs', swaggerUi.serve, swaggerUi.setup(swaggerSpec, {
  explorer: true,
  customCss: '.swagger-ui .topbar { display: none }',
  customSiteTitle: 'Uniswap V3 Liquidity API',
}));

// Health check
app.get('/', (req, res) => {
  res.json({
    message: 'Uniswap V3 Liquidity Backend API',
    version: '1.0.0',
    status: 'running',
    timestamp: new Date().toISOString(),
    documentation: `http://localhost:${appConfig.port}/api-docs`,
    apiEndpoint: `http://localhost:${appConfig.port}/api/v1`,
  });
});

// Error handling middleware
app.use((err: Error, req: express.Request, res: express.Response, next: express.NextFunction) => {
  console.error('Unhandled error:', err);
  res.status(500).json({
    error: 'Internal Server Error',
    message: appConfig.nodeEnv === 'development' ? err.message : 'Something went wrong',
  });
});

// 404 handler
app.use('*', (req, res) => {
  res.status(404).json({
    error: 'Not Found',
    message: 'The requested resource was not found',
  });
});

const PORT = appConfig.port;

app.listen(PORT, () => {
  console.log(`🚀 Server running on port ${PORT}`);
  console.log(`📊 Environment: ${appConfig.nodeEnv}`);
  console.log(`🌐 Chain ID: ${appConfig.chain.chainId}`);
  console.log(`🔗 RPC URL: ${appConfig.chain.rpcUrl}`);
  console.log(`📡 API available at: http://localhost:${PORT}/api/v1`);
  console.log(`📚 API Documentation at: http://localhost:${PORT}/api-docs`);
});

export default app;
