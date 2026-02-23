import type { AccessResolver } from '../../domain/services/index.js';
import type { CategoryRepository } from '../../domain/repositories/index.js';
import type { ExternalEntityRepository } from '../../domain/repositories/index.js';
import type { ChildEmailRepository } from '../../domain/repositories/index.js';
import type { IngestedEmailRepository, EmailSearchCriteria } from '../../domain/repositories/index.js';
import type { ChildEmail, IngestedEmail } from '../../domain/entities/index.js';
import type { ExternalEntityId, ChildEmailId, IngestedEmailId } from '../../shared/types/index.js';
import {
  ExternalEntityNotFoundError,
  AccessDeniedError,
  IngestedEmailNotFoundError,
} from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';

export interface ScopedSearchCriteria {
  readonly childEmailId?: ChildEmailId;
  readonly dateFrom?: Date;
  readonly dateTo?: Date;
  readonly keyword?: string;
  readonly limit?: number;
  readonly offset?: number;
}

export interface ScopedSearchResult {
  readonly emails: ReadonlyArray<IngestedEmail>;
  readonly accessibleChildEmailIds: ReadonlyArray<ChildEmailId>;
}

export class ScopedEmailAccessService {
  private readonly logger: Logger;

  constructor(
    private readonly accessResolver: AccessResolver,
    private readonly categoryRepository: CategoryRepository,
    private readonly externalEntityRepository: ExternalEntityRepository,
    private readonly childEmailRepository: ChildEmailRepository,
    private readonly ingestedEmailRepository: IngestedEmailRepository,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'ScopedEmailAccessService' });
  }

  async getAccessibleChildEmails(
    entityId: ExternalEntityId,
  ): Promise<ReadonlyArray<ChildEmail>> {
    const entity = await this.externalEntityRepository.findById(entityId);
    if (!entity) throw new ExternalEntityNotFoundError(entityId);
    if (!entity.isActive) throw new AccessDeniedError('Entity is inactive');

    const releasedCategoryIds =
      await this.externalEntityRepository.getReleasedCategoryIds(entityId);
    if (releasedCategoryIds.length === 0) return [];

    const childEmailIdSet = new Set<ChildEmailId>();
    for (const categoryId of releasedCategoryIds) {
      const ids = await this.categoryRepository.getChildEmailIds(categoryId);
      for (const id of ids) {
        childEmailIdSet.add(id);
      }
    }

    const accessibleIds: ChildEmailId[] = [];
    for (const childEmailId of childEmailIdSet) {
      const canAccess = await this.accessResolver.canAccess(entityId, childEmailId);
      if (canAccess) {
        accessibleIds.push(childEmailId);
      }
    }

    const childEmails = await Promise.all(
      accessibleIds.map((id) => this.childEmailRepository.findById(id)),
    );

    return childEmails.filter((c): c is ChildEmail => c !== null);
  }

  async searchEmails(
    entityId: ExternalEntityId,
    criteria: ScopedSearchCriteria,
  ): Promise<ScopedSearchResult> {
    const accessibleChildEmails = await this.getAccessibleChildEmails(entityId);
    const accessibleIds = accessibleChildEmails.map((c) => c.id);

    if (accessibleIds.length === 0) {
      return { emails: [], accessibleChildEmailIds: [] };
    }

    if (criteria.childEmailId) {
      if (!accessibleIds.includes(criteria.childEmailId)) {
        throw new AccessDeniedError(
          `Entity ${entityId} does not have access to child email ${criteria.childEmailId}`,
        );
      }
    }

    const searchCriteria: EmailSearchCriteria = {
      childEmailIds: criteria.childEmailId ? [criteria.childEmailId] : accessibleIds,
      dateFrom: criteria.dateFrom,
      dateTo: criteria.dateTo,
      keyword: criteria.keyword,
      limit: criteria.limit,
      offset: criteria.offset,
    };

    const emails = await this.ingestedEmailRepository.search(searchCriteria);

    this.logger.debug('Scoped email search completed', {
      entityId,
      accessibleCount: accessibleIds.length,
      resultCount: emails.length,
    });

    return { emails, accessibleChildEmailIds: accessibleIds };
  }

  async getEmail(
    entityId: ExternalEntityId,
    emailId: IngestedEmailId,
  ): Promise<IngestedEmail> {
    const email = await this.ingestedEmailRepository.findById(emailId);
    if (!email) throw new IngestedEmailNotFoundError(emailId);

    const canAccess = await this.accessResolver.canAccess(entityId, email.childEmailId);
    if (!canAccess) {
      throw new AccessDeniedError(
        `Entity ${entityId} does not have access to email ${emailId}`,
      );
    }

    return email;
  }
}
