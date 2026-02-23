import type { IngestedEmail } from '../../domain/entities/index.js';

export interface TemplateContext {
  readonly email: IngestedEmail;
  readonly metadata: Readonly<Record<string, unknown>>;
}

export interface TemplateRenderer {
  render(template: string, context: TemplateContext): string;
}
