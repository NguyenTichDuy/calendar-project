import { Injectable, NotFoundException } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Worker } from "./worker.entity";
import { CreateWorkerDto } from "./dto/create-worker.dto";
import { UpdateWorkerDto } from "./dto/update-worker.dto";

@Injectable()
export class WorkersService {
  constructor(
    @InjectRepository(Worker)
    private readonly workers: Repository<Worker>,
  ) {}

  findAll(): Promise<Worker[]> {
    return this.workers.find({ order: { name: "ASC" } });
  }

  async findOne(id: string): Promise<Worker> {
    const worker = await this.workers.findOne({ where: { id } });
    if (!worker) {
      throw new NotFoundException(`Worker ${id} not found`);
    }
    return worker;
  }

  create(dto: CreateWorkerDto): Promise<Worker> {
    const worker = this.workers.create(dto);
    return this.workers.save(worker);
  }

  async update(id: string, dto: UpdateWorkerDto): Promise<Worker> {
    const worker = await this.findOne(id);
    Object.assign(worker, dto);
    return this.workers.save(worker);
  }

  async remove(id: string): Promise<void> {
    const result = await this.workers.delete(id);
    if (!result.affected) {
      throw new NotFoundException(`Worker ${id} not found`);
    }
  }
}
