import type { IngestedEmail } from '../entities/index.js';
import type { MatchCondition, MatchCriteria } from '../value-objects/index.js';
import { MatchField, MatchType, LogicalOperator } from '../value-objects/index.js';
import { validateRegexSafety } from './regex-validator.js';

function getFieldValue(email: IngestedEmail, condition: MatchCondition): string {
  switch (condition.field) {
    case MatchField.SENDER:
      return email.sender;
    case MatchField.RECIPIENT:
      return email.recipients.join(', ');
    case MatchField.SUBJECT:
      return email.subject;
    case MatchField.BODY:
      return email.bodyText ?? '';
    case MatchField.HEADER:
      return condition.headerName ? (email.headers[condition.headerName] ?? '') : '';
    default: {
      const _exhaustive: never = condition.field;
      return _exhaustive;
    }
  }
}

function evaluateCondition(email: IngestedEmail, condition: MatchCondition): boolean {
  const fieldValue = getFieldValue(email, condition);

  switch (condition.matchType) {
    case MatchType.EXACT:
      return fieldValue.toLowerCase() === condition.value.toLowerCase();
    case MatchType.CONTAINS:
      return fieldValue.toLowerCase().includes(condition.value.toLowerCase());
    case MatchType.REGEX: {
      const result = validateRegexSafety(condition.value);
      if (!result.ok) {
        return false;
      }
      return result.value.test(fieldValue);
    }
    default: {
      const _exhaustive: never = condition.matchType;
      return _exhaustive;
    }
  }
}

export function evaluateMatchCriteria(email: IngestedEmail, criteria: MatchCriteria): boolean {
  const { operator, conditions } = criteria;

  if (conditions.length === 0) {
    return false;
  }

  switch (operator) {
    case LogicalOperator.AND:
      return conditions.every((condition) => evaluateCondition(email, condition));
    case LogicalOperator.OR:
      return conditions.some((condition) => evaluateCondition(email, condition));
    default: {
      const _exhaustive: never = operator;
      return _exhaustive;
    }
  }
}
