/**
 * PUBLIC INTERFACE of the Platform module (ADR-0020). Other modules import ONLY from here.
 */
export { PlatformModule } from './platform.module.js';
export { AuditService, AUDIT_DEFAULT_LIMIT, AUDIT_MAX_LIMIT } from './services/audit.service.js';
export type { AuditContext, AuditEventInput, AuditEventRecord, AuditListQuery } from './services/audit.service.js';
export { ProductsService } from './services/products.service.js';
export type { ProductStatus } from './services/products.service.js';
export { buildRegistry } from './domain/registry.js';
export type { RegistryArea, RegistryNavItem } from './domain/registry.js';
export { maskEmail, maskEmailsDeep, maskEmailsInText } from './domain/mask-email.js';
export { windowBounds, zeroFill, waitingLabel, nairobiDayStart } from './domain/nairobi-days.js';
export type { WindowBounds, DayRow } from './domain/nairobi-days.js';
export { PRODUCTS, PLATFORM_AREA } from './products.config.js';
export type { ProductDefinition, AreaDefinition, NavItemDefinition } from './products.config.js';
export { OutboxService, MESSAGE_KINDS } from './services/outbox.service.js';
export type { MessageKind, EnqueueResult, TemplateContext, TickResult } from './services/outbox.service.js';
export { OutboxWorker } from './services/outbox.worker.js';
export type { MaintenanceTask } from './services/outbox.worker.js';
export { MessagesAdminService } from './services/messages-admin.service.js';
export type { MessageView, MessageStatusFilter } from './services/messages-admin.service.js';
export { EMAIL_PROVIDER, TELEGRAM_PROVIDER } from './providers/types.js';
export type { EmailProvider, TelegramProvider, EmailMessage, SendMeta, SendResult } from './providers/types.js';
export * from './templates/index.js';
export { firstName } from './templates/html.js';
