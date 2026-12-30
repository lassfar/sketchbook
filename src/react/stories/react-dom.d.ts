/** The one thing the stories use from `react-dom`, whose types aren't installed. */
declare module "react-dom" {
  export function createPortal(
    children: import("react").ReactNode,
    container: Element | DocumentFragment,
  ): import("react").ReactPortal;
}
