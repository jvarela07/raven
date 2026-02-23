import type { CategoryRepository } from '../../domain/repositories/index.js';
import type { ChildEmailRepository } from '../../domain/repositories/index.js';
import type { Category, CreateCategoryInput, UpdateCategoryInput, ChildEmail } from '../../domain/entities/index.js';
import type { CategoryId, ChildEmailId, ImapAccountId } from '../../shared/types/index.js';
import { CategoryNotFoundError } from '../../shared/errors/index.js';
import type { Logger } from '../../shared/logger/index.js';

export class CategoryService {
  private readonly logger: Logger;

  constructor(
    private readonly categoryRepository: CategoryRepository,
    private readonly childEmailRepository: ChildEmailRepository,
    logger: Logger,
  ) {
    this.logger = logger.child({ service: 'CategoryService' });
  }

  async createCategory(input: CreateCategoryInput): Promise<Category> {
    const category = await this.categoryRepository.create(input);
    this.logger.info('Category created', { categoryId: category.id, name: category.name });
    return category;
  }

  async getCategory(id: CategoryId): Promise<Category> {
    const category = await this.categoryRepository.findById(id);
    if (!category) throw new CategoryNotFoundError(id);
    return category;
  }

  async listCategories(): Promise<ReadonlyArray<Category>> {
    return this.categoryRepository.findAll();
  }

  async updateCategory(id: CategoryId, input: UpdateCategoryInput): Promise<Category> {
    const category = await this.categoryRepository.update(id, input);
    this.logger.info('Category updated', { categoryId: id });
    return category;
  }

  async deleteCategory(id: CategoryId): Promise<void> {
    await this.categoryRepository.delete(id);
    this.logger.info('Category deleted', { categoryId: id });
  }

  async addChildEmails(
    categoryId: CategoryId,
    childEmailIds: ReadonlyArray<ChildEmailId>,
  ): Promise<void> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    await this.categoryRepository.addChildEmails(categoryId, childEmailIds);
    this.logger.info('Child emails added to category', {
      categoryId,
      count: childEmailIds.length,
    });
  }

  async removeChildEmails(
    categoryId: CategoryId,
    childEmailIds: ReadonlyArray<ChildEmailId>,
  ): Promise<void> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    await this.categoryRepository.removeChildEmails(categoryId, childEmailIds);
    this.logger.info('Child emails removed from category', {
      categoryId,
      count: childEmailIds.length,
    });
  }

  async addChildEmailsByImapAccount(
    categoryId: CategoryId,
    imapAccountId: ImapAccountId,
  ): Promise<number> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    const childEmails = await this.childEmailRepository.findByImapAccount(imapAccountId);
    if (childEmails.length === 0) return 0;

    const ids = childEmails.map((c) => c.id);
    await this.categoryRepository.addChildEmails(categoryId, ids);

    this.logger.info('Bulk assigned child emails by IMAP account', {
      categoryId,
      imapAccountId,
      count: ids.length,
    });

    return ids.length;
  }

  async addChildEmailsByDomainPattern(
    categoryId: CategoryId,
    domainPattern: string,
  ): Promise<number> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    const allChildEmails = await this.childEmailRepository.findAll();
    const matching = allChildEmails.filter((c) =>
      this.matchesGlob(c.address.domain, domainPattern),
    );

    if (matching.length === 0) return 0;

    const ids = matching.map((c) => c.id);
    await this.categoryRepository.addChildEmails(categoryId, ids);

    this.logger.info('Bulk assigned child emails by domain pattern', {
      categoryId,
      domainPattern,
      count: ids.length,
    });

    return ids.length;
  }

  async addChildEmailsByAddressPattern(
    categoryId: CategoryId,
    addressPattern: string,
  ): Promise<number> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    const allChildEmails = await this.childEmailRepository.findAll();
    const matching = allChildEmails.filter((c) =>
      this.matchesGlob(c.address.value, addressPattern),
    );

    if (matching.length === 0) return 0;

    const ids = matching.map((c) => c.id);
    await this.categoryRepository.addChildEmails(categoryId, ids);

    this.logger.info('Bulk assigned child emails by address pattern', {
      categoryId,
      addressPattern,
      count: ids.length,
    });

    return ids.length;
  }

  async getChildEmailsInCategory(categoryId: CategoryId): Promise<ReadonlyArray<ChildEmail>> {
    const category = await this.categoryRepository.findById(categoryId);
    if (!category) throw new CategoryNotFoundError(categoryId);

    const childEmailIds = await this.categoryRepository.getChildEmailIds(categoryId);
    const childEmails = await Promise.all(
      childEmailIds.map((id) => this.childEmailRepository.findById(id)),
    );
    return childEmails.filter((c): c is ChildEmail => c !== null);
  }

  async getCategoriesForChildEmail(
    childEmailId: ChildEmailId,
  ): Promise<ReadonlyArray<Category>> {
    return this.categoryRepository.findByChildEmail(childEmailId);
  }

  private matchesGlob(value: string, pattern: string): boolean {
    const escaped = pattern.replace(/[.+^${}()|[\]\\]/g, '\\$&');
    const regex = new RegExp(`^${escaped.replace(/\*/g, '.*')}$`, 'i');
    return regex.test(value);
  }
}
