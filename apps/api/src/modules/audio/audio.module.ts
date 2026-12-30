import { forwardRef, Module } from "@nestjs/common";
import { StoriesModule } from "../../app.module.js";
import { AudioController } from "./audio.controller.js";
import { AudioService } from "./audio.service.js";

@Module({
  imports: [forwardRef(() => StoriesModule)],
  controllers: [AudioController],
  providers: [AudioService],
  exports: [AudioService],
})
export class AudioModule {}
