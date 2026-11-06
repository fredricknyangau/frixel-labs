import { Controller, Get, Param, Query } from '@nestjs/common';
import { PageQueryDto } from '../dto/page-query.dto.js';
import { CatalogueService } from '../services/catalogue.service.js';

/** PUBLIC (no guard): marketing pages and logged-out visitors read this. Metadata only. */
@Controller({ path: 'catalogue', version: '1' })
export class CatalogueController {
  constructor(private readonly catalogue: CatalogueService) {}

  @Get('paths')
  paths(@Query() q: PageQueryDto) {
    return this.catalogue.listPaths(q.limit, q.offset);
  }

  @Get('paths/:slug')
  path(@Param('slug') slug: string) {
    return this.catalogue.getPath(slug);
  }

  @Get('courses')
  courses(@Query() q: PageQueryDto) {
    return this.catalogue.listCourses(q.limit, q.offset);
  }

  @Get('courses/:slug')
  course(@Param('slug') slug: string) {
    return this.catalogue.getCourse(slug);
  }
}
