const DASHBOARD_STORAGE_KEY = "nv-networking-progress"
const DASHBOARD_GROUP_ORDER = [
  "Start Here",
  "Business Core",
  "Technical Track",
  "Deep Dives",
  "Interview Prep",
  "Finish",
]

type Chapter = { slug: string; title: string; group: string; order: number }
type DashboardProgressMap = Record<string, boolean>

function readDashboardProgress(): DashboardProgressMap {
  try {
    const raw = localStorage.getItem(DASHBOARD_STORAGE_KEY)
    if (!raw) return {}
    const parsed = JSON.parse(raw)
    return parsed && typeof parsed === "object" ? (parsed as DashboardProgressMap) : {}
  } catch {
    return {}
  }
}

function writeDashboardProgress(map: DashboardProgressMap) {
  try {
    localStorage.setItem(DASHBOARD_STORAGE_KEY, JSON.stringify(map))
  } catch {
    /* ignore */
  }
}

function setDashboardDone(slug: string, done: boolean) {
  const map = readDashboardProgress()
  if (done) {
    map[slug] = true
  } else {
    delete map[slug]
  }
  writeDashboardProgress(map)
  window.dispatchEvent(new CustomEvent("nv-progress-changed", { detail: { slug, done } }))
}

function dashboardEl(tag: string, className?: string, text?: string): HTMLElement {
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

function buildDashboardBar(done: number, total: number): HTMLElement {
  const wrap = dashboardEl("div", "nv-bar")
  const fill = dashboardEl("div", "nv-bar-fill")
  const pct = total > 0 ? Math.round((done / total) * 100) : 0
  fill.style.width = pct + "%"
  wrap.appendChild(fill)
  return wrap
}

function renderDashboard(mount: HTMLElement, chapters: Chapter[]) {
  const progress = readDashboardProgress()
  mount.textContent = ""

  const sorted = [...chapters].sort((a, b) => a.order - b.order)
  const total = sorted.length
  const doneCount = sorted.filter((c) => progress[c.slug]).length

  const root = dashboardEl("div", "nv-dashboard-inner")

  // overall
  const overall = dashboardEl("div", "nv-overall")
  overall.appendChild(dashboardEl("h3", "nv-dashboard-title", "Ramp-up progress"))
  overall.appendChild(
    dashboardEl("div", "nv-overall-count", `${doneCount} / ${total} chapters complete`),
  )
  overall.appendChild(buildDashboardBar(doneCount, total))
  root.appendChild(overall)

  // groups
  const groups = new Map<string, Chapter[]>()
  for (const c of sorted) {
    if (!groups.has(c.group)) groups.set(c.group, [])
    groups.get(c.group)!.push(c)
  }
  const orderedGroups = [
    ...DASHBOARD_GROUP_ORDER.filter((g) => groups.has(g)),
    ...[...groups.keys()].filter((g) => !DASHBOARD_GROUP_ORDER.includes(g)),
  ]

  for (const groupName of orderedGroups) {
    const items = groups.get(groupName)!
    const gDone = items.filter((c) => progress[c.slug]).length

    const details = dashboardEl("details", "nv-group") as HTMLDetailsElement
    details.open = true

    const summary = dashboardEl("summary", "nv-group-summary")
    summary.appendChild(dashboardEl("span", "nv-group-name", groupName))
    summary.appendChild(dashboardEl("span", "nv-group-count", `${gDone}/${items.length}`))
    details.appendChild(summary)

    details.appendChild(buildDashboardBar(gDone, items.length))

    const list = dashboardEl("ul", "nv-checklist")
    for (const c of items) {
      const row = dashboardEl("li", "nv-check-row")

      const cb = document.createElement("input")
      cb.type = "checkbox"
      cb.className = "nv-check"
      cb.checked = !!progress[c.slug]
      cb.id = "nv-check-" + c.slug
      cb.addEventListener("change", () => setDashboardDone(c.slug, cb.checked))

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
  renderDashboard(mount, chapters)

  const onChange = () => renderDashboard(mount, chapters)
  window.addEventListener("nv-progress-changed", onChange)
  window.addCleanup(() => window.removeEventListener("nv-progress-changed", onChange))
})
