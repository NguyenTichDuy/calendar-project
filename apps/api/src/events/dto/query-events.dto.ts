import { IsISO8601, IsOptional, IsUUID } from "class-validator";

export class QueryEventsDto {
  // Visible calendar window. Both required so recurring events can be expanded
  // into concrete occurrences within the range.
  @IsISO8601()
  start: string;

  @IsISO8601()
  end: string;

  @IsOptional()
  @IsUUID()
  workerId?: string;
}
