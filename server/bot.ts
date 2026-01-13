import TelegramBot from 'node-telegram-bot-api';
import OpenAI from 'openai';
import { storage } from './storage';

class BotService {
  private bot: TelegramBot | null = null;
  private isProcessing: boolean = false;

  async start() {
    const settings = await storage.getBotSettings();
    if (!settings || !settings.telegramToken || !settings.isActive) {
      console.log("Bot not started: Missing token or inactive");
      if (this.bot) {
        await this.stop();
      }
      return;
    }

    // If bot is already running with same token, do nothing
    // Simple check: stop old one and start new one to be safe
    if (this.bot) {
      await this.stop();
    }

    console.log("Starting Telegram Bot...");
    try {
      this.bot = new TelegramBot(settings.telegramToken, { polling: true });
      this.setupHandlers(settings.openRouterApiKey, settings.systemPrompt, settings.model);
    } catch (error) {
      console.error("Failed to start bot:", error);
    }
  }

  async stop() {
    if (this.bot) {
      console.log("Stopping Telegram Bot...");
      await this.bot.stopPolling();
      this.bot = null;
    }
  }

  private setupHandlers(openRouterKey: string, systemPrompt: string, model: string) {
    if (!this.bot) return;

    const openai = new OpenAI({
      baseURL: "https://openrouter.ai/api/v1",
      apiKey: openRouterKey,
      defaultHeaders: {
        "HTTP-Referer": "https://replit.com", // Optional, for including your app on openrouter.ai rankings.
        "X-Title": "Replit Telegram Bot", // Optional. Shows in rankings on openrouter.ai.
      }
    });

    this.bot.on('message', async (msg) => {
      if (!this.bot) return;
      const chatId = msg.chat.id;
      const text = msg.text;

      if (!text) return;

      // Log user message
      await storage.createChatLog({
        chatId: chatId.toString(),
        role: 'user',
        content: text
      });

      try {
        // Simple context: just system prompt + user message. 
        // For full conversation history, we'd need to fetch recent logs for this chatId.
        
        const response = await openai.chat.completions.create({
          model: model || "openai/gpt-3.5-turbo",
          messages: [
            { role: "system", content: systemPrompt },
            { role: "user", content: text }
          ],
        });

        const reply = response.choices[0]?.message?.content || "No response from AI.";

        await this.bot.sendMessage(chatId, reply);

        // Log assistant message
        await storage.createChatLog({
          chatId: chatId.toString(),
          role: 'assistant',
          content: reply
        });

      } catch (error: any) {
        console.error("OpenRouter API Error:", error);
        await this.bot?.sendMessage(chatId, "Sorry, I encountered an error processing your request.");
      }
    });

    this.bot.on('polling_error', (error) => {
      console.error("Telegram Polling Error:", error);
    });
  }

  async restart() {
    await this.stop();
    await this.start();
  }
}

export const botService = new BotService();
