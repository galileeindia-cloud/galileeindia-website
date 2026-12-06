import type { NextRequest } from "next/server";
import ExcelJS from "exceljs";
import { getAdmin } from "@/lib/adminAuth";
import { getMembersReport, pickTitles, reportFileName } from "@/lib/membersReport";

// Downloads the Members Report as an Excel file, for the same ?title=...
// filter as the printable report. Logged-in admins only.
export const dynamic = "force-dynamic";

const BLUE = "FF1E3A8A";
const GREY = "FF9CA3AF";

export async function GET(request: NextRequest) {
  if (!(await getAdmin())) {
    return Response.redirect(new URL("/admin/login", request.url), 303);
  }

  const titles = pickTitles(request.nextUrl.searchParams.getAll("title"));
  const { families, memberCount, heading, pulledAt } = await getMembersReport(titles);

  const book = new ExcelJS.Workbook();
  book.creator = "Galilee Prayer Fellowship";
  const sheet = book.addWorksheet("Members", {
    pageSetup: { paperSize: 9, orientation: "portrait", fitToPage: true, fitToWidth: 1, fitToHeight: 0 },
    views: [{ state: "frozen", ySplit: 4 }],
  });
  sheet.columns = [{ width: 38 }, { width: 40 }, { width: 11 }];

  sheet.mergeCells("A1:C1");
  sheet.getCell("A1").value = `Galilee Prayer Fellowship · ${heading}`;
  sheet.getCell("A1").font = { bold: true, size: 14, color: { argb: BLUE } };
  sheet.mergeCells("A2:C2");
  sheet.getCell("A2").value =
    `Report pulled on ${pulledAt} · ${memberCount} member${memberCount === 1 ? "" : "s"} in ` +
    `${families.length} ${families.length === 1 ? "family" : "families"}`;

  const header = sheet.getRow(4);
  header.values = ["Family Head", "Name", "Family"];
  header.eachCell((cell) => {
    cell.font = { bold: true, color: { argb: "FFFFFFFF" } };
    cell.fill = { type: "pattern", pattern: "solid", fgColor: { argb: BLUE } };
  });
  sheet.pageSetup.printTitlesRow = "4:4";

  const border = { style: "thin" as const, color: { argb: GREY } };
  let row = 5;
  for (const family of families) {
    const first = row;
    for (const member of family.members) {
      sheet.getCell(row, 2).value = member.name;
      row++;
    }
    const last = row - 1;
    // The head and family code are merged down the family's rows, as in the PDF.
    sheet.getCell(first, 1).value = family.head;
    sheet.getCell(first, 1).font = { bold: true };
    sheet.getCell(first, 3).value = family.code;
    if (last > first) {
      sheet.mergeCells(first, 1, last, 1);
      sheet.mergeCells(first, 3, last, 3);
    }
    for (let r = first; r <= last; r++) {
      for (let c = 1; c <= 3; c++) {
        const cell = sheet.getCell(r, c);
        cell.alignment = { vertical: "top" };
        cell.border = { top: border, left: border, bottom: border, right: border };
      }
    }
  }

  const body = await book.xlsx.writeBuffer();
  return new Response(new Uint8Array(body as ArrayBuffer), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "Content-Disposition": `attachment; filename="${reportFileName(titles)}.xlsx"`,
      "Cache-Control": "private, no-store",
    },
  });
}
