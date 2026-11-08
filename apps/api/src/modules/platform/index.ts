/**
 * PUBLIC INTERFACE of the Platform module (ADR-0020). Other modules import ONLY from here.
 */
export { PlatformModule } from './platform.module.js';
export { AuditService, AUDIT_DEFAULT_LIMIT, AUDIT_MAX_LIMIT } from './services/audit.service.js';
export type { AuditContext, AuditEventInput, AuditEventRecord, AuditListQuery } from './services/audit.service.js';
