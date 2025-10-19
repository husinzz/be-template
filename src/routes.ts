import express, { NextFunction, Request, Response, Router } from "express";
import swaggerUi from "swagger-ui-express";
import YAML from "yamljs";
import path from "path";

import logger from "@/helper/logger";
import cr from "@/helper/create-response";
import { dateNow } from "@/constant/time";

const app = Router();

const swaggerDocument = YAML.load(path.join(process.cwd(), "swagger.yaml"));

const swaggerOptions = {
  swaggerOptions: {
    persistAuthorization: true,
  },
};

app.use((req, res, next) => {
  const start = Date.now();
  res.on("finish", () => {
    const duration = Date.now() - start;
    logger.info(`[${req.method}] ${duration}ms : ${req.originalUrl}`);
  });

  next();
});

app.use(
  express.json({
    limit: "100kb",
  }),
);
app.use((err: any, _req: Request, res: Response, _next: NextFunction) => {
  if (err.type === "entity.too.large") {
    return res.status(406).json(
      cr({
        message: "Payload is to large",
      }),
    );
  }

  if (err.type === "entity.parse.failed") {
    return res.status(406).json(
      cr({
        message: "Parsing failed, check you're request",
      }),
    );
  }

  logger.error(`[INTERNAL SERVER ERROR] ${dateNow()} : \n ${err}`);
  return res.status(406).json(cr(err.type));
});

// Swagger API Documentation
app.use(
  "/api-docs",
  swaggerUi.serve as any,
  swaggerUi.setup(swaggerDocument, swaggerOptions) as any,
);

export default app;
