import Handlebars from 'handlebars';
import type { TemplateRenderer, TemplateContext } from '../../application/ports/index.js';
import { RoutingRuleError } from '../../shared/errors/index.js';

export class HandlebarsTemplateRenderer implements TemplateRenderer {
  render(template: string, context: TemplateContext): string {
    try {
      const compiled = Handlebars.compile(template);
      return compiled(context);
    } catch (error) {
      const message = error instanceof Error ? error.message : String(error);
      throw new RoutingRuleError('template', `Template rendering failed: ${message}`);
    }
  }
}
