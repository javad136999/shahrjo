import { Module } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { AdsModule } from './ads/ads.module';
import { AdminModule } from './admin/admin.module';
import { AnalyticsModule } from './analytics/analytics.module';
import { AuthModule } from './auth/auth.module';
import { CitiesModule } from './cities/cities.module';
import { BusinessesModule } from './businesses/businesses.module';
import { ContentModule } from './content/content.module';
import { DmModule } from './dm/dm.module';
import { HealthController } from './health/health.controller';
import { PaymentsModule } from './payments/payments.module';
import { NotificationsModule } from './notifications/notifications.module';
import { PrismaModule } from './prisma/prisma.module';
import { RbacModule } from './rbac/rbac.module';
import { ReferralsModule } from './referrals/referrals.module';
import { RedisModule } from './redis/redis.module';
import { SmsModule } from './sms/sms.module';
import { UploadsModule } from './uploads/uploads.module';
import { UsersModule } from './users/users.module';
import { WallModule } from './wall/wall.module';
import { StoreModule } from './store/store.module';

@Module({
  imports: [
    // Root .env is canonical; local apps/api/.env (if any) is a fallback.
    ConfigModule.forRoot({ isGlobal: true, envFilePath: ['.env', '../../.env'] }),
    PrismaModule,
    RedisModule,
    RbacModule,
    ReferralsModule,
    SmsModule,
    AuthModule,
    UsersModule,
    CitiesModule,
    BusinessesModule,
    ContentModule,
    DmModule,
    AdsModule,
    UploadsModule,
    PaymentsModule,
    NotificationsModule,
    AdminModule,
    WallModule,
    StoreModule,
    AnalyticsModule,
  ],
  controllers: [HealthController],
})
export class AppModule {}
