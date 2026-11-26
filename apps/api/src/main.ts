import 'reflect-metadata';
import { NestFactory } from '@nestjs/core';
import type { NestExpressApplication } from '@nestjs/platform-express';
import cookieParser from 'cookie-parser';
import helmet from 'helmet';
import { TOTAL_COUNT_HEADER } from '@hessa/contracts';
import { AppModule } from './app.module';
import { appConfig } from './shared/config';
import { ApiExceptionFilter } from './shared/errors/api-exception.filter';

async function bootstrap(): Promise<void> {
  const app = await NestFactory.create<NestExpressApplication>(AppModule);
  // Behind a reverse proxy, set TRUST_PROXY so req.ip (used by the per-IP throttler) is the client, not the proxy.
  if (appConfig.trustProxy !== undefined) app.set('trust proxy', appConfig.trustProxy);
  app.setGlobalPrefix('api/v1');
  app.use(helmet());
  app.use(cookieParser());
  app.enableCors({ origin: appConfig.webOrigins, credentials: true, exposedHeaders: [TOTAL_COUNT_HEADER] });
  app.useGlobalFilters(new ApiExceptionFilter());
  app.enableShutdownHooks();
  await app.listen(appConfig.port);
}

void bootstrap();
