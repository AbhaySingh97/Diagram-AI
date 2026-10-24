import dotenv from 'dotenv';
import path from 'path';

dotenv.config({ path: path.join(__dirname, '../../.env') });

export const env = {
  PORT: parseInt(process.env.PORT || '4000', 10),
  DATABASE_URL: process.env.DATABASE_URL || 'file:./dev.db',
  JWT_SECRET: process.env.JWT_SECRET || 'super_secret_jwt_access_key_32bytes!!',
  JWT_REFRESH_SECRET: process.env.JWT_REFRESH_SECRET || 'super_secret_jwt_refresh_key_32bytes!!',
  ENCRYPTION_KEY: process.env.ENCRYPTION_KEY || '0123456789abcdef0123456789abcdef0123456789abcdef0123456789abcdef', // 32 bytes hex
  
  // Razorpay Configuration
  RAZORPAY_KEY_ID: process.env.RAZORPAY_KEY_ID || 'rzp_test_mockKeyId12345',
  RAZORPAY_KEY_SECRET: process.env.RAZORPAY_KEY_SECRET || 'mockRazorpaySecretKey67890',
  RAZORPAY_WEBHOOK_SECRET: process.env.RAZORPAY_WEBHOOK_SECRET || 'mockWebhookSecretKeyabcde',
  
  RAZORPAY_PLAN_BASIC_ID: process.env.RAZORPAY_PLAN_BASIC_ID || 'plan_basic_79_inr',
  RAZORPAY_PLAN_ENGINEER_ID: process.env.RAZORPAY_PLAN_ENGINEER_ID || 'plan_engineer_99_inr',
  RAZORPAY_PLAN_PREMIUM_ID: process.env.RAZORPAY_PLAN_PREMIUM_ID || 'plan_premium_149_inr',
  
  CORS_ORIGIN: process.env.CORS_ORIGIN || '*',

  // Outbound SMTP & Transactional Email
  SMTP_HOST: process.env.SMTP_HOST || '',
  SMTP_PORT: parseInt(process.env.SMTP_PORT || '587', 10),
  SMTP_SECURE: process.env.SMTP_SECURE === 'true',
  SMTP_USER: process.env.SMTP_USER || '',
  SMTP_PASS: process.env.SMTP_PASS || '',
  SMTP_FROM: process.env.SMTP_FROM || 'Diagram AI Platform <no-reply@diagramai.dev>',
  APP_URL: process.env.APP_URL || 'http://localhost:5173'
};
