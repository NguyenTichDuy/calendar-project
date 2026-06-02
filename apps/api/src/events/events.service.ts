import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import {
  FindOptionsWhere,
  IsNull,
  LessThanOrEqual,
  MoreThanOrEqual,
  Not,
  Repository,
} from "typeorm";
import { RRule } from "rrule";
import { CalendarEvent } from "./event.entity";
import { CreateEventDto } from "./dto/create-event.dto";
import { UpdateEventDto } from "./dto/update-event.dto";
import { QueryEventsDto } from "./dto/query-events.dto";

// Shape returned to the client. For recurring series the API emits one entry
// per expanded occurrence; `masterId` points back at the stored series row.
export interface EventOccurrence {
  id: string;
  masterId: string;
  title: string;
  description: string | null;
  customerName: string | null;
  address: string | null;
  start: string;
  end: string;
  status: string;
  recurrenceRule: string | null;
  workerId: string | null;
  isRecurring: boolean;
}

@Injectable()
export class EventsService {
  constructor(
    @InjectRepository(CalendarEvent)
    private readonly events: Repository<CalendarEvent>,
  ) {}

  async findInRange(query: QueryEventsDto): Promise<EventOccurrence[]> {
    const rangeStart = new Date(query.start);
    const rangeEnd = new Date(query.end);

    // One-off events that overlap the window.
    const singleWhere: FindOptionsWhere<CalendarEvent> = {
      recurrenceRule: IsNull(),
      start: LessThanOrEqual(rangeEnd),
      end: MoreThanOrEqual(rangeStart),
    };
    if (query.workerId) singleWhere.workerId = query.workerId;

    // Recurring masters that could produce occurrences in the window (they must
    // start on or before the window end).
    const recurringWhere: FindOptionsWhere<CalendarEvent> = {
      recurrenceRule: Not(IsNull()),
      start: LessThanOrEqual(rangeEnd),
    };
    if (query.workerId) recurringWhere.workerId = query.workerId;

    const [singles, recurring] = await Promise.all([
      this.events.find({ where: singleWhere }),
      this.events.find({ where: recurringWhere }),
    ]);

    const result: EventOccurrence[] = singles.map((e) => this.toOccurrence(e));

    for (const master of recurring) {
      result.push(...this.expand(master, rangeStart, rangeEnd));
    }

    return result.sort((a, b) => a.start.localeCompare(b.start));
  }

  // Expand a recurring master into concrete occurrences within [from, to].
  private expand(
    master: CalendarEvent,
    from: Date,
    to: Date,
  ): EventOccurrence[] {
    const durationMs = master.end.getTime() - master.start.getTime();
    let rule: RRule;
    try {
      const options = RRule.parseString(master.recurrenceRule as string);
      options.dtstart = master.start;
      rule = new RRule(options);
    } catch {
      // Malformed rule — fall back to treating it as a single event.
      return [this.toOccurrence(master)];
    }

    return rule.between(from, to, true).map((occStart) => {
      const occEnd = new Date(occStart.getTime() + durationMs);
      return {
        ...this.toOccurrence(master),
        id: `${master.id}::${occStart.toISOString()}`,
        masterId: master.id,
        start: occStart.toISOString(),
        end: occEnd.toISOString(),
        isRecurring: true,
      };
    });
  }

  private toOccurrence(e: CalendarEvent): EventOccurrence {
    return {
      id: e.id,
      masterId: e.id,
      title: e.title,
      description: e.description,
      customerName: e.customerName,
      address: e.address,
      start: e.start.toISOString(),
      end: e.end.toISOString(),
      status: e.status,
      recurrenceRule: e.recurrenceRule,
      workerId: e.workerId,
      isRecurring: e.recurrenceRule != null,
    };
  }

  async findOne(id: string): Promise<CalendarEvent> {
    const event = await this.events.findOne({ where: { id } });
    if (!event) {
      throw new NotFoundException(`Event ${id} not found`);
    }
    return event;
  }

  create(dto: CreateEventDto): Promise<CalendarEvent> {
    const event = this.events.create({
      ...dto,
      start: new Date(dto.start),
      end: new Date(dto.end),
      workerId: dto.workerId ?? null,
    });
    return this.events.save(event);
  }

  async update(id: string, dto: UpdateEventDto): Promise<CalendarEvent> {
    const event = await this.findOne(id);
    const { start, end, ...rest } = dto;
    Object.assign(event, rest);
    if (start !== undefined) event.start = new Date(start);
    if (end !== undefined) event.end = new Date(end);
    return this.events.save(event);
  }

  async remove(id: string): Promise<void> {
    const result = await this.events.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Event ${id} not found`);
    }
  }
}
