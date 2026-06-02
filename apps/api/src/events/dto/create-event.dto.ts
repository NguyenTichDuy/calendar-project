import {
  IsEnum,
  IsISO8601,
  IsOptional,
  IsString,
  IsUUID,
  MinLength,
  Validate,
} from "class-validator";
import {
  ValidatorConstraint,
  ValidatorConstraintInterface,
  ValidationArguments,
} from "class-validator";
import { EventStatus } from "../event-status.enum";

// Ensures `end` is after `start` when both are present.
@ValidatorConstraint({ name: "endAfterStart", async: false })
export class EndAfterStart implements ValidatorConstraintInterface {
  validate(end: string, args: ValidationArguments) {
    const start = (args.object as CreateEventDto).start;
    if (!start || !end) return true;
    return new Date(end).getTime() > new Date(start).getTime();
  }

  defaultMessage() {
    return "end must be after start";
  }
}

export class CreateEventDto {
  @IsString()
  @MinLength(1)
  title: string;

  @IsOptional()
  @IsString()
  description?: string;

  @IsOptional()
  @IsString()
  customerName?: string;

  @IsOptional()
  @IsString()
  address?: string;

  @IsISO8601()
  start: string;

  @IsISO8601()
  @Validate(EndAfterStart)
  end: string;

  @IsOptional()
  @IsEnum(EventStatus)
  status?: EventStatus;

  // RRULE body without the "RRULE:" prefix, e.g. "FREQ=WEEKLY;BYDAY=MO".
  @IsOptional()
  @IsString()
  recurrenceRule?: string;

  @IsOptional()
  @IsUUID()
  workerId?: string | null;
}
