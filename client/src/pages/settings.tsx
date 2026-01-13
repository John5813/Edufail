import { useBotSettings } from "@/hooks/use-bot-settings";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { insertBotSettingsSchema, type InsertBotSettings } from "@shared/schema";
import { useEffect } from "react";
import { motion } from "framer-motion";
import { Save, Loader2, Bot, Power, Key } from "lucide-react";

import {
  Form,
  FormControl,
  FormDescription,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/components/ui/form";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Switch } from "@/components/ui/switch";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";

export default function SettingsPage() {
  const { settings, isLoading, updateSettings, isUpdating } = useBotSettings();

  const form = useForm<InsertBotSettings>({
    resolver: zodResolver(insertBotSettingsSchema),
    defaultValues: {
      telegramToken: "",
      openRouterApiKey: "",
      systemPrompt: "You are a helpful assistant.",
      model: "openai/gpt-3.5-turbo",
      isActive: false,
    },
  });

  useEffect(() => {
    if (settings) {
      form.reset({
        telegramToken: settings.telegramToken,
        openRouterApiKey: settings.openRouterApiKey,
        systemPrompt: settings.systemPrompt,
        model: settings.model,
        isActive: settings.isActive,
      });
    }
  }, [settings, form]);

  const onSubmit = (data: InsertBotSettings) => {
    updateSettings(data);
  };

  if (isLoading) {
    return (
      <div className="h-[50vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col gap-2">
        <h2 className="text-3xl font-display font-bold text-white">Bot Configuration</h2>
        <p className="text-muted-foreground">Manage your Telegram bot credentials and AI behavior.</p>
      </div>

      <Form {...form}>
        <form onSubmit={form.handleSubmit(onSubmit)} className="space-y-6">
          
          <div className="grid gap-6 grid-cols-1 lg:grid-cols-3">
            {/* Status Card */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.3 }}
              className="lg:col-span-3"
            >
              <Card className="bg-card/50 backdrop-blur-sm border-white/10 overflow-hidden relative">
                <div className="absolute top-0 right-0 p-32 bg-primary/5 blur-[100px] rounded-full pointer-events-none" />
                <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-4">
                  <div className="space-y-1">
                    <CardTitle className="text-xl">Bot Status</CardTitle>
                    <CardDescription>Control whether your bot is currently active and responding.</CardDescription>
                  </div>
                  <FormField
                    control={form.control}
                    name="isActive"
                    render={({ field }) => (
                      <FormItem className="flex flex-row items-center space-x-3 space-y-0">
                        <FormControl>
                          <Switch
                            checked={field.value}
                            onCheckedChange={field.onChange}
                            className="data-[state=checked]:bg-emerald-500"
                          />
                        </FormControl>
                        <FormLabel className="font-medium">
                          {field.value ? (
                            <span className="text-emerald-500 flex items-center gap-1.5 bg-emerald-500/10 px-2 py-1 rounded-md text-xs">
                              <Power className="w-3 h-3" /> ACTIVE
                            </span>
                          ) : (
                            <span className="text-muted-foreground flex items-center gap-1.5 bg-white/5 px-2 py-1 rounded-md text-xs">
                              <Power className="w-3 h-3" /> PAUSED
                            </span>
                          )}
                        </FormLabel>
                      </FormItem>
                    )}
                  />
                </CardHeader>
              </Card>
            </motion.div>

            {/* Credentials Column */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.1 }}
              className="lg:col-span-1 space-y-6"
            >
              <Card className="bg-card/50 backdrop-blur-sm border-white/10 h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Key className="w-5 h-5 text-primary" /> Credentials
                  </CardTitle>
                  <CardDescription>API keys for external services.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="telegramToken"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Telegram Bot Token</FormLabel>
                        <FormControl>
                          <Input 
                            type="password" 
                            placeholder="123456:ABC-DEF..." 
                            className="bg-background/50 border-white/10 focus:border-primary/50"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="openRouterApiKey"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>OpenRouter API Key</FormLabel>
                        <FormControl>
                          <Input 
                            type="password" 
                            placeholder="sk-or-v1-..." 
                            className="bg-background/50 border-white/10 focus:border-primary/50"
                            {...field} 
                          />
                        </FormControl>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </motion.div>

            {/* Behavior Column */}
            <motion.div 
              initial={{ opacity: 0, y: 20 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ duration: 0.4, delay: 0.2 }}
              className="lg:col-span-2 space-y-6"
            >
              <Card className="bg-card/50 backdrop-blur-sm border-white/10 h-full">
                <CardHeader>
                  <CardTitle className="flex items-center gap-2">
                    <Bot className="w-5 h-5 text-primary" /> AI Personality
                  </CardTitle>
                  <CardDescription>Define how the bot behaves and which model it uses.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                  <FormField
                    control={form.control}
                    name="model"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>Model</FormLabel>
                        <FormControl>
                          <Input 
                            placeholder="openai/gpt-3.5-turbo" 
                            className="bg-background/50 border-white/10 focus:border-primary/50 font-mono text-sm"
                            {...field} 
                          />
                        </FormControl>
                        <FormDescription>
                          Example: <code>openai/gpt-4o</code>, <code>anthropic/claude-3-opus</code>
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                  <FormField
                    control={form.control}
                    name="systemPrompt"
                    render={({ field }) => (
                      <FormItem>
                        <FormLabel>System Prompt</FormLabel>
                        <FormControl>
                          <Textarea
                            placeholder="You are a helpful assistant..."
                            className="min-h-[150px] bg-background/50 border-white/10 focus:border-primary/50 resize-none leading-relaxed"
                            {...field}
                          />
                        </FormControl>
                        <FormDescription>
                          Instructions that define the bot's behavior, tone, and constraints.
                        </FormDescription>
                        <FormMessage />
                      </FormItem>
                    )}
                  />
                </CardContent>
              </Card>
            </motion.div>
          </div>

          <div className="flex justify-end pt-4">
            <Button 
              type="submit" 
              disabled={isUpdating}
              className="w-full md:w-auto px-8 py-6 text-base font-medium rounded-xl shadow-lg shadow-primary/20 transition-all hover:-translate-y-0.5"
            >
              {isUpdating ? (
                <>
                  <Loader2 className="mr-2 h-5 w-5 animate-spin" />
                  Saving Changes...
                </>
              ) : (
                <>
                  <Save className="mr-2 h-5 w-5" />
                  Save Configuration
                </>
              )}
            </Button>
          </div>
        </form>
      </Form>
    </div>
  );
}
