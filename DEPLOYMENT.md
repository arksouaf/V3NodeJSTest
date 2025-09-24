# Deployment Guide

This guide covers different deployment scenarios for the Uniswap V3 Liquidity Backend.

## Table of Contents

1. [Local Development](#local-development)
2. [Docker Deployment](#docker-deployment)
3. [Cloud Deployment](#cloud-deployment)
4. [Custom EVM Chain Setup](#custom-evm-chain-setup)
5. [Environment Configuration](#environment-configuration)
6. [Security Considerations](#security-considerations)

## Local Development

### Prerequisites

- Node.js 16+ 
- npm or yarn
- Access to an EVM-compatible blockchain (local or remote)

### Setup

1. **Clone and Install**
   ```bash
   git clone <repository-url>
   cd V3NodeJSTest
   npm install
   ```

2. **Environment Configuration**
   ```bash
   cp .env.example .env
   # Edit .env with your configuration
   ```

3. **Start Development Server**
   ```bash
   npm run dev
   ```

4. **Test the API**
   ```bash
   npm run test:api
   ```

## Docker Deployment

### Dockerfile

Create a `Dockerfile`:

```dockerfile
FROM node:18-alpine

WORKDIR /app

# Copy package files
COPY package*.json ./
RUN npm ci --only=production

# Copy source code
COPY . .

# Build TypeScript
RUN npm run build

# Expose port
EXPOSE 3000

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
  CMD curl -f http://localhost:3000/api/v1/health || exit 1

# Start application
CMD ["node", "dist/index.js"]
```

### Docker Compose

Create a `docker-compose.yml`:

```yaml
version: '3.8'

services:
  uniswap-v3-backend:
    build: .
    ports:
      - "3000:3000"
    environment:
      - NODE_ENV=production
      - PORT=3000
      - CHAIN_ID=${CHAIN_ID}
      - RPC_URL=${RPC_URL}
      - PRIVATE_KEY=${PRIVATE_KEY}
      - FACTORY_ADDRESS=${FACTORY_ADDRESS}
      - POSITION_MANAGER_ADDRESS=${POSITION_MANAGER_ADDRESS}
      - SWAP_ROUTER_ADDRESS=${SWAP_ROUTER_ADDRESS}
    volumes:
      - ./logs:/app/logs
    restart: unless-stopped
    healthcheck:
      test: ["CMD", "curl", "-f", "http://localhost:3000/api/v1/health"]
      interval: 30s
      timeout: 10s
      retries: 3

  # Optional: Add a reverse proxy
  nginx:
    image: nginx:alpine
    ports:
      - "80:80"
      - "443:443"
    volumes:
      - ./nginx.conf:/etc/nginx/nginx.conf
      - ./ssl:/etc/nginx/ssl
    depends_on:
      - uniswap-v3-backend
    restart: unless-stopped
```

### Running with Docker

```bash
# Build and run
docker-compose up -d

# View logs
docker-compose logs -f

# Stop services
docker-compose down
```

## Cloud Deployment

### AWS ECS/Fargate

1. **Create ECR Repository**
   ```bash
   aws ecr create-repository --repository-name uniswap-v3-backend
   ```

2. **Build and Push Image**
   ```bash
   # Get login token
   aws ecr get-login-password --region us-east-1 | docker login --username AWS --password-stdin <account-id>.dkr.ecr.us-east-1.amazonaws.com

   # Build and tag
   docker build -t uniswap-v3-backend .
   docker tag uniswap-v3-backend:latest <account-id>.dkr.ecr.us-east-1.amazonaws.com/uniswap-v3-backend:latest

   # Push
   docker push <account-id>.dkr.ecr.us-east-1.amazonaws.com/uniswap-v3-backend:latest
   ```

3. **Create ECS Task Definition**
   ```json
   {
     "family": "uniswap-v3-backend",
     "networkMode": "awsvpc",
     "requiresCompatibilities": ["FARGATE"],
     "cpu": "256",
     "memory": "512",
     "executionRoleArn": "arn:aws:iam::<account-id>:role/ecsTaskExecutionRole",
     "taskRoleArn": "arn:aws:iam::<account-id>:role/ecsTaskRole",
     "containerDefinitions": [
       {
         "name": "uniswap-v3-backend",
         "image": "<account-id>.dkr.ecr.us-east-1.amazonaws.com/uniswap-v3-backend:latest",
         "portMappings": [
           {
             "containerPort": 3000,
             "protocol": "tcp"
           }
         ],
         "environment": [
           {
             "name": "NODE_ENV",
             "value": "production"
           }
         ],
         "secrets": [
           {
             "name": "PRIVATE_KEY",
             "valueFrom": "arn:aws:secretsmanager:us-east-1:<account-id>:secret:uniswap-backend-secrets"
           }
         ],
         "logConfiguration": {
           "logDriver": "awslogs",
           "options": {
             "awslogs-group": "/ecs/uniswap-v3-backend",
             "awslogs-region": "us-east-1",
             "awslogs-stream-prefix": "ecs"
           }
         }
       }
     ]
   }
   ```

### Google Cloud Platform

1. **Build and Deploy with Cloud Run**
   ```bash
   # Build and submit to Container Registry
   gcloud builds submit --tag gcr.io/PROJECT_ID/uniswap-v3-backend

   # Deploy to Cloud Run
   gcloud run deploy uniswap-v3-backend \
     --image gcr.io/PROJECT_ID/uniswap-v3-backend \
     --platform managed \
     --region us-central1 \
     --allow-unauthenticated \
     --set-env-vars NODE_ENV=production \
     --set-secrets PRIVATE_KEY=uniswap-backend-secrets:latest
   ```

### Azure Container Instances

```bash
# Create resource group
az group create --name uniswap-backend --location eastus

# Deploy container
az container create \
  --resource-group uniswap-backend \
  --name uniswap-v3-backend \
  --image <registry>/uniswap-v3-backend:latest \
  --dns-name-label uniswap-v3-backend \
  --ports 3000 \
  --environment-variables NODE_ENV=production \
  --secure-environment-variables PRIVATE_KEY=<private-key>
```

## Custom EVM Chain Setup

### 1. Deploy Uniswap V3 Contracts

If your custom chain doesn't have Uniswap V3 deployed:

```bash
# Clone Uniswap V3 repositories
git clone https://github.com/Uniswap/v3-core.git
git clone https://github.com/Uniswap/v3-periphery.git

# Deploy core contracts
cd v3-core
npm install
npx hardhat deploy --network <your-network>

# Deploy periphery contracts
cd ../v3-periphery
npm install
npx hardhat deploy --network <your-network>
```

### 2. Update Configuration

Update your `.env` file with the deployed contract addresses:

```env
FACTORY_ADDRESS=<deployed-factory-address>
POSITION_MANAGER_ADDRESS=<deployed-position-manager-address>
SWAP_ROUTER_ADDRESS=<deployed-swap-router-address>
```

### 3. Configure RPC Endpoint

Ensure your RPC endpoint is accessible and properly configured:

```env
RPC_URL=https://your-custom-chain-rpc.com
CHAIN_ID=<your-chain-id>
```

## Environment Configuration

### Production Environment Variables

```env
# Network
NODE_ENV=production
PORT=3000
CHAIN_ID=1
RPC_URL=https://mainnet.infura.io/v3/YOUR_INFURA_KEY

# Security
PRIVATE_KEY=<secure-private-key>

# Contracts (Ethereum Mainnet)
FACTORY_ADDRESS=0x1F98431c8aD98523631AE4a59f267346ea31F984
POSITION_MANAGER_ADDRESS=0xC36442b4a4522E871399CD717aBDD847Ab11FE88
SWAP_ROUTER_ADDRESS=0xE592427A0AEce92De3Edee1F18E0157C05861564

# Gas Configuration
MAX_FEE_PER_GAS=100000000000
MAX_PRIORITY_FEE_PER_GAS=2000000000
GAS_LIMIT=1000000

# Defaults
DEFAULT_SLIPPAGE_TOLERANCE=50
DEFAULT_DEADLINE_MINUTES=20
```

### Secrets Management

#### AWS Secrets Manager
```bash
aws secretsmanager create-secret \
  --name uniswap-backend-secrets \
  --secret-string '{"PRIVATE_KEY":"your-private-key"}'
```

#### Google Secret Manager
```bash
echo -n "your-private-key" | gcloud secrets create private-key --data-file=-
```

#### Azure Key Vault
```bash
az keyvault secret set \
  --vault-name your-key-vault \
  --name private-key \
  --value "your-private-key"
```

## Security Considerations

### 1. Private Key Management

- **Never commit private keys to version control**
- Use environment variables or secure secret management
- Rotate keys regularly
- Use separate keys for different environments

### 2. API Security

```typescript
// Add authentication middleware
app.use('/api/v1', authenticateToken);

function authenticateToken(req, res, next) {
  const authHeader = req.headers['authorization'];
  const token = authHeader && authHeader.split(' ')[1];

  if (!token) {
    return res.sendStatus(401);
  }

  jwt.verify(token, process.env.ACCESS_TOKEN_SECRET, (err, user) => {
    if (err) return res.sendStatus(403);
    req.user = user;
    next();
  });
}
```

### 3. Rate Limiting

```typescript
import rateLimit from 'express-rate-limit';

const limiter = rateLimit({
  windowMs: 15 * 60 * 1000, // 15 minutes
  max: 100, // limit each IP to 100 requests per windowMs
  message: 'Too many requests from this IP'
});

app.use('/api/v1', limiter);
```

### 4. CORS Configuration

```typescript
app.use(cors({
  origin: process.env.ALLOWED_ORIGINS?.split(',') || ['http://localhost:3000'],
  credentials: true
}));
```

### 5. Input Validation

```typescript
import { body, validationResult } from 'express-validator';

const validateMintRequest = [
  body('position.pool.tokenA.address').isEthereumAddress(),
  body('position.pool.tokenB.address').isEthereumAddress(),
  body('position.amount0Desired').isNumeric(),
  body('position.amount1Desired').isNumeric(),
  body('position.recipient').isEthereumAddress(),
];

app.post('/position/mint', validateMintRequest, (req, res) => {
  const errors = validationResult(req);
  if (!errors.isEmpty()) {
    return res.status(400).json({ errors: errors.array() });
  }
  // Process request
});
```

## Monitoring and Logging

### 1. Health Checks

```typescript
app.get('/health', (req, res) => {
  res.json({
    status: 'ok',
    timestamp: new Date().toISOString(),
    uptime: process.uptime(),
    memory: process.memoryUsage(),
    version: process.env.npm_package_version
  });
});
```

### 2. Structured Logging

```typescript
import winston from 'winston';

const logger = winston.createLogger({
  level: 'info',
  format: winston.format.combine(
    winston.format.timestamp(),
    winston.format.json()
  ),
  transports: [
    new winston.transports.File({ filename: 'error.log', level: 'error' }),
    new winston.transports.File({ filename: 'combined.log' })
  ]
});

if (process.env.NODE_ENV !== 'production') {
  logger.add(new winston.transports.Console({
    format: winston.format.simple()
  }));
}
```

### 3. Metrics Collection

```typescript
import prometheus from 'prom-client';

const httpRequestDuration = new prometheus.Histogram({
  name: 'http_request_duration_seconds',
  help: 'Duration of HTTP requests in seconds',
  labelNames: ['method', 'route', 'status_code']
});

app.use((req, res, next) => {
  const start = Date.now();
  
  res.on('finish', () => {
    const duration = (Date.now() - start) / 1000;
    httpRequestDuration
      .labels(req.method, req.route?.path || req.path, res.statusCode.toString())
      .observe(duration);
  });
  
  next();
});
```

## Backup and Recovery

### 1. Database Backups

If using a database for caching or analytics:

```bash
# PostgreSQL
pg_dump -h localhost -U username dbname > backup.sql

# MongoDB
mongodump --host localhost --db dbname --out backup/
```

### 2. Configuration Backups

```bash
# Backup environment configuration
cp .env .env.backup.$(date +%Y%m%d)

# Backup contract ABIs and addresses
tar -czf contracts-backup-$(date +%Y%m%d).tar.gz contracts/
```

This deployment guide provides comprehensive instructions for deploying the Uniswap V3 Liquidity Backend in various environments with proper security and monitoring considerations.
