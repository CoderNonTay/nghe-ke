import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { ZodError } from "zod";
import { DomainError } from "@nghe-ke/db";
import type { ApiErrorEnvelope } from "@nghe-ke/shared";

/**
 * Khuôn lỗi thống nhất toàn hệ thống (docs/10 Mục 5):
 * { "error": { "code": "...", "message": "..." } }
 */
@Catch()
export class UnifiedErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<{
      status: (code: number) => { json: (body: ApiErrorEnvelope) => void };
    }>();

    if (exception instanceof DomainError) {
      res.status(exception.httpStatus).json({
        error: {
          code: exception.code,
          message: exception.message,
        },
      });
      return;
    }

    if (exception instanceof ZodError) {
      const firstIssue = exception.issues[0];
      res.status(HttpStatus.BAD_REQUEST).json({
        error: {
          code: "VALIDATION_ERROR",
          message: firstIssue?.message ?? "Dữ liệu đầu vào không hợp lệ.",
        },
      });
      return;
    }

    if (exception instanceof HttpException) {
      const status = exception.getStatus();
      res.status(status).json({
        error: {
          code: `HTTP_${status}`,
          message: exception.message,
        },
      });
      return;
    }

    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: "INTERNAL_ERROR",
        message: "Hệ thống đang bận, vui lòng thử lại sau ít phút.",
      },
    });
  }
}
