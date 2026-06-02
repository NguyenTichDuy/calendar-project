import { Module } from "@nestjs/common";
import { ConfigModule } from "@nestjs/config";
import { TypeOrmModule } from "@nestjs/typeorm";
import { HealthController } from "./health/health.controller";
import { WorkersModule } from "./workers/workers.module";
import { EventsModule } from "./events/events.module";
import { SeedService } from "./seed/seed.service";
import { Worker } from "./workers/worker.entity";

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    TypeOrmModule.forRoot({
      type: "better-sqlite3",
      database: process.env.DB_PATH ?? "data/app.db",
      autoLoadEntities: true,
      // synchronize is convenient for dev; for production disable this and
      // use TypeORM migrations instead (see README).
      synchronize: true,
    }),
    // SeedService needs the Worker repository directly.
    TypeOrmModule.forFeature([Worker]),
    WorkersModule,
    EventsModule,
  ],
  controllers: [HealthController],
  providers: [SeedService],
})
export class AppModule {}
