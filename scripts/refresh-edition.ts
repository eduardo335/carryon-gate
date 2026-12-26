import fs from 'node:fs/promises';
import path from 'node:path';
import { get, put } from '@vercel/blob';
import {
  fetchCategoryMatrix,
  fetchCategoryQuestions,
  fetchCompletedKoreanRuns,
  fetchQuestionResults,
} from '@/lib/genrank/client';
import { analyzeEightWeekHistory } from '@/lib/engine/luggage-analyzer';
import {
  bundlesAreEquivalent,
  isPointerRevisionNewerOrEqual,
  stripWeakEtag,
  writeFileAtomic,
  writeImmutableLocalFile,
} from '@/lib/storage/refresh-helpers';
import type { EditionBundle, EditionPointer } from '@/lib/types';
import { CATEGORY_SLUG, PRIMARY_QUESTION_SLUG } from '@/lib/utils/urls';

const POINTER_PATH = 'editions/latest.json';

async function loadEnvFile(filePath: string): Promise<void> {
  try {
    const raw = await fs.readFile(filePath, 'utf8');
    for (const line of raw.split(/\r?\n/)) {
      const trimmed = line.trim();
      if (!trimmed || trimmed.startsWith('#')) continue;
      const eqIdx = trimmed.indexOf('=');
      if (eqIdx <= 0) continue;
      const key = trimmed.slice(0, eqIdx).trim();
      const val = trimmed.slice(eqIdx + 1).trim().replace(/^['"]|['"]$/g, '');
      if (!(key in process.env) && val) {
        process.env[key] = val;
      }
    }
  } catch {
    // ignore missing env file
  }
}

function getArg(name: string): string | undefined {
  const prefix = `--${name}=`;
  const hit = process.argv.find((arg) => arg.startsWith(prefix));
  return hit ? hit.slice(prefix.length) : undefined;
}

async function buildBundleFromApi(customRev?: string): Promise<EditionBundle> {
  const runs = await fetchCompletedKoreanRuns(8);
  if (runs.length < 8) {
    throw new Error(`INSUFFICIENT_KR_RUNS:${runs.length}`);
  }

  const latestWeek = runs[0].weekStart;
  const revision = customRev || `${latestWeek}-r2`;

  console.log(`[refresh] Found ${runs.length} completed KR runs. Latest week: ${latestWeek}`);

  const questionsMeta = await fetchCategoryQuestions(CATEGORY_SLUG);
  console.log(`[refresh] Category ${CATEGORY_SLUG} has ${questionsMeta.length} questions`);

  // Fetch 8 weeks for primary carry-on question
  const primaryWeeklyHistory: EditionBundle['primaryWeeklyHistory'] = [];
  let primaryQuestionText = '출장이 잦은 사람에게 좋은 기내용 캐리어는?';

  for (const run of runs) {
    const res = await fetchQuestionResults(PRIMARY_QUESTION_SLUG, CATEGORY_SLUG, run.weekStart);
    if (res.text && res.text !== PRIMARY_QUESTION_SLUG) {
      primaryQuestionText = res.text;
    }
    primaryWeeklyHistory.push({
      weekStart: res.weekStart || run.weekStart,
      responses: res.responses,
    });
  }

  // Fetch latest week for all category questions
  const questions: EditionBundle['questions'] = [];
  for (const q of questionsMeta) {
    if (q.slug === PRIMARY_QUESTION_SLUG) {
      const first = primaryWeeklyHistory[0];
      questions.push({
        slug: q.slug,
        text: q.text || primaryQuestionText,
        categorySlug: CATEGORY_SLUG,
        weekStart: first?.weekStart || latestWeek,
        responses: first?.responses || [],
      });
      continue;
    }
    try {
      const res = await fetchQuestionResults(q.slug, CATEGORY_SLUG, latestWeek);
      questions.push({
        ...res,
        text: res.text && res.text !== q.slug ? res.text : q.text,
      });
    } catch (err) {
      const code = err instanceof Error ? err.message : 'UNKNOWN';
      if (code === 'GENRANK_HTTP_404') {
        console.warn(`[refresh] Skipping inactive question ${q.slug}: ${code}`);
      } else {
        throw new Error(`QUESTION_FETCH_FAILED:${q.slug}:${code}`);
      }
    }
  }

  const matrix = await fetchCategoryMatrix(CATEGORY_SLUG);
  const discovery = analyzeEightWeekHistory({
    questionSlug: PRIMARY_QUESTION_SLUG,
    questionText: primaryQuestionText,
    weeklyHistory: primaryWeeklyHistory,
  });

  return {
    schemaVersion: 2,
    revision,
    categorySlug: CATEGORY_SLUG,
    primaryQuestionSlug: PRIMARY_QUESTION_SLUG,
    measurementWeek: latestWeek,
    weeksIncluded: runs.map((r) => r.weekStart),
    publishedAt: new Date().toISOString(),
    questions,
    primaryWeeklyHistory,
    matrix,
    discovery,
  };
}

async function publishLocal(bundle: EditionBundle): Promise<void> {
  const baseDir = path.join(process.cwd(), 'data', 'editions');
  const bundlePath = path.join(baseDir, bundle.revision, 'bundle.json');
  const status = await writeImmutableLocalFile(bundlePath, JSON.stringify(bundle, null, 2));
  let publishedAt = bundle.publishedAt;

  if (status === 'reused') {
    const existing = JSON.parse(await fs.readFile(bundlePath, 'utf8')) as EditionBundle;
    if (!bundlesAreEquivalent(existing, bundle)) {
      throw new Error(`LOCAL_REVISION_CONTENT_MISMATCH:${bundle.revision}`);
    }
    publishedAt = existing.publishedAt;
  }

  const pointer: EditionPointer = {
    revision: bundle.revision,
    measurementWeek: bundle.measurementWeek,
    publishedAt,
    bundlePath: `editions/${bundle.revision}/bundle.json`,
  };
  await writeFileAtomic(path.join(baseDir, 'latest.json'), JSON.stringify(pointer, null, 2));
  console.log(`[refresh:local] Bundle ${bundle.revision} (${status}) and latest.json written.`);
}

async function publishBlob(bundle: EditionBundle): Promise<void> {
  const token = process.env.BLOB_READ_WRITE_TOKEN?.trim();
  if (!token) {
    throw new Error('BLOB_READ_WRITE_TOKEN_REQUIRED');
  }

  const bundlePath = `editions/${bundle.revision}/bundle.json`;
  const payload = JSON.stringify(bundle);
  let effectivePublishedAt = bundle.publishedAt;

  // Check if immutable bundle already exists
  const existingBundleRes = await get(bundlePath, { access: 'private', useCache: false, token }).catch(
    () => null,
  );

  if (existingBundleRes && existingBundleRes.statusCode === 200 && existingBundleRes.stream) {
    const reader = existingBundleRes.stream.getReader();
    const decoder = new TextDecoder();
    let existingText = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) existingText += decoder.decode(value, { stream: true });
    }
    existingText += decoder.decode();
    const existingBundle = JSON.parse(existingText) as EditionBundle;
    if (!bundlesAreEquivalent(existingBundle, bundle)) {
      throw new Error(`BLOB_REVISION_CONTENT_MISMATCH:${bundle.revision}`);
    }
    effectivePublishedAt = existingBundle.publishedAt;
    console.log(`[refresh:blob] Reusing existing immutable bundle ${bundlePath}`);
  } else {
    await put(bundlePath, payload, {
      access: 'private',
      allowOverwrite: false,
      contentType: 'application/json; charset=utf-8',
      token,
    });
    console.log(`[refresh:blob] Uploaded immutable bundle ${bundlePath}`);
  }

  // Read current pointer with ETag
  const currentPointerRes = await get(POINTER_PATH, {
    access: 'private',
    useCache: false,
    token,
  }).catch(() => null);

  let currentPointer: EditionPointer | null = null;
  let currentEtag: string | undefined;

  if (currentPointerRes && currentPointerRes.statusCode === 200 && currentPointerRes.stream) {
    const reader = currentPointerRes.stream.getReader();
    const decoder = new TextDecoder();
    let pointerText = '';
    while (true) {
      const { done, value } = await reader.read();
      if (done) break;
      if (value) pointerText += decoder.decode(value, { stream: true });
    }
    pointerText += decoder.decode();
    currentPointer = JSON.parse(pointerText) as EditionPointer;
    currentEtag = stripWeakEtag(currentPointerRes.blob?.etag);
  }

  if (
    currentPointer &&
    !isPointerRevisionNewerOrEqual(bundle.measurementWeek, currentPointer.measurementWeek)
  ) {
    console.log(
      `[refresh:blob] Keeping newer pointer ${currentPointer.revision} (${currentPointer.measurementWeek})`,
    );
    return;
  }

  const nextPointer: EditionPointer = {
    revision: bundle.revision,
    measurementWeek: bundle.measurementWeek,
    publishedAt: effectivePublishedAt,
    bundlePath,
  };

  await put(POINTER_PATH, JSON.stringify(nextPointer), {
    access: 'private',
    allowOverwrite: true,
    contentType: 'application/json; charset=utf-8',
    token,
    ...(currentEtag ? { ifMatch: currentEtag } : {}),
  });
  console.log(`[refresh:blob] Updated pointer ${POINTER_PATH} -> ${nextPointer.revision}`);
}

function printSummary(bundle: EditionBundle): void {
  const d = bundle.discovery;
  console.log('--- 8-WEEK AUDITED DISCOVERY SUMMARY ---');
  console.log(`Revision: ${bundle.revision} (weeks: ${bundle.weeksIncluded.length})`);
  console.log(`Questions loaded: ${bundle.questions.length}`);
  console.log(`Matrix rows: ${bundle.matrix.rows.length}`);
  console.log(`OK responses (primary 8w): ${d.totalOkResponses}`);
  console.log(`Total extracted entities: ${d.totalExtractedEntities}`);
  console.log(`Responses w/ confirmed SKU: ${d.responsesWithConfirmedSku}/${d.totalOkResponses}`);
  console.log(`Confirmed SKU mentions: ${d.confirmedSkuMentions} (ambiguous: ${d.ambiguousSkuMentions}, unverified spec: ${d.unverifiedSpecMentions})`);
  console.log(`US oversize responses (confirmed SKU): ${d.usOversizeResponseCount}/${d.totalOkResponses} (${d.usOversizeResponseRate}%)`);
  console.log(`Wheel/handle omission: ${d.wheelHandleOmissionCount}/${d.totalOkResponses} (${d.wheelHandleOmissionRate}%)`);
  console.log(`Airline check advised: ${d.airlineCheckAdvisedCount}/${d.totalOkResponses} (${d.airlineCheckAdvisedRate}%)`);
  console.log(`Specific airline named: ${d.specificAirlineNamedCount}/${d.totalOkResponses} (${d.specificAirlineNamedRate}%)`);
  console.log(`Specific airline + limit: ${d.specificAirlineWithLimitCount}/${d.totalOkResponses} (${d.specificAirlineWithLimitRate}%)`);
  for (const code of ['korean-air', 'peach', 'jeju-air', 'airasia', 'ana']) {
    const stat = d.airlinePassStats.find((s) => s.airlineCode === code);
    if (stat) {
      console.log(`  ${stat.airlineNameKo}: exact=${stat.passCount} advisory=${stat.advisoryCount} fail=${stat.failOversizeCount} / ${stat.totalCatalogMentions} (official=${stat.officialPassRate}%)`);
    }
  }
  console.log('Confirmed model mentions:');
  for (const m of d.modelMentions.filter((x) => x.mentions8w > 0)) {
    console.log(`  #${m.mentionRank} ${m.nameKo}: ${m.mentions8w}`);
  }
}

async function main(): Promise<void> {
  await loadEnvFile(path.join(process.cwd(), '.env.local'));
  await loadEnvFile(path.join(process.cwd(), '.env'));
  await loadEnvFile(path.resolve(process.cwd(), '..', '.env'));

  const target = getArg('target') || 'local';
  const fromLocal = getArg('from-local');
  const reanalyzeLocal = getArg('reanalyze-local');
  const customRev = getArg('rev');

  let bundle: EditionBundle;
  if (reanalyzeLocal) {
    const resolved = path.resolve(process.cwd(), reanalyzeLocal);
    const raw = await fs.readFile(resolved, 'utf8');
    const source = JSON.parse(raw) as EditionBundle;
    const discovery = analyzeEightWeekHistory({
      questionSlug: source.primaryQuestionSlug,
      questionText: source.discovery.questionText,
      weeklyHistory: source.primaryWeeklyHistory,
    });
    bundle = {
      ...source,
      schemaVersion: 2,
      revision: customRev || `${source.measurementWeek}-r2`,
      publishedAt: new Date().toISOString(),
      discovery,
    };
    delete bundle.storageSource;
    console.log(`[refresh] Re-analyzed local bundle ${source.revision} -> ${bundle.revision}`);
  } else if (fromLocal) {
    const resolved = path.resolve(process.cwd(), fromLocal);
    const raw = await fs.readFile(resolved, 'utf8');
    bundle = JSON.parse(raw) as EditionBundle;
    delete bundle.storageSource;
    console.log(`[refresh] Loaded local bundle ${bundle.revision} from ${fromLocal}`);
  } else {
    bundle = await buildBundleFromApi(customRev);
  }

  printSummary(bundle);

  if (target === 'local') {
    await publishLocal(bundle);
  } else if (target === 'blob') {
    await publishBlob(bundle);
  } else {
    throw new Error(`UNKNOWN_TARGET:${target}`);
  }
}

main().catch((err) => {
  const message = err instanceof Error ? err.message : 'REFRESH_FAILED';
  console.error(`[refresh] FAILED: ${message}`);
  process.exit(1);
});
