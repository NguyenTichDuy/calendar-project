import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { Worker } from "../workers/worker.entity";
import { EventStatus } from "./event-status.enum";

@Entity("events")
export class CalendarEvent {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column()
  title: string;

  @Column({ type: "text", nullable: true })
  description: string | null;

  @Column({ type: "varchar", nullable: true })
  customerName: string | null;

  @Column({ type: "varchar", nullable: true })
  address: string | null;

  @Index()
  @Column({ type: "datetime" })
  start: Date;

  @Column({ type: "datetime" })
  end: Date;

  @Column({
    type: "varchar",
    default: EventStatus.Scheduled,
  })
  status: EventStatus;

  // RRULE string (e.g. "FREQ=WEEKLY;BYDAY=MO"). Null means a one-off event.
  @Column({ type: "text", nullable: true })
  recurrenceRule: string | null;

  @ManyToOne(() => Worker, (worker) => worker.events, {
    nullable: true,
    onDelete: "SET NULL",
  })
  @JoinColumn({ name: "workerId" })
  worker: Worker | null;

  @Index()
  @Column({ type: "uuid", nullable: true })
  workerId: string | null;

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
