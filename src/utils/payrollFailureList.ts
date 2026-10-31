import Swal from "sweetalert2";

function escapeHtml(value: string): string {
   return value
      .replace(/&/g, "&amp;")
      .replace(/</g, "&lt;")
      .replace(/>/g, "&gt;")
      .replace(/"/g, "&quot;");
}

function fill(template: string, values: Record<string, string | number>): string {
   return template.replace(/\{\{\s*(\w+)\s*\}\}/g, (_, key: string) =>
      Object.prototype.hasOwnProperty.call(values, key) ? String(values[key]) : ""
   );
}

export type PayrollFailureRow = {
   name?: string;
   message?: string;
   error?: string;
   code?: string;
};

export type PayrollFailureLabels = {
   many: string;
   one: string;
   wageMany: string;
   wageOne: string;
   viewList: string;
   hideList: string;
};

function paragraph(text: string): string {
   return `<p class="payroll-failure-message">${escapeHtml(text)}</p>`;
}

/** One short message. Employee names stay on the payroll table behind this alert. */
export function payrollFailureListHtml(rows: PayrollFailureRow[], labels: PayrollFailureLabels): string {
   const items = rows.map((row) => ({
      name: (row.name || "-").trim() || "-",
      message: (row.message || row.error || "").trim(),
      code: row.code || "",
   }));
   if (!items.length) return "";

   const wageRows = items.filter((item) => item.code === "NET_WAGE_NOT_SET");
   const otherRows = items.filter((item) => item.code !== "NET_WAGE_NOT_SET");
   const blocks: string[] = [];

   if (wageRows.length === 1) {
      blocks.push(paragraph(fill(labels.wageOne, { name: wageRows[0].name })));
   } else if (wageRows.length > 1) {
      blocks.push(paragraph(fill(labels.wageMany, { count: wageRows.length })));
   }

   const groups = new Map<string, number>();
   for (const item of otherRows) {
      groups.set(item.message, (groups.get(item.message) ?? 0) + 1);
   }
   for (const [message, count] of groups) {
      const heading =
         count === 1
            ? fill(labels.one, { name: otherRows.find((item) => item.message === message)?.name || "-" })
            : fill(labels.many, { count });
      const reason = message ? paragraph(message) : "";
      blocks.push(`<div class="payroll-failure-block"><p class="payroll-failure-count">${escapeHtml(heading)}</p>${reason}</div>`);
   }

   if (items.length > 1) {
      const names = items.map((item) => `<li>${escapeHtml(item.name)}</li>`).join("");
      blocks.push(
         `<button type="button" class="payroll-failure-toggle" data-show="${escapeHtml(labels.viewList)}" data-hide="${escapeHtml(labels.hideList)}">${escapeHtml(labels.viewList)}</button><ul class="payroll-failure-names">${names}</ul>`
      );
   }

   return blocks.join("");
}

export function showPayrollFailureAlert(options: {
   title: string;
   rows: PayrollFailureRow[];
   labels: PayrollFailureLabels;
   confirmButtonText: string;
}) {
   return Swal.fire({
      icon: "warning",
      title: options.title,
      html: payrollFailureListHtml(options.rows, options.labels),
      confirmButtonText: options.confirmButtonText,
      width: 540,
      customClass: { popup: "payroll-failure-swal" },
      didOpen: () => {
         const root = Swal.getHtmlContainer();
         const button = root?.querySelector<HTMLButtonElement>(".payroll-failure-toggle");
         const list = root?.querySelector<HTMLElement>(".payroll-failure-names");
         if (!button || !list) return;
         button.addEventListener("click", (event) => {
            event.preventDefault();
            event.stopPropagation();
            const opening = !list.classList.contains("is-open");
            list.classList.toggle("is-open", opening);
            button.textContent = opening ? button.dataset.hide || "" : button.dataset.show || "";
         });
      },
   });
}
