import { Module } from '@nestjs/common';
import { UsersService } from './users.service';

/** Identity core (users + credentials). Split from IdentityModule so lower domains can resolve names without a cycle. */
@Module({
  providers: [UsersService],
  exports: [UsersService],
})
export class UsersModule {}
