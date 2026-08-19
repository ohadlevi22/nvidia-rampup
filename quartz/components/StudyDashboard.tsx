// @ts-ignore
import dashboardScript from "./scripts/dashboard.inline"
import dashboardStyle from "./styles/dashboard.scss"
import { QuartzComponent, QuartzComponentConstructor, QuartzComponentProps } from "./types"
import { classNames } from "../util/lang"

const StudyDashboard: QuartzComponent = ({ fileData, displayClass }: QuartzComponentProps) => {
  if (fileData.slug !== "index") return null
  return <div class={classNames(displayClass, "nv-dashboard")} data-nv-dashboard="true"></div>
}

StudyDashboard.afterDOMLoaded = dashboardScript
StudyDashboard.css = dashboardStyle

export default (() => StudyDashboard) satisfies QuartzComponentConstructor
