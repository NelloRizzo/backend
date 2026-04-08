import dotenv from 'dotenv';

dotenv.config();

const config = {
  app: {
    port: process.env.PORT || 3000,
  },
  mongo: {
    uri: process.env.MONGODB_URI || '',
  },
  cors: {
    clientUrl: process.env.CLIENT_URL || 'http://localhost:5173',
  },
  node: {
    env: process.env.NODE_ENV || 'development',
  },
  jwt: {
    secret: process.env.JWT_SECRET || '',
    expiresIn: process.env.JWT_EXPIRES_INT || '7d',
  },
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME || '',
    apiKey: process.env.CLOUDINARY_API_KEY || '',
    apiSecret: process.env.CLOUDINARY_API_SECRET || '',
    root: process.env.CLOUDINARY_ROOT_FOLDER || ''
  }
};

if (!config.mongo.uri) {
  throw new Error('MONGODB_URI non definita nel file .env');
}

if (!config.jwt.secret) {
  throw new Error("JWT_SECRET non definita nel file .env");
}

if (!config.cloudinary.cloudName || !config.cloudinary.apiKey || !config.cloudinary.apiSecret) {
  throw new Error("CLOUDINARY non configurato nel file .env");
}
export default config;