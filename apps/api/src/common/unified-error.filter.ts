import {
  type ArgumentsHost,
  Catch,
  type ExceptionFilter,
  HttpException,
  HttpStatus,
} from "@nestjs/common";
import { ZodError } from "zod";
import { AppError, ERROR_HTTP_STATUS, type ApiErrorEnvelope } from "@nghe-ke/shared";

/**
 * Khuôn lỗi thống nhất toàn hệ thống (docs/06 mục 6 & docs/10 Mục 5):
 * { "error": { "code": "...", "message": "...", "details": {} } }
 */
@Catch()
export class UnifiedErrorFilter implements ExceptionFilter {
  catch(exception: unknown, host: ArgumentsHost): void {
    const ctx = host.switchToHttp();
    const res = ctx.getResponse<{
      status: (code: number) => { json: (body: ApiErrorEnvelope) => void };
    }>();

    if (exception instanceof AppError) {
      res.status(exception.httpStatus).json({
        error: {
          code: exception.code,
          message: exception.message,
          details: exception.details,
        },
      });
      return;
    }

    if (exception instanceof ZodError) {
      const firstIssue = exception.issues[0];
      res.status(ERROR_HTTP_STATUS.VALIDATION_FAILED).json({
        error: {
          code: "VALIDATION_FAILED",
          message: firstIssue?.message ?? "Dữ liệu đầu vào không hợp lệ.",
          details: {
            issues: exception.issues.map((issue) => ({
              path: issue.path,
              message: issue.message,
            })),
          },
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
          details: {},
        },
      });
      return;
    }

    res.status(HttpStatus.INTERNAL_SERVER_ERROR).json({
      error: {
        code: "INTERNAL",
        message: "Hệ thống đang bận, vui lòng thử lại sau ít phút.",
        details: {},
      },
    });
  }
}
