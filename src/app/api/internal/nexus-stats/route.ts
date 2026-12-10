import { NextResponse } from 'next/server'
import pool from '@/lib/db'
import { checkInternalSecret } from '@/lib/internalAuth'

export const dynamic = 'force-dynamic'

const CATEGORIES = ['recall', 'surge', 'cipher', 'strike', 'depths'] as const
const BAND_KEYS = ['0-19', '20-39', '40-59', '60-79', '80-99', '100'] as const

interface PlayersRow {
  total: string
  new_24h: string
  new_7d: string
  trial_runs: string
}

interface ResultsRow {
  attempts_total: string
  solved_total: string
  attempts_today: string
  perfect_total: string
  active_24h: string
  active_7d: string
  playtime_seconds: string
  first_submitted_at: Date | null
  band_0: string
  band_1: string
  band_2: string
  band_3: string
  band_4: string
  band_5: string
}

interface CategoryRow {
  category: string
  attempts: string
  avg_score: string
}

const PLAYERS_SQL = `
  SELECT
    COUNT(*)::text AS total,
    COUNT(*) FILTER (WHERE created_at >= now() - interval '24 hours')::text AS new_24h,
    COUNT(*) FILTER (WHERE created_at >= now() - interval '7 days')::text AS new_7d,
    COALESCE(SUM(cardinality(trials_completed)), 0)::text AS trial_runs
  FROM players
`

const RESULTS_SQL = `
  SELECT
    COUNT(*)::text AS attempts_total,
    COUNT(*) FILTER (WHERE status = 'solved')::text AS solved_total,
    COUNT(*) FILTER (WHERE puzzle_date = (now() AT TIME ZONE 'UTC')::date)::text AS attempts_today,
    COUNT(*) FILTER (WHERE normalized_score = 100)::text AS perfect_total,
    COUNT(DISTINCT player_id) FILTER (WHERE submitted_at >= now() - interval '24 hours')::text AS active_24h,
    COUNT(DISTINCT player_id) FILTER (WHERE submitted_at >= now() - interval '7 days')::text AS active_7d,
    (COALESCE(SUM(LEAST(elapsed_ms, 900000)) FILTER (WHERE elapsed_ms > 0), 0) / 1000)::text AS playtime_seconds,
    MIN(submitted_at) AS first_submitted_at,
    COUNT(*) FILTER (WHERE normalized_score < 20)::text AS band_0,
    COUNT(*) FILTER (WHERE normalized_score >= 20 AND normalized_score < 40)::text AS band_1,
    COUNT(*) FILTER (WHERE normalized_score >= 40 AND normalized_score < 60)::text AS band_2,
    COUNT(*) FILTER (WHERE normalized_score >= 60 AND normalized_score < 80)::text AS band_3,
    COUNT(*) FILTER (WHERE normalized_score >= 80 AND normalized_score < 100)::text AS band_4,
    COUNT(*) FILTER (WHERE normalized_score = 100)::text AS band_5
  FROM daily_results
`

const CATEGORY_SQL = `
  SELECT
    category,
    COUNT(*)::text AS attempts,
    ROUND(COALESCE(AVG(normalized_score), 0)::numeric, 1)::text AS avg_score
  FROM daily_results
  GROUP BY category
`

const STREAKS_SQL = `
  SELECT COUNT(*)::text AS active_streaks
  FROM category_streaks cs
  WHERE cs.current_streak > 0
    AND EXISTS (
      SELECT 1
      FROM daily_results dr
      WHERE dr.player_id = cs.player_id
        AND dr.category = cs.category
        AND dr.normalized_score >= 15
        AND dr.puzzle_date IN (
          (now() AT TIME ZONE 'UTC')::date,
          (now() AT TIME ZONE 'UTC')::date - 1
        )
    )
`

const FULL_CLEAR_SQL = `
  SELECT COUNT(*)::text AS full_clear_days
  FROM (
    SELECT
      player_id,
      puzzle_date
    FROM daily_results
    WHERE category = ANY($1::text[])
    GROUP BY
      player_id,
      puzzle_date
    HAVING COUNT(DISTINCT category) = $2
  ) cleared
`

export async function GET(request: Request) {
  if (!checkInternalSecret(request)) {
    return NextResponse.json({ error: 'Unauthorized' }, { status: 401 })
  }

  try {
    const [playersRes, resultsRes, categoryRes, streaksRes, clearRes] =
      await Promise.all([
        pool.query<PlayersRow>(PLAYERS_SQL),
        pool.query<ResultsRow>(RESULTS_SQL),
        pool.query<CategoryRow>(CATEGORY_SQL),
        pool.query<{ active_streaks: string }>(STREAKS_SQL),
        pool.query<{ full_clear_days: string }>(FULL_CLEAR_SQL, [
          [...CATEGORIES],
          CATEGORIES.length
        ])
      ])

    const p = playersRes.rows[0]
    const r = resultsRes.rows[0]
    const byCategory = new Map(
      categoryRes.rows.map((row) => [row.category, row])
    )
    const bands = [r.band_0, r.band_1, r.band_2, r.band_3, r.band_4, r.band_5]

    const metrics: Record<string, string> = {
      attempts_total: r.attempts_total,
      solved_total: r.solved_total,
      attempts_today: r.attempts_today,
      perfect_scores_total: r.perfect_total,
      active_streaks: streaksRes.rows[0].active_streaks,
      full_clear_days_total: clearRes.rows[0].full_clear_days,
      trial_runs_total: p.trial_runs
    }
    const attemptsByCategory: Record<string, number> = {}
    for (const category of CATEGORIES) {
      const row = byCategory.get(category)
      metrics[`avg_score_${category}`] = row?.avg_score ?? '0.0'
      attemptsByCategory[category] = Number(row?.attempts ?? 0)
    }

    const scoreBands: Record<string, number> = {}
    BAND_KEYS.forEach((key, index) => {
      scoreBands[key] = Number(bands[index])
    })

    const payload = {
      schemaVersion: 1,
      app: 'daily',
      generatedAt: new Date().toISOString(),
      players: {
        total: Number(p.total),
        active24h: Number(r.active_24h),
        active7d: Number(r.active_7d),
        new24h: Number(p.new_24h),
        new7d: Number(p.new_7d)
      },
      playtime: {
        activeSeconds: r.playtime_seconds,
        trackedSince: (r.first_submitted_at ?? new Date())
          .toISOString()
          .slice(0, 10)
      },
      metrics,
      distributions: {
        attempts_by_category: attemptsByCategory,
        score_bands: scoreBands
      }
    }

    return NextResponse.json(payload, {
      status: 200,
      headers: { 'Cache-Control': 'no-store, no-cache' }
    })
  } catch (err) {
    console.error('[GET /api/internal/nexus-stats] error:', err)
    return NextResponse.json(
      { error: 'Failed to query stats' },
      { status: 500 }
    )
  }
}
