/** Both figures are 0 to 100. `preview` overrides the live ones while set. */
export type Sky = { usage: number; context: number }

declare module 'claude-code' {
  interface PluginState {
    sundial: { live: Sky; preview: Sky | null }
  }
}
