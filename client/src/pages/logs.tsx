import { useChatLogs } from "@/hooks/use-bot-settings";
import { format } from "date-fns";
import { Loader2, MessageSquare, User, Bot, Clock, Search } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from "@/components/ui/card";
import { Input } from "@/components/ui/input";
import { Badge } from "@/components/ui/badge";
import { useState } from "react";
import { motion } from "framer-motion";

export default function LogsPage() {
  const { data: logs, isLoading } = useChatLogs();
  const [search, setSearch] = useState("");

  const filteredLogs = logs?.filter(
    (log) => 
      log.content.toLowerCase().includes(search.toLowerCase()) || 
      log.chatId.includes(search)
  );

  if (isLoading) {
    return (
      <div className="h-[50vh] flex items-center justify-center">
        <Loader2 className="w-8 h-8 animate-spin text-muted-foreground" />
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div className="flex flex-col gap-2">
          <h2 className="text-3xl font-display font-bold text-white">Chat Logs</h2>
          <p className="text-muted-foreground">Monitor conversations between users and your bot.</p>
        </div>
        
        <div className="relative w-full md:w-72">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-muted-foreground" />
          <Input 
            placeholder="Search content or Chat ID..." 
            className="pl-9 bg-card/50 border-white/10 rounded-xl"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      <Card className="bg-card/50 backdrop-blur-sm border-white/10">
        <CardHeader>
          <CardTitle className="text-lg font-medium">Recent Activity</CardTitle>
          <CardDescription>
            Showing {filteredLogs?.length || 0} messages
          </CardDescription>
        </CardHeader>
        <CardContent className="p-0">
          <div className="divide-y divide-white/5">
            {filteredLogs?.length === 0 ? (
              <div className="p-12 text-center text-muted-foreground">
                <MessageSquare className="w-12 h-12 mx-auto mb-4 opacity-20" />
                <p>No logs found matching your criteria.</p>
              </div>
            ) : (
              filteredLogs?.map((log, i) => (
                <motion.div 
                  initial={{ opacity: 0, x: -10 }}
                  animate={{ opacity: 1, x: 0 }}
                  transition={{ duration: 0.3, delay: i * 0.05 }}
                  key={log.id} 
                  className="p-4 hover:bg-white/5 transition-colors group"
                >
                  <div className="flex flex-col md:flex-row gap-4">
                    {/* Meta info */}
                    <div className="md:w-48 flex-shrink-0 flex md:flex-col items-center md:items-start justify-between gap-2">
                      <div className="flex items-center gap-2">
                        <Badge 
                          variant="outline" 
                          className={`
                            rounded-md px-2 py-1 border-0
                            ${log.role === 'assistant' 
                              ? 'bg-primary/10 text-primary' 
                              : 'bg-indigo-500/10 text-indigo-400'}
                          `}
                        >
                          {log.role === 'assistant' ? (
                            <><Bot className="w-3 h-3 mr-1" /> BOT</>
                          ) : (
                            <><User className="w-3 h-3 mr-1" /> USER</>
                          )}
                        </Badge>
                      </div>
                      
                      <div className="flex items-center gap-1.5 text-xs text-muted-foreground">
                        <Clock className="w-3 h-3" />
                        {log.timestamp ? format(new Date(log.timestamp), "MMM d, HH:mm") : 'N/A'}
                      </div>
                    </div>

                    {/* Content */}
                    <div className="flex-1 min-w-0">
                      <div className="text-xs text-muted-foreground mb-1 font-mono opacity-50">
                        ID: {log.chatId}
                      </div>
                      <p className="text-sm leading-relaxed whitespace-pre-wrap break-words text-foreground/90">
                        {log.content}
                      </p>
                    </div>
                  </div>
                </motion.div>
              ))
            )}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
