import { Global, Module } from '@nestjs/common';
import { JwtModule } from '@nestjs/jwt';
import { Clock } from './clock';
import { PrismaService } from './prisma/prisma.service';

/** Cross-cutting infrastructure only — no business rules live here. */
@Global()
@Module({
  imports: [JwtModule.register({})],
  providers: [PrismaService, Clock],
  exports: [PrismaService, Clock, JwtModule],
})
export class SharedModule {}
