# replit.md

## Overview

This is a Telegram bot application built with Node.js that integrates with OpenAI/Replit AI for intelligent conversational responses. The bot is designed to assist businesses and responds in Uzbek language. The application includes a web frontend built with React for configuration and monitoring, backed by a PostgreSQL database for storing chat logs and conversation history.

## User Preferences

Preferred communication style: Simple, everyday language.

## System Architecture

### Backend Architecture
- **Runtime**: Node.js with TypeScript, using ES modules
- **Bot Framework**: node-telegram-bot-api for Telegram integration with polling mode
- **AI Integration**: OpenAI SDK configured to use Replit AI Integrations (environment variables `AI_INTEGRATIONS_OPENAI_API_KEY` and `AI_INTEGRATIONS_OPENAI_BASE_URL` are auto-set by Replit)
- **Build System**: esbuild for server bundling, Vite for client bundling
- **Entry Point**: `server/index.ts` - contains the Telegram bot logic

### Frontend Architecture
- **Framework**: React with TypeScript
- **Bundler**: Vite with HMR support
- **UI Components**: shadcn/ui (New York style) with Radix UI primitives
- **Styling**: Tailwind CSS with custom dark theme configuration
- **State Management**: TanStack React Query for server state
- **Path Aliases**: `@/` maps to `client/src/`, `@shared/` maps to `shared/`

### Database Layer
- **Database**: PostgreSQL (requires `DATABASE_URL` environment variable)
- **ORM**: Drizzle ORM with drizzle-zod for schema validation
- **Schema Location**: `shared/schema.ts`
- **Migrations**: Generated to `./migrations` directory via `drizzle-kit push`

### Project Structure
```
├── client/src/       # React frontend
├── server/           # Express server & Telegram bot
│   ├── index.ts      # Main entry point with Telegram bot
│   ├── db.ts         # Database connection
│   ├── storage.ts    # Data access layer
│   └── replit_integrations/  # AI integration modules
├── shared/           # Shared types and schema
└── migrations/       # Database migrations
```

### Design Patterns
- **Storage Pattern**: `IStorage` interface in `server/storage.ts` abstracts database operations
- **Modular AI Integrations**: Separate modules for chat, image generation, and batch processing under `server/replit_integrations/`
- **Shared Schema**: Database schema and types shared between frontend and backend via `@shared/` alias

## Bot Features

### Registration Flow
1. Bot first sends welcome message with phone request button
2. User shares phone number (mandatory)
3. Bot asks for name
4. User selects province from inline keyboard
5. AI-powered introduction based on business context

### Keyword Extraction System
Bot automatically detects and stores customer information from conversations:

| Category | Keywords (Uzbek) | Stored Field |
|----------|------------------|--------------|
| Children | o'g'lim, qizim, farzandim, bolam | hasChildren |
| Budget | pulim kam/ko'p, qimmat, arzon | budgetLevel |
| Time | vaqtim kam/ko'p, band, bo'sh | timeAvailability |
| Motivation | erinaman, dangasa, tayyorman | motivation |
| Interests | ...ga qiziqaman, yoqtiraman | interests |
| Dislikes | ...yoqmaydi, yomon | dislikes |

### Admin Panel
- `/admin` - Open admin panel (only for ADMIN_TELEGRAM_ID)
- Business info management (add/replace/delete)
- Customer analytics with AI summary
- Bot balance tracking

## External Dependencies

### Required Environment Variables
- `TELEGRAM_TOKEN` - Telegram Bot API token (required, set as secret)
- `DATABASE_URL` - PostgreSQL connection string (required)
- `AI_INTEGRATIONS_OPENAI_API_KEY` - Auto-set by Replit AI Integrations
- `AI_INTEGRATIONS_OPENAI_BASE_URL` - Auto-set by Replit AI Integrations

### Third-Party Services
- **Telegram Bot API**: For receiving and sending messages
- **Replit AI Integrations**: OpenAI-compatible API for GPT-4o model access, image generation (gpt-image-1)
- **PostgreSQL**: Primary data store for chat logs and conversations

### Key npm Dependencies
- `node-telegram-bot-api` - Telegram bot framework
- `openai` - OpenAI SDK for AI completions
- `drizzle-orm` / `drizzle-kit` - Database ORM and migrations
- `express` - Web server (for frontend serving and API routes)
- `@tanstack/react-query` - Frontend data fetching
- `shadcn/ui` components via Radix UI primitives