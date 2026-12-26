/** Des étapes dans l'ordre, reliées par le fil de la marque. Vertical sur téléphone, horizontal ensuite. La dernière est l'arrivée. */
export function StepLine({ steps }: { steps: readonly (readonly [title: string, text: string])[] }) {
  return (
    <ol className="grid md:auto-cols-fr md:grid-flow-col">
      {steps.map(([title, text], i) => (
        <li key={title} className="relative grid grid-cols-[0.75rem_minmax(0,1fr)] gap-x-5 pb-8 md:block md:pb-0 md:pr-8">
          <span aria-hidden="true" className={`absolute left-[0.3125rem] top-3 h-full w-0.5 bg-brand/25 md:left-0 md:top-[0.3125rem] md:h-0.5 md:w-full ${i === steps.length - 1 ? "hidden" : ""}`} />
          <span aria-hidden="true" className={`relative mt-1.5 block size-3 rounded-full md:mt-0 ${i === steps.length - 1 ? "bg-accent" : "bg-brand"}`} />
          <div className="md:mt-6">
            <h3 className="text-lg font-medium">{title}</h3>
            <p className="mt-1.5 text-muted">{text}</p>
          </div>
        </li>
      ))}
    </ol>
  );
}
