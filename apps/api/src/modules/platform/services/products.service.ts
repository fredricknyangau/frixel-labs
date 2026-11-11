import { Injectable } from '@nestjs/common';
import { AppConfig } from '../../../core/config/app-config.js';
import { checkHealth, type HealthResult } from '../domain/health-check.js';
import { PRODUCTS, type ProductDefinition } from '../products.config.js';

export interface ProductStatus extends Omit<ProductDefinition, 'area'> {
  checkedAt: string;
  healthResult: HealthResult;
}

/** The registry plus a live health ping per product that has a health endpoint. Pings run in parallel. */
@Injectable()
export class ProductsService {
  constructor(private readonly config: AppConfig) {}

  async list(): Promise<ProductStatus[]> {
    const urls: Record<'academy' | 'site', string | undefined> = {
      academy: this.config.productAcademyHealthUrl,
      site: this.config.productSiteHealthUrl,
    };
    const checkedAt = new Date().toISOString();
    return Promise.all(
      PRODUCTS.map(async ({ area: _area, ...p }) => ({
        ...p,
        checkedAt,
        healthResult: p.health ? await checkHealth(urls[p.health]) : { state: 'not_configured' as const, httpStatus: null, latencyMs: null, reason: 'no health endpoint' },
      })),
    );
  }
}
