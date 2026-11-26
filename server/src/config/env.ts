import dotenv from 'dotenv';
import crypto from 'crypto';

dotenv.config();

const defaultDevJwt = crypto
  .createHash('sha256')
  .update('optivision-pro-dev-jwt-secret-key-2026')
  .digest('hex');

const defaultDevVaultKey = crypto
  .createHash('sha256')
  .update('optivision-pro-dev-vault-aes256-key-2026')
  .digest('hex');

export const env = {
  PORT: Number(process.env.PORT) || 3000,
  NODE_ENV: process.env.NODE_ENV || 'development',
  MONGODB_URI: process.env.MONGODB_URI?.trim() || '',
  JWT_SECRET: process.env.JWT_SECRET?.trim() || defaultDevJwt,
  CREDENTIAL_ENCRYPTION_KEY:
    process.env.CREDENTIAL_ENCRYPTION_KEY?.trim() || defaultDevVaultKey,
  APP_URL: process.env.APP_URL?.trim() || 'http://localhost:3000',
  IS_PROD: process.env.NODE_ENV === 'production',
};
