import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
  Query,
} from "@nestjs/common";
import { EventsService } from "./events.service";
import { CreateEventDto } from "./dto/create-event.dto";
import { UpdateEventDto } from "./dto/update-event.dto";
import { QueryEventsDto } from "./dto/query-events.dto";

@Controller("events")
export class EventsController {
  constructor(private readonly events: EventsService) {}

  @Get()
  findInRange(@Query() query: QueryEventsDto) {
    return this.events.findInRange(query);
  }

  @Post()
  create(@Body() dto: CreateEventDto) {
    return this.events.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateEventDto) {
    // Recurring occurrences carry a synthetic "{masterId}::{iso}" id; mutations
    // always target the stored series master.
    return this.events.update(this.masterId(id), dto);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("id") id: string) {
    return this.events.remove(this.masterId(id));
  }

  private masterId(id: string): string {
    const sep = id.indexOf("::");
    return sep === -1 ? id : id.slice(0, sep);
  }
}
