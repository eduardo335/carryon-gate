import {
  classifyEntityMatch,
  extractCleanExcerpt,
  hasAirlineCheckAdvice,
  hasSpecificAirlineWithLimit,
  hasWheelHandleNotice,
} from '@/lib/engine/luggage-analyzer';
import type {
  ClientArenaPayload,
  ClientLatestResponse,
  ClientMatchedEntity,
  ClientUnresolvedEntity,
  EditionBundle,
} from '@/lib/types';

export function buildClientArenaPayload(bundle: EditionBundle): ClientArenaPayload {
  const primary = bundle.questions.find((q) => q.slug === bundle.primaryQuestionSlug);
  const rawResponses = primary?.responses ?? bundle.primaryWeeklyHistory[0]?.responses ?? [];

  const latestResponses: ClientLatestResponse[] = rawResponses.map((resp) => {
    const seen = new Set<string>();
    const matchedEntities: ClientMatchedEntity[] = [];
    const unresolvedEntities: ClientUnresolvedEntity[] = [];

    for (const entity of resp.entities) {
      const cls = classifyEntityMatch(entity);
      if (cls.status === 'confirmed' && !seen.has(cls.spec.key)) {
        seen.add(cls.spec.key);
        matchedEntities.push({
          modelKey: cls.spec.key,
          entitySlug: entity.slug || cls.spec.genrankPrimarySlug,
          entityName: entity.name,
          excerpt: extractCleanExcerpt(resp.responseText, cls.spec.aliases, 150),
        });
      } else if (cls.status === 'ambiguous_sku' || cls.status === 'unverified_spec') {
        unresolvedEntities.push({
          entityName: entity.name,
          status: cls.status,
          reason: cls.reason,
        });
      }
    }

    const firstMatchedAliases = matchedEntities[0]?.entityName ? [matchedEntities[0].entityName] : [];

    return {
      modelId: resp.modelId,
      surface: resp.surface,
      weekStart: resp.weekStart || bundle.measurementWeek,
      status: resp.status,
      rawExcerpt: extractCleanExcerpt(resp.responseText, firstMatchedAliases, 180),
      hasWheelHandleNote: hasWheelHandleNotice(resp.responseText),
      hasAirlineCheckAdvice: hasAirlineCheckAdvice(resp.responseText),
      hasSpecificAirlineLimit: hasSpecificAirlineWithLimit(resp.responseText),
      matchedEntities,
      unresolvedEntities,
    };
  });

  return {
    revision: bundle.revision,
    measurementWeek: bundle.measurementWeek,
    weeksIncluded: bundle.weeksIncluded,
    primaryQuestionSlug: bundle.primaryQuestionSlug,
    primaryQuestionText: primary?.text ?? bundle.discovery.questionText,
    latestResponses,
    discovery: bundle.discovery,
  };
}
