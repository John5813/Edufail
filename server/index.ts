import express, { type Request, Response, NextFunction } from "express";
import { createServer } from "http";
import "./bot"; // Initialize bot
import { storage } from "./storage";

const app = express();
const httpServer = createServer(app);

app.use(express.json());
app.use(express.urlencoded({ extended: false }));

export function log(message: string, source = "express") {
  const formattedTime = new Date().toLocaleTimeString("en-US", {
    hour: "numeric",
    minute: "2-digit",
    second: "2-digit",
    hour12: true,
  });

  console.log(`${formattedTime} [${source}] ${message}`);
}

(async () => {
  // Simple health check endpoint since Replit expects a port to be open
  app.get("/", (_req, res) => {
    res.send("Bot is running. This is a business assistant bot.");
  });

  app.get("/health", (_req, res) => {
    res.json({ status: "ok", bot: "running" });
  });

  const port = parseInt(process.env.PORT || "5000", 10);
  httpServer.listen(
    {
      port,
      host: "0.0.0.0",
      reusePort: true,
    },
    () => {
      log(`Health check server listening on port ${port}`);
    },
  );

  // Daily deduction task (runs once an hour to check if 24h passed)
  setInterval(async () => {
    try {
      const account = await storage.getAdminAccount();
      const now = new Date();
      if (!account.lastDeductionAt || (now.getTime() - account.lastDeductionAt.getTime()) >= 24 * 60 * 60 * 1000) {
        if (account.balance >= 25000) {
          await storage.updateAdminBalance(-25000);
          await storage.updateLastDeduction(now);
          log("Daily 25,000 so'm deduction successful", "billing");
        } else {
          log("Insufficient balance for daily deduction", "billing");
        }
      }
    } catch (e) {
      console.error("Billing task error:", e);
    }
  }, 60 * 60 * 1000); // Check every hour
})();
