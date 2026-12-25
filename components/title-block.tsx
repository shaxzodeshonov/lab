import { formatDate, STATUS_LABEL, type NumberedProject } from "@/lib/projects";

/** The table in the corner of a drawing: what it is, which one, and how far along. */
export function TitleBlock({ project }: { project: NumberedProject }) {
  const cells = [
    { label: "Project", value: project.number, figure: true },
    { label: "Status", value: STATUS_LABEL[project.status] },
    { label: "Components", value: project.components.length, figure: true },
    { label: "Date", value: formatDate(project.date) },
  ];
  return (
    <dl className="grid grid-cols-2 border-t border-l">
      {cells.map(({ label, value, figure }) => (
        <div key={label} className="border-r border-b px-3 py-2.5">
          <dt className="text-[0.8125rem] text-muted">{label}</dt>
          <dd className={`mt-0.5 ${figure ? "font-mono" : ""}`}>{value}</dd>
        </div>
      ))}
    </dl>
  );
}
