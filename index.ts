// Module alias
import "module-alias/register";

import express from "express";
const app = express();

import dotenv from "dotenv";
dotenv.config();

import prisma from "./prisma/connection";

// Helpers
import logger from "@/helper/logger";
import { dateNow } from "@/constant/time";

import router from "@/routes";

const port = process.env.PORT;

app.use(router);

prisma
  .$connect()
  .then(() => {
    logger.info(`[START UP] ${dateNow()} : Prisma connection established!`);
  })
  .catch((_error: any) => {
    logger.error(`[START UP] ${dateNow()} : Prisma connection failed!`);
  });

app.listen(port, async () => {
  console.log(`Server is running on port ${port}`);
});

app.get("/", (_req, res) => {
  res.send(`Hello World! ${dateNow()}`);
});
