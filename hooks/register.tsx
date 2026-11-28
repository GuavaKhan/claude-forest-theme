import { atom, read, update } from 'claude-code'
import type { Register, SessionContextUsage, SessionRateLimit, ThemeSetArgs } from 'claude-code'

import type { Sky } from '../types'
import { makeColors } from './make-colors.js'
import { describe, drawSky } from './sky'

const PLUGIN = 'sundial'
const live = atom({ plugin: 'sundial', key: 'live' } as const, { usage: 0, context: 0 })
const preview = atom({ plugin: 'sundial', key: 'preview' } as const, null)

// Warm daylight in light mode, twilight in dark mode.
const { theme, problems } = makeColors({
  label: 'Sundial',
  roles: { accent: '#d9772b', danger: '#c0392b', success: '#4f8a3c', warning: '#c48a16', pro: '#6a5acd' },
  light: {
    gray: {
      anchors: {
        'surface-0': '#eee6da',
        'surface-1': '#f5efe6',
        'surface-2': '#fbf7f1',
        'text-primary': '#22252e',
        'text-secondary': '#474b57',
        'text-muted': '#5e6270',
      },
    },
  },
  dark: {
    gray: {
      anchors: {
        'surface-0': '#141729',
        'surface-1': '#1b1f34',
        'surface-2': '#22273e',
        'surface-3': '#282d45',
        'text-primary': '#f1ede6',
        'text-secondary': '#cdc8c0',
        'text-muted': '#a9a49c',
      },
    },
  },
})

const LOOK: ThemeSetArgs = {
  colors: theme,
  backdrop: { scene: 'sky', glass: { blur: 18, opacity: 0.55 } },
}

/** The 5-hour window if there is one, else the fullest window reported. */
function usageOf(limits: SessionRateLimit[]): number {
  const fiveHour = limits.find(l => l.kind === 'five_hour')
  if (fiveHour) return fiveHour.percentUsed
  return limits.reduce((n, l) => Math.max(n, l.percentUsed), 0)
}

function contextOf(ctx: SessionContextUsage): number {
  if (ctx.percent !== undefined) return ctx.percent
  if (ctx.tokens !== undefined && ctx.window > 0) return (ctx.tokens / ctx.window) * 100
  return 0
}

export const register: Register = on => {
  on('session.start', async ($, e, next) => {
    const unpainted = problems.find(line => line.startsWith("Desktop won't paint"))
    if (unpainted !== undefined) $.ui.toast(unpainted)

    await $.command.register({
      name: 'sundial',
      description: 'Show the sky, or preview it: /sundial <usage%> <context%>, /sundial off',
    })

    try {
      const now = await $.session.usage()
      await update($, live, () => ({ usage: usageOf(now.rateLimits), context: contextOf(now.context) }))
    } catch (error) {
      $.ui.log(`sundial: no usage yet (${String(error)})`)
    }

    const set = await $.theme.set(LOOK)
    if (!set.isDrawn) $.ui.status(set.reason)

    return next(e)
  })

  on('session.measure', async ($, e, next) => {
    const sky: Sky = { usage: usageOf(e.rateLimits), context: contextOf(e.context) }
    await update($, live, () => sky)
    $.ui.invalidate("ui.render")
    return next(e)
  })

  on('command.run', { command: 'sundial' }, async ($, e) => {
    const args = e.args.trim()

    if (args === 'off') {
      await update($, preview, () => null)
      $.ui.invalidate("ui.render")
      const sky = await read($, live)
      return { text: `Preview off. Live sky: ${describe(sky.usage, sky.context)} (usage ${Math.round(sky.usage)}%, context ${Math.round(sky.context)}%).` }
    }

    const nums = args.split(/\s+/).filter(Boolean).map(Number)
    if (nums.length === 2 && nums.every(n => Number.isFinite(n))) {
      const sky: Sky = { usage: Math.min(100, Math.max(0, nums[0])), context: Math.min(100, Math.max(0, nums[1])) }
      await update($, preview, () => sky)
      $.ui.invalidate("ui.render")
      return { text: `Previewing: ${describe(sky.usage, sky.context)}. Run /sundial off to go back to live.` }
    }

    const shown = (await read($, preview)) ?? (await read($, live))
    return {
      text: `${describe(shown.usage, shown.context)}: usage ${Math.round(shown.usage)}% (sun), context ${Math.round(shown.context)}% (forest). Preview with /sundial <usage> <context>.`,
    }
  })

  on('ui.render', { component: 'Backdrop' }, async ($, e, next) => {
    if (e.surface !== 'desktop' && e.surface !== 'mobile') return next(e)
    if (e.props.plugin !== PLUGIN) return next(e)

    const sky = (await read($, preview)) ?? (await read($, live))
    const { Svg } = $.ui.resolve(e)

    return <Svg source={drawSky(sky.usage, sky.context)} alt={`A sky: ${describe(sky.usage, sky.context)}`} isInteractive />
  })
}
