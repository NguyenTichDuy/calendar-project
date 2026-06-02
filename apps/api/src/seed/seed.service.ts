import { Injectable, Logger, OnApplicationBootstrap } from "@nestjs/common";
import { InjectRepository } from "@nestjs/typeorm";
import { Repository } from "typeorm";
import { Worker } from "../workers/worker.entity";

// Seeds a few sample technicians on first boot so the calendar is usable
// immediately. No-op once any workers exist.
@Injectable()
export class SeedService implements OnApplicationBootstrap {
  private readonly logger = new Logger(SeedService.name);

  constructor(
    @InjectRepository(Worker)
    private readonly workers: Repository<Worker>,
  ) {}

  async onApplicationBootstrap(): Promise<void> {
    const count = await this.workers.count();
    if (count > 0) return;

    const samples: Partial<Worker>[] = [
      { name: "Alex Rivera", color: "#2563eb", phone: "555-0101" },
      { name: "Priya Shah", color: "#16a34a", phone: "555-0102" },
      { name: "Sam Chen", color: "#db2777", phone: "555-0103" },
    ];

    await this.workers.save(this.workers.create(samples));
    this.logger.log(`Seeded ${samples.length} sample technicians`);
  }
}
