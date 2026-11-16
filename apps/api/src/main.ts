import "reflect-metadata";
import { NestFactory } from "@nestjs/core";
import { AppModule } from "./app.module.js";
import { UnifiedErrorFilter } from "./common/unified-error.filter.js";

async function bootstrap() {
  const app = await NestFactory.create(AppModule);
  app.enableCors();
  app.useGlobalFilters(new UnifiedErrorFilter());

  const port = Number(process.env.PORT ?? 4000);
  await app.listen(port);
  console.log(`[nghe-ke-api] Đang lắng nghe tại http://localhost:${port}/health`);
}

void bootstrap();
