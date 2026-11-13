import { Module } from '@nestjs/common';
import { AppConfig } from '../../core/config/app-config.js';
import { ProductsService } from './services/products.service.js';
import { AuditService } from './services/audit.service.js';
import { MessagesAdminService } from './services/messages-admin.service.js';
import { OutboxService } from './services/outbox.service.js';
import { OutboxWorker } from './services/outbox.worker.js';
import { LogEmailProvider, NoEmailProvider, NoTelegramProvider } from './providers/fallback.providers.js';
import { GmailProvider } from './providers/gmail.provider.js';
import { TelegramBotProvider } from './providers/telegram.provider.js';
import { EMAIL_PROVIDER, TELEGRAM_PROVIDER, type EmailProvider, type TelegramProvider } from './providers/types.js';

/**
 * Cross-cutting platform services (ADR-0020, ADR-0023). Depends on no other domain module.
 * The providers are chosen from configuration here and replaced by fakes in tests through DI.
 */
@Module({
  providers: [
    AuditService,
    ProductsService,
    OutboxService,
    OutboxWorker,
    MessagesAdminService,
    {
      provide: EMAIL_PROVIDER,
      inject: [AppConfig],
      useFactory: (config: AppConfig): EmailProvider => {
        if (config.emailProvider === 'gmail') {
          // Startup validation guarantees all four are set when EMAIL_PROVIDER=gmail.
          return new GmailProvider({ sender: config.gmailSender!, clientId: config.gmailClientId!, clientSecret: config.gmailClientSecret!, refreshToken: config.gmailRefreshToken! });
        }
        return config.emailProvider === 'log' ? new LogEmailProvider() : new NoEmailProvider();
      },
    },
    {
      provide: TELEGRAM_PROVIDER,
      inject: [AppConfig],
      useFactory: (config: AppConfig): TelegramProvider =>
        config.telegramBotToken && config.telegramChatId ? new TelegramBotProvider(config.telegramBotToken, config.telegramChatId) : new NoTelegramProvider(),
    },
  ],
  exports: [AuditService, ProductsService, OutboxService, OutboxWorker, MessagesAdminService],
})
export class PlatformModule {}
