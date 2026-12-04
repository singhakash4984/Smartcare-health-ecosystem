import { Router } from "express";
import mongoose from "mongoose";

export const healthRouter = Router();

healthRouter.get("/", (_req, res) => {
  const dbUp = mongoose.connection.readyState === mongoose.ConnectionStates.connected;
  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    database: dbUp ? "connected" : "disconnected",
    uptime: Math.round(process.uptime()),
  });
});