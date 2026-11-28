# Sundial: a forest theme for Claude

A living sky behind the Claude desktop app.

- **The sun tracks your usage limit.** It rises at dawn when your 5-hour window is empty, crosses a clear blue midday sky, and sets into dusk and stars as the window fills.
- **The forest tracks your context window.** Trees sprout on bare hills and spread across three ridges as the context fills. A giant redwood grows in the middle the whole way, and above 90% birds arrive and circle its crown.

## Install

At the prompt of a Claude Code terminal session:

```
/plugin install sundial --marketplace GuavaKhan/claude-forest-theme
```

Answer `y` to add the marketplace, then press Enter to pick the user scope.

From a shell:

```
claude plugin install sundial --marketplace GuavaKhan/claude-forest-theme
```

In the desktop app, where `/plugin` does not run: click **+** next to the prompt box, then **Plugins**, **Add marketplace** with `GuavaKhan/claude-forest-theme`, then **Add plugin**.

## Use

- `/sundial` shows what the sky is showing right now.
- `/sundial <usage> <context>` previews a state, for example `/sundial 50 95` for midday with birds.
- `/sundial off` goes back to your live numbers.
