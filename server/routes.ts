import type { Express } from "express";
import { createServer, type Server } from "http";
import { storage } from "./storage";
import { api } from "@shared/routes";
import { z } from "zod";
import { botService } from "./bot";

export async function registerRoutes(
  httpServer: Server,
  app: Express
): Promise<Server> {

  app.get(api.settings.get.path, async (req, res) => {
    const settings = await storage.getBotSettings();
    if (!settings) {
      // Return default empty settings if not found, or 404. 
      // Better to return 404 and let frontend handle creation/defaults or just return null
      return res.status(404).json({ message: "Settings not found" });
    }
    res.json(settings);
  });

  app.post(api.settings.update.path, async (req, res) => {
    try {
      const input = api.settings.update.input.parse(req.body);
      const settings = await storage.updateBotSettings(input);
      
      // Restart bot with new settings
      await botService.restart();
      
      res.json(settings);
    } catch (err) {
      if (err instanceof z.ZodError) {
        res.status(400).json({
          message: err.errors[0].message,
          field: err.errors[0].path.join('.'),
        });
      } else {
        res.status(500).json({ message: "Internal Server Error" });
      }
    }
  });

  app.get(api.logs.list.path, async (req, res) => {
    const logs = await storage.getChatLogs();
    res.json(logs);
  });

  // Start bot on server start
  botService.start().catch(console.error);

  return httpServer;
}
