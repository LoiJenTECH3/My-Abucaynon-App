import { ERROR_CODES } from "@abucaynon/shared";
import type { ErrorRequestHandler } from "express";

import { AppError } from "../lib/errors";

export const errorHandler: ErrorRequestHandler = (err: unknown, req, res, _next) => {
  if (err instanceof AppError) {
    res.status(err.status).json({
      error: { code: err.code, message_key: err.messageKey, ...(err.details ? { details: err.details } : {}) },
    });
    return;
  }
  // express.json() parse errors
  if (typeof err === "object" && err !== null && "type" in err && err.type === "entity.parse.failed") {
    res.status(400).json({ error: { code: ERROR_CODES.VALIDATION, message_key: "errors.validation" } });
    return;
  }
  req.log?.error({ err }, "unhandled error");
  res.status(500).json({ error: { code: ERROR_CODES.INTERNAL, message_key: "errors.internal" } });
};

export const notFoundHandler: import("express").RequestHandler = (_req, res) => {
  res.status(404).json({ error: { code: ERROR_CODES.NOT_FOUND, message_key: "errors.notFound" } });
};
