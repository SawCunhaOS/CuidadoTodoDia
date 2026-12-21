/** The answer of the period in a few large numbers. */
export function Figures({ items }: { items: [label: string, value: string][] }) {
  return <dl className="figures">{items.map(([k, v]) => <div key={k}><dt>{k}</dt><dd>{v}</dd></div>)}</dl>;
}
