export function DataTable({ columns, children, minWidth = "sm:min-w-[720px]" }) {
  return (
    <div className="overflow-x-auto">
      <table className={`w-full text-sm ${minWidth}`}>
        <thead>
          <tr className="border-b border-line">
            {columns.map((column, index) => (
              <th key={index} scope="col" className={`whitespace-nowrap px-4 py-2.5 text-xs font-medium text-ink-3 first:pl-5 last:pr-5 ${typeof column === "object" && column?.className ? `${column.className} ` : ""}${typeof column === "object" && column?.align === "right" ? "text-right" : "text-left"}`}>
                {typeof column === "object" && column?.label !== undefined ? column.label : column}
              </th>
            ))}
          </tr>
        </thead>
        <tbody className="divide-y divide-line-soft">{children}</tbody>
      </table>
    </div>
  );
}
