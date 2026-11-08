import { Controller, Get, UseGuards } from '@nestjs/common';
import { PermissionsGuard, RequirePermissions, SessionGuard } from '../../identity/index.js';
import { ProductsService } from '../../platform/index.js';

/** The product registry with live health. Read-only; the URLs pinged come from server configuration only. */
@Controller({ path: 'admin/products', version: '1' })
@UseGuards(SessionGuard, PermissionsGuard)
export class AdminProductsController {
  constructor(private readonly products: ProductsService) {}

  @Get()
  @RequirePermissions('platform.products:read')
  async list() {
    return { items: await this.products.list() };
  }
}
