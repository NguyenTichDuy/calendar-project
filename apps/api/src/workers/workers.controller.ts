import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  Patch,
  Post,
} from "@nestjs/common";
import { WorkersService } from "./workers.service";
import { CreateWorkerDto } from "./dto/create-worker.dto";
import { UpdateWorkerDto } from "./dto/update-worker.dto";

@Controller("workers")
export class WorkersController {
  constructor(private readonly workers: WorkersService) {}

  @Get()
  findAll() {
    return this.workers.findAll();
  }

  @Get(":id")
  findOne(@Param("id") id: string) {
    return this.workers.findOne(id);
  }

  @Post()
  create(@Body() dto: CreateWorkerDto) {
    return this.workers.create(dto);
  }

  @Patch(":id")
  update(@Param("id") id: string, @Body() dto: UpdateWorkerDto) {
    return this.workers.update(id, dto);
  }

  @Delete(":id")
  @HttpCode(204)
  remove(@Param("id") id: string) {
    return this.workers.remove(id);
  }
}
