import type { ImapClient, ImapClientFactory } from '../../application/ports/index.js';
import type { Logger } from '../../shared/logger/index.js';
import { ImapflowClient } from './imapflow-client.js';

export class ImapflowClientFactory implements ImapClientFactory {
  constructor(private readonly logger: Logger) {}

  create(): ImapClient {
    return new ImapflowClient(this.logger);
  }
}
