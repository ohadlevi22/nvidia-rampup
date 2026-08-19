const STORAGE_KEY = "nv-networking-progress"
const GROUP_ORDER = ["Orientation", "Business & Ecosystem", "Clusters", "Deep Dives"]

type Chapter = { slug: string; title: string; group: string; order: number }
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
    /* ignore */
  }
}

function setDone(slug: string, done: boolean) {
  const map = readProgress()
  if (done) {
    map[slug] = true
  } else {
    delete map[slug]
  }
  writeProgress(map)
  window.dispatchEvent(new CustomEvent("nv-progress-changed", { detail: { slug, done } }))
}

function el(tag: string, className?: string, text?: string): HTMLElement {
  const node = document.createElement(tag)
  if (className) node.className = className
  if (text !== undefined) node.textContent = text
  return node
}

async function fetchChapters(): Promise<Chapter[]> {
  for (const url of ["./chapters.json", "/chapters.json"]) {
    try {
      const res = await fetch(url)
      if (res.ok) return (await res.json()) as Chapter[]
    } catch {
      /* try next */
    }
  }
  return []
}

function buildBar(done: number, total: number): HTMLElement {
  const wrap = el("div", "nv-bar")
  const fill = el("div", "nv-bar-fill")
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  fill.style.width = pct + "%"
  wrap.appendChild(fill)
  return wrap
}

function render(mount: HTMLElement, chapters: Chapter[]) {
  const progress = readProgress()
  mount.textContent = ""

  const sorted = [...chapters].sort((a, b) => a.order - b.order)
  const total = sorted.length
  const doneCount = sorted.filter((c) => progress[c.slug]).length

  const root = el("div", "nv-dashboard-inner")

  // overall
  const overall = el("div", "nv-overall")
  overall.appendChild(el("h3", "nv-dashboard-title", "Study Coverage"))
  overall.appendChild(el("div", "nv-overall-count", `${doneCount} / ${total} chapters done`))
  overall.appendChild(buildBar(doneCount, total))
  root.appendChild(overall)

  // groups
  const groups = new Map<string, Chapter[]>()
  for (const c of sorted) {
    if (!groups.has(c.group)) groups.set(c.group, [])
    groups.get(c.group)!.push(c)
  }
  const orderedGroups = [
    ...GROUP_ORDER.filter((g) => groups.has(g)),
    ...[...groups.keys()].filter((g) => !GROUP_ORDER.includes(g)),
  ]

  for (const groupName of orderedGroups) {
    const items = groups.get(groupName)!
    const gDone = items.filter((c) => progress[c.slug]).length

    const details = el("details", "nv-group") as HTMLDetailsElement
    details.open = true

    const summary = el("summary", "nv-group-summary")
    summary.appendChild(el("span", "nv-group-name", groupName))
    summary.appendChild(el("span", "nv-group-count", `${gDone}/${items.length}`))
    details.appendChild(summary)

    details.appendChild(buildBar(gDone, items.length))

    const list = el("ul", "nv-checklist")
    for (const c of items) {
      const row = el("li", "nv-check-row")

      const cb = document.createElement("input")
      cb.type = "checkbox"
      cb.className = "nv-check"
      cb.checked = !!progress[c.slug]
      cb.id = "nv-check-" + c.slug
      cb.addEventListener("change", () => setDone(c.slug, cb.checked))

      const link = document.createElement("a")
      link.className = "nv-check-link"
      link.href = encodeURI("/" + c.slug)
      link.textContent = c.title

      row.appendChild(cb)
      row.appendChild(link)
      list.appendChild(row)
    }
    details.appendChild(list)
    root.appendChild(details)
  }

  mount.appendChild(root)
}

document.addEventListener("nav", async () => {
  const mount = document.querySelector(".nv-dashboard") as HTMLElement | null
  if (!mount) return

  const chapters = await fetchChapters()
  render(mount, chapters)

  const onChange = () => render(mount, chapters)
  window.addEventListener("nv-progress-changed", onChange)
  window.addCleanup(() => window.removeEventListener("nv-progress-changed", onChange))
})
