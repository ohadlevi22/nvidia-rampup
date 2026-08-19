const STORAGE_KEY = "nv-networking-progress"

type ProgressMap = Record<string, boolean>

function readProgress(): ProgressMap {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? (parsed as ProgressMap) : {}
  } catch {
    return {}
  }
}

function writeProgress(map: ProgressMap) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* ignore quota / disabled storage */
  }
}

function emitChanged(slug: string, done: boolean) {
  window.dispatchEvent(
    new CustomEvent("nv-progress-changed", { detail: { slug, done } }),
  )
}

function paintButton(btn: HTMLButtonElement, done: boolean) {
  btn.setAttribute("aria-pressed", done ? "true" : "false")
  btn.classList.toggle("is-done", done)
  const label = btn.querySelector(".nv-progress-label")
  if (label) label.textContent = done ? "✓ Done" : "Mark as done"
}

document.addEventListener("nav", () => {
  const buttons = Array.from(
    document.getElementsByClassName("nv-progress"),
  ) as HTMLButtonElement[]

  for (const btn of buttons) {
    const slug = btn.dataset.slug
    if (!slug) continue

    const progress = readProgress()
    paintButton(btn, !!progress[slug])

    const onClick = () => {
      const map = readProgress()
      const next = !map[slug]
      if (next) {
        map[slug] = true
      } else {
        delete map[slug]
      }
      writeProgress(map)
      paintButton(btn, next)
      emitChanged(slug, next)
    }

    btn.addEventListener("click", onClick)
    window.addCleanup(() => btn.removeEventListener("click", onClick))
  }

  // keep per-page button in sync if the dashboard (or another tab) changes it
  const onExternal = (e: Event) => {
    const detail = (e as CustomEvent).detail as { slug: string; done: boolean }
    if (!detail) return
    for (const btn of buttons) {
      if (btn.dataset.slug === detail.slug) paintButton(btn, detail.done)
    }
  }
  window.addEventListener("nv-progress-changed", onExternal)
  window.addCleanup(() => window.removeEventListener("nv-progress-changed", onExternal))
})
