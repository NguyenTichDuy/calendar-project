import { Module } from "@nestjs/common";
import { TypeOrmModule } from "@nestjs/typeorm";
import { CalendarEvent } from "./event.entity";
import { EventsService } from "./events.service";
import { EventsController } from "./events.controller";

@Module({
  imports: [TypeOrmModule.forFeature([CalendarEvent])],
  controllers: [EventsController],
  providers: [EventsService],
})
export class EventsModule {}
