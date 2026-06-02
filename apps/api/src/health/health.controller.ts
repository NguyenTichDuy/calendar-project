import { Controller, Get } from "@nestjs/common";

@Controller("health")
export class HealthController {
  // GET /api/health -> liveness probe used by the frontend and Docker.
  @Get()
  check() {
    return {
      status: "ok",
      service: "api",
      timestamp: new Date().toISOString(),
    };
  }
}
