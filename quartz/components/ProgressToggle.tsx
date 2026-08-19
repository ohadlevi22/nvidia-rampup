// @ts-ignore
import progressScript from "./scripts/progress.inline"
import progressStyle from "./styles/progress.scss"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { classNames } from "../util/lang"

const ProgressToggle: QuartzComponent = ({ fileData, displayClass }: QuartzComponentProps) => {
  const slug = fileData.slug
  if (!slug) return null

  return (
    <button
      class={classNames(displayClass, "nv-progress")}
      data-slug={slug}
      type="button"
      aria-pressed="false"
    >
      <span class="nv-progress-label">Mark as done</span>
    </button>
  )
}

ProgressToggle.afterDOMLoaded = progressScript
ProgressToggle.css = progressStyle

export default (() => ProgressToggle) satisfies QuartzComponentConstructor
