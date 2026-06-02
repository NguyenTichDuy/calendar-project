import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from "typeorm";
import { CalendarEvent } from "../events/event.entity";

@Entity("workers")
export class Worker {
  @PrimaryGeneratedColumn("uuid")
  id: string;

  @Column()
  name: string;

  @Column({ type: "varchar", nullable: true })
  email: string | null;

  @Column({ type: "varchar", nullable: true })
  phone: string | null;

  // Hex color used to render this technician's jobs on the calendar.
  @Column({ default: "#2563eb" })
  color: string;

  @Column({ default: true })
  active: boolean;

  @OneToMany(() => CalendarEvent, (event) => event.worker)
  events: CalendarEvent[];

  @CreateDateColumn()
  createdAt: Date;

  @UpdateDateColumn()
  updatedAt: Date;
}
