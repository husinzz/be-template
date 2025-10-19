import { createLogger, transports, format } from "winston";

export default createLogger({
  level: "error",
  transports: [
    new transports.Console({
      format: format.simple(),
    }),
  ],
});
