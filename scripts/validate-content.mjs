import fs from "node:fs"
import path from "node:path"
import matter from "gray-matter"

const root = process.cwd()
const contentDir = path.join(root, "content")

function walk(dir) {
  return fs.readdirSync(dir, { withFileTypes: true }).flatMap((entry) => {
    const fullPath = path.join(dir, entry.name)
    return entry.isDirectory() ? walk(fullPath) : [fullPath]
  })
}

function slugifyFilePath(filePath) {
  return filePath
    .replace(/\\/g, "/")
    .replace(/\.(md|html)$/i, "")
    .split("/")
    .map((segment) =>
      segment
        .replace(/\s/g, "-")
        .replace(/&/g, "-and-")
        .replace(/%/g, "-percent")
        .replace(/[?#]/g, ""),
    )
    .join("/")
    .replace(/\/$/, "")
}

function canonicalTarget(raw) {
  const withoutAlias = raw.split("|")[0]
  const withoutHeading = withoutAlias.split("#")[0].trim()
  if (!withoutHeading) return null

  let decoded = withoutHeading
  try {
    decoded = decodeURI(decoded)
  } catch {
    // Let the existence check report an invalid target below.
  }

  return decoded.replace(/^\.\//, "").replace(/^\//, "").replace(/\.md$/i, "").replace(/\\/g, "/")
}

const markdownFiles = walk(contentDir).filter((file) => file.endsWith(".md"))
const knownTargets = new Set()
const knownSlugs = new Set()
const documents = []

for (const file of markdownFiles) {
  const relative = path.relative(contentDir, file).replace(/\\/g, "/")
  const relativeWithoutExt = relative.replace(/\.md$/i, "")
  const basename = path.posix.basename(relativeWithoutExt)
  const parsed = matter(fs.readFileSync(file, "utf8"))

  knownTargets.add(relativeWithoutExt.toLowerCase())
  knownTargets.add(basename.toLowerCase())
  if (typeof parsed.data.title === "string") {
    knownTargets.add(parsed.data.title.toLowerCase())
  }
  knownSlugs.add(slugifyFilePath(relative))
  documents.push({ file, relative, body: parsed.content })
}

const errors = []
const wikilinkPattern = /\[\[([^\]]+)\]\]/g

for (const document of documents) {
  for (const match of document.body.matchAll(wikilinkPattern)) {
    const target = canonicalTarget(match[1])
    if (!target || /^(https?:|mailto:)/i.test(target)) continue

    const normalized = target.toLowerCase()
    const basename = path.posix.basename(normalized)
    if (!knownTargets.has(normalized) && !knownTargets.has(basename)) {
      errors.push(`${document.relative}: unresolved wikilink [[${match[1]}]]`)
    }
  }
}

const chaptersPath = path.join(contentDir, "chapters.json")
const chapters = JSON.parse(fs.readFileSync(chaptersPath, "utf8"))
const seenSlugs = new Set()
const seenOrders = new Set()

for (const chapter of chapters) {
  if (!chapter.slug || !chapter.title || !chapter.group || !Number.isInteger(chapter.order)) {
    errors.push(`chapters.json: invalid chapter entry ${JSON.stringify(chapter)}`)
    continue
  }
  if (seenSlugs.has(chapter.slug)) errors.push(`chapters.json: duplicate slug ${chapter.slug}`)
  if (seenOrders.has(chapter.order)) errors.push(`chapters.json: duplicate order ${chapter.order}`)
  if (!knownSlugs.has(chapter.slug))
    errors.push(`chapters.json: slug has no markdown page: ${chapter.slug}`)
  seenSlugs.add(chapter.slug)
  seenOrders.add(chapter.order)
}

const expectedOrders = Array.from({ length: chapters.length }, (_, index) => index + 1)
const actualOrders = chapters.map((chapter) => chapter.order).sort((a, b) => a - b)
if (JSON.stringify(actualOrders) !== JSON.stringify(expectedOrders)) {
  errors.push("chapters.json: order values must be contiguous from 1")
}

if (errors.length > 0) {
  console.error(errors.join("\n"))
  process.exitCode = 1
} else {
  console.log(
    `Content validation passed: ${markdownFiles.length} pages, ${chapters.length} tracked chapters.`,
  )
}
