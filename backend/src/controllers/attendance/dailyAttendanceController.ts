import { Request, Response } from "express";
import { Types, PipelineStage } from "mongoose";
import ExcelJS from "exceljs";
import ejs from "ejs";
import { launchPuppeteerBrowser } from "../../utils/helper/puppeteerHelper";

import path from "path";
import { DailyAttendance } from "../../models/dailyAttendanceModel";
import { DailyAttendanceType, ExportFormat, UserType } from "../../utils/enum";
import { StatusCodes } from "http-status-codes";
import { throwError } from "../../utils/handler/errorHandler";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import {
  attendanceRecordsLookupPipeline,
  buildAbsentGuardListMatchStage,
  buildCheckInTimingMatchStage,
  buildGuardDayCheckInsLookupStage,
  buildPendingManualEntryRequestLookupStages,
  buildAppliedManualEntryRequestLookupStages,
  buildManualEntryAppliedByLookupStages,
  buildShiftingLookupStage,
} from "../../utils/helper/attendanceListLookupHelper";
import { getCompanyAttendanceTimezone, getCompanyId } from "../../utils/helper/userHelper";
import { getSiteSupervisorAssignedSiteIds } from "../../utils/helper/siteSupervisorHelper";
import { alignDailyAttendanceListRow } from "../../utils/helper/dailyAttendanceHelper";
import { clearStaleRevokedApprovalPenaltyStamps } from "../../utils/helper/dayFinalActionHelper";
import { clearStaleRevokedManualEntryPenaltyStamps } from "../../utils/helper/manualEntryActionHelper";
import { markElapsedScheduledNoShowsAbsent } from "../../utils/helper/scheduledNoShowHelper";
import { buildIsWeekOffDateFromGuardStage } from "../../utils/helper/weekoffPlanHelper";
import { UserPayload } from "../../utils/interface/user";
import {
  buildAttendanceExportRow,
  getAttendanceExportBadgeClass,
  groupAttendanceExportRowsByEmployee,
  localizeExportDigits,
} from "../../utils/helper/attendanceExportHelper";
import {
  getExportT,
  isRtlLanguage,
  resolveExportLanguage,
  exportFileTimestamp,
} from "../../utils/helper/exportLanguageHelper";
import moment from "moment-timezone";
import { DailyAttendanceStatus } from "../../utils/enum";
import { User } from "../../models/userModel";

const fetchDailyAttendanceListRows = async (
  req: Request,
  options?: { page?: number; limit?: number; forExport?: boolean }
) => {
  const companyId: any = await getCompanyId(req);
  const tz = await getCompanyAttendanceTimezone(companyId);
  const page = options?.page;
  const limit = options?.limit;
  const skip = page && limit ? (page - 1) * limit : 0;
  const fromDate = req.query.fromDate as string;
  const toDate = req.query.toDate as string;
  const guardId = (req.query.assigneeId || req.query.guardId) as string;
  const status = req.query.status as string;
  const checkInTiming = req.query.checkInTiming as string;
  const assigneeUserTypeRaw = req.query.assigneeUserType as string;
  let siteId = req.query.siteId as string;
  let siteScopeIds: Types.ObjectId[] = [];
  const { userType, _id: loginUserId } = req.user as UserPayload;

  /** Attendance subjects: Employee (5) and Site Supervisor (8). */
  let assigneeUserTypes: number[] = [UserType.GUARD, UserType.SITE_SUPERVISOR];
  if (
    assigneeUserTypeRaw !== undefined &&
    assigneeUserTypeRaw !== null &&
    String(assigneeUserTypeRaw).trim() !== "" &&
    !isNaN(parseInt(String(assigneeUserTypeRaw), 10))
  ) {
    const parsedAssigneeUserType = parseInt(String(assigneeUserTypeRaw), 10);
    if (parsedAssigneeUserType === UserType.SITE_SUPERVISOR) {
      assigneeUserTypes = [UserType.SITE_SUPERVISOR];
    } else if (parsedAssigneeUserType === UserType.GUARD) {
      assigneeUserTypes = [UserType.GUARD];
    }
  }

  if (userType === UserType.SITE_MANAGEMENT) {
    siteScopeIds = [new Types.ObjectId(String(loginUserId))];
    siteId = String(loginUserId);
  } else if (userType === UserType.SITE_SUPERVISOR) {
    siteScopeIds = await getSiteSupervisorAssignedSiteIds(loginUserId, companyId);
  }

  const endDate = toDate
    ? moment.tz(moment(toDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz).endOf("day").toDate()
    : moment.tz(tz).endOf("day").toDate();
  const startDate = fromDate
    ? moment.tz(moment(fromDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz).startOf("day").toDate()
    : moment.tz(moment(endDate).valueOf(), tz).subtract(30, "days").startOf("day").toDate();

  // Drop day-final penalty badges for approvals / manual entries already revoked.
  const staleGuardId = guardId && Types.ObjectId.isValid(guardId) ? guardId : null;
  await clearStaleRevokedApprovalPenaltyStamps({
    companyId,
    guardId: staleGuardId,
    startOfDay: startDate,
    endOfDay: endDate,
  });
  await clearStaleRevokedManualEntryPenaltyStamps({
    companyId,
    guardId: staleGuardId,
    startOfDay: startDate,
    endOfDay: endDate,
  });
  await markElapsedScheduledNoShowsAbsent({
    companyId,
    zone: tz,
    assigneeId: staleGuardId,
    from: startDate,
    to: endDate,
  });

  const matchStage: any = {
    companyId: new Types.ObjectId(companyId),
    date: { $gte: startDate, $lte: endDate },
    isActive: 1,
    isDeleted: 0,
  };

  if (guardId && Types.ObjectId.isValid(guardId)) {
    matchStage.assigneeId = new Types.ObjectId(guardId);
  }

  const statusFilter = status ? Number(status) : undefined;
  const isAbsentFilter = statusFilter === DailyAttendanceStatus.ABSENT;
  const isOnTimeFilter = checkInTiming === "onTime";
  const isLateFilter = checkInTiming === "late";
  const isCheckInTimingFilter = isOnTimeFilter || isLateFilter;

  if (statusFilter && !isAbsentFilter && !isCheckInTimingFilter) {
    matchStage.status = statusFilter;
  }

  const pipeline: PipelineStage[] = [
    { $match: matchStage },
    {
      $lookup: {
        from: "users",
        let: { attendanceGuardId: "$assigneeId" },
        pipeline: [
          {
            $match: {
              $expr: {
                $and: [
                  { $eq: ["$_id", "$$attendanceGuardId"] },
                  { $eq: ["$companyId", new Types.ObjectId(companyId)] },
                  { $in: ["$userType", assigneeUserTypes] },
                  { $eq: ["$isDeleted", 0] },
                ],
              },
            },
          },
          {
            $project: {
              _id: 1,
              name: 1,
              email: 1,
              mobile: 1,
              profileImage: 1,
              userType: 1,
            },
          },
        ],
        as: "guard",
      },
    },
    { $match: { "guard.0": { $exists: true } } },
    { $unwind: "$guard" },
    {
      $lookup: {
        from: "leaves",
        localField: "leaveId",
        foreignField: "_id",
        pipeline: [
          {
            $project: {
              _id: 1,
              leaveDate: 1,
              leaveType: 1,
              totalDays: 1,
              reason: 1,
              status: 1,
            },
          },
        ],
        as: "leave",
      },
    },
    {
      $lookup: {
        from: "holidaysettings",
        localField: "holidayId",
        foreignField: "_id",
        pipeline: [
          {
            $project: {
              _id: 1,
              title: 1,
              date: 1,
            },
          },
        ],
        as: "holiday",
      },
    },
    {
      $lookup: {
        from: "schedulings",
        localField: "scheduleId",
        foreignField: "_id",
        pipeline: [
          {
            $project: {
              _id: 1,
              fromDate: 1,
              toDate: 1,
              siteManagementId: 1,
              shiftId: 1,
            },
          },
        ],
        as: "schedule",
      },
    },
    buildShiftingLookupStage(),
    ...(isAbsentFilter ? [buildAbsentGuardListMatchStage(tz)] : []),
    {
      $lookup: {
        from: "users",
        localField: "schedule.siteManagementId",
        foreignField: "_id",
        pipeline: [
          {
            $match: {
              $expr: { $eq: ["$userType", UserType.SITE_MANAGEMENT] },
            },
          },
          {
            $project: {
              _id: 1,
              name: 1,
              address: 1,
            },
          },
        ],
        as: "site",
      },
    },
    ...(siteScopeIds.length
      ? [
          {
            $match: {
              "schedule.siteManagementId": { $in: siteScopeIds },
            },
          },
        ]
      : siteId && Types.ObjectId.isValid(siteId)
        ? [
            {
              $match: {
                "schedule.siteManagementId": new Types.ObjectId(siteId),
              },
            },
          ]
        : []),
    {
      $lookup: {
        from: "attendances",
        let: { attendanceIds: "$attendanceIds" },
        pipeline: attendanceRecordsLookupPipeline as any,
        as: "attendances",
      },
    },
    ...(isCheckInTimingFilter ? [buildGuardDayCheckInsLookupStage(tz)] : []),
    ...(isCheckInTimingFilter
      ? [buildCheckInTimingMatchStage(tz, isOnTimeFilter ? "onTime" : "late")]
      : []),
    {
      $lookup: {
        from: "guards",
        localField: "assigneeId",
        foreignField: "user",
        as: "guardUser",
      },
    },
    {
      $lookup: {
        from: "sitesupervisors",
        localField: "assigneeId",
        foreignField: "user",
        as: "siteSupervisorUser",
      },
    },
    { $unwind: { path: "$guardUser", preserveNullAndEmptyArrays: true } },
    { $unwind: { path: "$siteSupervisorUser", preserveNullAndEmptyArrays: true } },
    buildIsWeekOffDateFromGuardStage(tz),
    ...buildPendingManualEntryRequestLookupStages(tz),
    ...buildAppliedManualEntryRequestLookupStages(),
    ...buildManualEntryAppliedByLookupStages(),
    ...(options?.forExport
      ? ([] as PipelineStage[])
      : ([
          {
            $lookup: {
              from: "selfiereminderrequests",
              let: { dailyId: "$_id" },
              pipeline: [
                {
                  $match: {
                    $expr: {
                      $and: [
                        { $eq: ["$dailyAttendanceId", "$$dailyId"] },
                        { $eq: ["$isDeleted", 0] },
                        { $ne: ["$selfieImageUrl", null] },
                        { $ne: ["$selfieImageUrl", ""] },
                      ],
                    },
                  },
                },
                {
                  $project: {
                    _id: 1,
                    selfieImageUrl: 1,
                    selfieUploadedAt: 1,
                    sentAt: 1,
                    status: 1,
                    source: 1,
                  },
                },
                { $sort: { selfieUploadedAt: 1 as const } },
              ],
              as: "selfieReminders",
            },
          },
        ] as PipelineStage[])),
    {
      $project: {
        _id: 1,
        date: 1,
        scheduleId: 1,
        status: 1,
        autoAttendanceStatus: {
          $cond: ["$isWeekoffDate", 5, "$autoAttendanceStatus"],
        },
        type: 1,
        notes: 1,
        hasApprovalRejection: 1,
        approvalRejectionActionType: 1,
        dayFinalActionSource: 1,
        dayFinalActionAt: 1,
        dayFinalActionType: 1,
        dayFinalActionPenaltyAmount: 1,
        dayFinalActionApprovalType: 1,
        hasManualEntryAction: 1,
        manualEntryActionType: 1,
        manualEntryPenaltyAmount: 1,
        manualEntryAppliedByName: 1,
        manualEntryRequestedByName: 1,
        manualEntrySource: 1,
        pendingManualEntryRequest: 1,
        pendingManualEntryRequests: 1,
        latestPendingManualEntryActionType: 1,
        effectiveMinutes: 1,
        grossMinutes: 1,
        guard: 1,
        leave: { $arrayElemAt: ["$leave", 0] },
        holiday: { $arrayElemAt: ["$holiday", 0] },
        schedule: { $arrayElemAt: ["$schedule", 0] },
        site: { $arrayElemAt: ["$site", 0] },
        shifting: { $arrayElemAt: ["$shifting", 0] },
        attendances: 1,
        ...(options?.forExport ? {} : { selfieReminders: 1 }),
      },
    },
    { $sort: { date: -1 } },
    {
      $facet: {
        data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
        total: [{ $count: "count" }],
      },
    },
  ];

  const result = await DailyAttendance.aggregate(pipeline);
  const attendances = result[0]?.data || [];
  const total = result[0]?.total[0]?.count || 0;

  if (!options?.forExport) {
    await Promise.all(
      attendances.map((row: Parameters<typeof alignDailyAttendanceListRow>[0]) =>
        alignDailyAttendanceListRow(row, tz, { companyId: String(companyId) })
      )
    );
  }

  return {
    attendances,
    total,
    companyId: String(companyId),
    tz,
    fromDate,
    toDate,
    siteId,
  };
};

const getDailyAttendanceSummary = async (req: Request, res: Response) => {
  try {
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const { attendances, total } = await fetchDailyAttendanceListRows(req, { page, limit });

    return preparePaginationResponse(StatusCodes.OK, req, res, attendances, {
      total,
      page: page || 1,
      limit: limit || total,
    });
  } catch (error: any) {
    console.error("Get daily attendance summary error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const exportDailyAttendanceList = async (req: Request, res: Response) => {
  try {
    const exportTypeNum = Number(req.query.exportType || ExportFormat.EXCEL);
    const { attendances, companyId, tz, fromDate, toDate, siteId } =
      await fetchDailyAttendanceListRows(req, { forExport: true });

    const lng = resolveExportLanguage(req);
    const fixedT = getExportT(req, lng);
    const t = (key: string, options?: Record<string, unknown>): string =>
      String(fixedT(key, options as any));

    const formattedDateRange: string =
      fromDate && toDate
        ? t("attendance.export.date_range_from_till", {
            from: localizeExportDigits(
              moment(fromDate).locale(lng).format("YYYY-MM-DD"),
              lng
            ),
            to: localizeExportDigits(
              moment(toDate).locale(lng).format("YYYY-MM-DD"),
              lng
            ),
          })
        : t("attendance.export.all_time");
    const generatedAtStr = localizeExportDigits(
      moment().tz(tz).locale(lng).format("YYYY-MM-DD HH:mm"),
      lng
    );
    const currentUser = (req as any).user;
    const company = await User.findById(companyId).lean();
    let companyName = company?.name || "Company System";

    if (siteId) {
      const site = await User.findById(siteId).lean();
      if (site) companyName = site.name;
    } else if (
      currentUser?.userType === UserType.SITE_MANAGEMENT ||
      currentUser?.userType === UserType.SITE_SUPERVISOR
    ) {
      const site = await User.findById(currentUser._id).lean();
      if (site) companyName = site.name;
    }

    const exportRows = attendances.map((row: any) =>
      buildAttendanceExportRow(row, tz, t, lng)
    );
    const employeeSections = groupAttendanceExportRowsByEmployee(exportRows, lng);
    const labels: {
      listReportTitle: string;
      reportGeneratedOn: string;
      totalRecords: string;
      date: string;
      day: string;
      attendance: string;
      workHrs: string;
      grossHrs: string;
      late: string;
      penalty: string;
      status: string;
      totalDays: string;
      present: string;
      absent: string;
      leave: string;
      weekOff: string;
      lateCount: string;
      noRecords: string;
      employee: (name: string) => string;
      site: (name: string) => string;
    } = {
      listReportTitle: t("attendance.export.list_report_title"),
      reportGeneratedOn: t("attendance.export.report_generated_on", {
        datetime: generatedAtStr,
      }),
      totalRecords: t("attendance.export.total_records", {
        count: localizeExportDigits(exportRows.length, lng),
      }),
      date: t("attendance.export.date"),
      day: t("attendance.export.day"),
      attendance: t("attendance.export.attendance"),
      workHrs: t("attendance.export.work_hrs"),
      grossHrs: t("attendance.export.gross_hrs"),
      late: t("attendance.export.late"),
      penalty: t("attendance.export.penalty"),
      status: t("attendance.export.status_label"),
      totalDays: t("attendance.export.total_days"),
      present: t("attendance.export.present"),
      absent: t("attendance.export.absent"),
      leave: t("attendance.export.leave"),
      weekOff: t("attendance.export.week_off"),
      lateCount: t("attendance.export.late_count"),
      noRecords: t("attendance.export.no_records"),
      employee: (name: string) => t("attendance.export.employee", { name }),
      site: (name: string) => t("attendance.export.site", { name }),
    };

    if (exportTypeNum === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.listReportTitle);

      sheet.getColumn(1).width = 14;
      sheet.getColumn(2).width = 8;
      sheet.getColumn(3).width = 32;
      sheet.getColumn(4).width = 12;
      sheet.getColumn(5).width = 12;
      sheet.getColumn(6).width = 10;
      sheet.getColumn(7).width = 16;
      sheet.getColumn(8).width = 22;

      sheet.addRow([]);

      const companyRow = sheet.addRow([]);
      companyRow.getCell(1).value = companyName;
      companyRow.getCell(1).font = { bold: true, size: 12 };

      const subtitleRow = sheet.addRow([]);
      subtitleRow.getCell(1).value = `${labels.listReportTitle} ${formattedDateRange}`;
      subtitleRow.getCell(1).font = { bold: true, size: 10 };
      subtitleRow.getCell(8).value = labels.totalRecords;
      subtitleRow.getCell(8).font = { bold: true, size: 10 };
      subtitleRow.getCell(8).alignment = { horizontal: "right" };

      const generatedRow = sheet.addRow([]);
      generatedRow.getCell(1).value = labels.reportGeneratedOn;
      generatedRow.getCell(1).font = { size: 9, color: { argb: "FF9CA3AF" } };

      sheet.addRow([]);

      const headers = [
        labels.date,
        labels.day,
        labels.attendance,
        labels.workHrs,
        labels.grossHrs,
        labels.late,
        labels.penalty,
        labels.status,
      ];

      if (!employeeSections.length) {
        sheet.addRow([labels.noRecords]);
      } else {
        employeeSections.forEach((section) => {
          const employeeHeader = sheet.addRow([]);
          const siteLabel =
            section.siteName && section.siteName !== "-"
              ? ` | ${labels.site(section.siteName)}`
              : "";
          employeeHeader.getCell(1).value =
            `${labels.employee(section.employeeName)}${siteLabel}`;
          employeeHeader.getCell(1).font = { bold: true, size: 11 };
          sheet.mergeCells(employeeHeader.number, 1, employeeHeader.number, 8);

          const headerRow = sheet.addRow(headers);
          headerRow.font = { bold: true, size: 10 };
          headerRow.alignment = { wrapText: true, vertical: "middle", horizontal: "center" };
          headerRow.eachCell((cell: any) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF3F4F6" },
            };
          });

          section.rows.forEach((row) => {
            sheet.addRow([
              row.date,
              row.day,
              row.attendanceHistory,
              row.workHours,
              row.grossHours,
              row.late,
              row.penalty,
              row.status,
            ]);
          });

          const summaryRow = sheet.addRow([
            `${labels.totalDays}: ${section.summaryLabels.totalDays}`,
            `${labels.present}: ${section.summaryLabels.present}`,
            `${labels.absent}: ${section.summaryLabels.absent}`,
            `${labels.leave}: ${section.summaryLabels.leave}`,
            `${labels.weekOff}: ${section.summaryLabels.weekOff}`,
            `${labels.lateCount}: ${section.summaryLabels.lateCount}`,
            `${labels.penalty}: ${section.summaryLabels.penaltyCount}`,
            "",
          ]);
          summaryRow.font = { size: 9 };
          summaryRow.eachCell((cell: any) => {
            cell.fill = {
              type: "pattern",
              pattern: "solid",
              fgColor: { argb: "FFF9FAFB" },
            };
          });

          sheet.addRow([]);
        });
      }

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="attendance-list-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    }

    const sectionsWithBadge = employeeSections.map((section) => ({
      ...section,
      rows: section.rows.map((row) => ({
        ...row,
        badgeClass: getAttendanceExportBadgeClass(row.statusKey),
      })),
    }));

    const html = await ejs.renderFile(path.join(__dirname, "../../views/attendanceListReport.ejs"), {
      employeeSections: sectionsWithBadge,
      companyName,
      dateFilter: formattedDateRange,
      generatedAt: generatedAtStr,
      totalRecords: exportRows.length,
      labels,
      isRtl: isRtlLanguage(lng),
    });
    const browser = await launchPuppeteerBrowser();
    const pdfPage = await browser.newPage();
    await pdfPage.setContent(html, { waitUntil: "domcontentloaded" });
    const pdfBuffer = await pdfPage.pdf({
      format: "A4",
      landscape: true,
      printBackground: true,
    });
    await browser.close();
    res.setHeader(
      "Content-Disposition",
      `attachment; filename="attendance-list-report-${exportFileTimestamp()}.pdf"`
    );
    res.setHeader("Content-Type", "application/pdf");
    return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
  } catch (error: any) {
    console.error("Export daily attendance list error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const updateDailyAttendanceStatus = async (req: Request, res: Response) => {
  try {
    const attendanceId = String(req.params.attendanceId);
    const { status, notes } = req.body;

    const updateData: any = {
      status: Number(status),
      type: DailyAttendanceType.MANUAL,
    };

    if (notes) updateData.notes = notes;

    if (!Types.ObjectId.isValid(attendanceId))
      return prepareErrorResponse(req, res, "attendance.Record_not_found", StatusCodes.NOT_FOUND);

    // Only the caller's own company's records (before, any company's record could be changed).
    const companyId: any = await getCompanyId(req);
    const attendance = await DailyAttendance.findOneAndUpdate(
      { _id: attendanceId, companyId },
      { $set: updateData },
      { new: true }
    );

    if (!attendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Record_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Status_updated_successfully",
      attendance
    );
  } catch (error: any) {
    console.error("Update daily attendance status error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const getDailyAttendanceDetails = async (req: Request, res: Response) => {
  try {
    const { attendanceId } = req.query;
    if (!attendanceId || !Types.ObjectId.isValid(String(attendanceId))) {
      return throwError("attendance.attendance_not_found", StatusCodes.NOT_FOUND);
    }
    const companyId: any = await getCompanyId(req);
    const tz = await getCompanyAttendanceTimezone(String(companyId));
    const { _id: callerId, userType: callerType } = req.user as UserPayload;
    const callerObjectId = new Types.ObjectId(String(callerId));

    // Who may open which day: a guard only their own; site management only days at their site;
    // a site supervisor their own days and days at the sites they are assigned to. Company owners
    // and staff (with attendance_list, checked by the route) any day in the company.
    let siteScopeStage: PipelineStage[] = [];
    if (callerType === UserType.SITE_MANAGEMENT) {
      siteScopeStage = [{ $match: { "schedule.siteManagementId": callerObjectId } }];
    } else if (callerType === UserType.SITE_SUPERVISOR) {
      const siteIds = await getSiteSupervisorAssignedSiteIds(callerId, companyId);
      siteScopeStage = [
        {
          $match: {
            $or: [
              { assigneeId: callerObjectId },
              { "schedule.siteManagementId": { $in: siteIds } },
            ],
          },
        },
      ];
    }

    const pipeline: PipelineStage[] = [
      {
        $match: {
          _id: new Types.ObjectId(attendanceId as string),
          ...(callerType === UserType.GUARD ? { assigneeId: callerObjectId } : {}),
        },
      },
      {
        $lookup: {
          from: "users",
          let: { attendanceGuardId: "$assigneeId" },
          pipeline: [
            {
              $match: {
                $expr: {
                  $and: [
                    { $eq: ["$_id", "$$attendanceGuardId"] },
                    { $eq: ["$companyId", new Types.ObjectId(companyId)] },
                    {
                      $in: [
                        "$userType",
                        [UserType.GUARD, UserType.SITE_SUPERVISOR],
                      ],
                    },
                    { $eq: ["$isDeleted", 0] },
                  ],
                },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                email: 1,
                mobile: 1,
                profileImage: 1,
                userType: 1,
              },
            },
          ],
          as: "guard",
        },
      },
      { $match: { "guard.0": { $exists: true } } },
      { $unwind: "$guard" },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                leaveType: 1,
                leaveDate: 1,
                totalDays: 1,
                reason: 1,
                status: 1,
              },
            },
          ],
          as: "leave",
        },
      },
      {
        $lookup: {
          from: "holidaysettings",
          localField: "holidayId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                date: 1,
              },
            },
          ],
          as: "holiday",
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                fromDate: 1,
                toDate: 1,
                siteManagementId: 1,
                shiftId: 1,
              },
            },
          ],
          as: "schedule",
        },
      },
      ...siteScopeStage,
      buildShiftingLookupStage(),
      {
        $lookup: {
          from: "users",
          localField: "schedule.siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$userType", UserType.SITE_MANAGEMENT] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      {
        $lookup: {
          from: "attendances",
          let: { attendanceIds: "$attendanceIds" },
          pipeline: attendanceRecordsLookupPipeline as any,
          as: "attendances",
        },
      },
      {
        $lookup: {
          from: "guards",
          localField: "assigneeId",
          foreignField: "user",
          as: "guardUser",
        },
      },
      {
        $lookup: {
          from: "sitesupervisors",
          localField: "assigneeId",
          foreignField: "user",
          as: "siteSupervisorUser",
        },
      },
      { $unwind: { path: "$guardUser", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$siteSupervisorUser", preserveNullAndEmptyArrays: true } },
      buildIsWeekOffDateFromGuardStage(tz),
      ...buildPendingManualEntryRequestLookupStages(tz),
      ...buildAppliedManualEntryRequestLookupStages(),
      ...buildManualEntryAppliedByLookupStages(),
      {
        $project: {
          _id: 1,
          date: 1,
          scheduleId: 1,
          status: 1,
          autoAttendanceStatus: {
            $cond: ["$isWeekoffDate", 5, "$autoAttendanceStatus"],
          },
          type: 1,
          notes: 1,
          hasApprovalRejection: 1,
          approvalRejectionActionType: 1,
          dayFinalActionSource: 1,
          dayFinalActionAt: 1,
          dayFinalActionType: 1,
          dayFinalActionPenaltyAmount: 1,
          dayFinalActionApprovalType: 1,
          hasManualEntryAction: 1,
          manualEntryActionType: 1,
          manualEntryPenaltyAmount: 1,
          manualEntryAppliedByName: 1,
          manualEntryRequestedByName: 1,
          manualEntrySource: 1,
          pendingManualEntryRequest: 1,
          pendingManualEntryRequests: 1,
          latestPendingManualEntryActionType: 1,
          leaveDurationType: 1,
          leaveType: 1,
          hasLeaveApplied: 1,
          effectiveMinutes: 1,
          grossMinutes: 1,
          guard: 1,
          leave: { $arrayElemAt: ["$leave", 0] },
          holiday: { $arrayElemAt: ["$holiday", 0] },
          schedule: { $arrayElemAt: ["$schedule", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shifting: { $arrayElemAt: ["$shifting", 0] },
          attendances: 1,
        },
      },
      { $sort: { date: -1 } },
    ];

    const [attendance] = await DailyAttendance.aggregate(pipeline);

    if (!attendance) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Record_not_found",
        StatusCodes.NOT_FOUND
      );
    }

    await alignDailyAttendanceListRow(attendance, tz, { companyId: String(companyId) });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "attendance.Record_found",
      attendance
    );
  } catch (error: any) {
    console.error("Get daily attendance details error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

/** Daily attendance for the logged-in guard or site supervisor. */
const getUserDailyAttendance = async (req: Request, res: Response) => {
  try {
    const guardId = req.user._id.toString();
    const companyId = await getCompanyId(req);
    const tz = await getCompanyAttendanceTimezone(String(companyId));
    const page = parseInt(req.query.page as string);
    const limit = parseInt(req.query.limit as string);
    const skip = page && limit ? (page - 1) * limit : 0;
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const status = req.query.status as string;

    const endDate = toDate
      ? moment
          .tz(moment(toDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz)
          .endOf("day")
          .toDate()
      : moment.tz(tz).endOf("day").toDate();
    const startDate = fromDate
      ? moment
          .tz(moment(fromDate).format("YYYY-MM-DD"), "YYYY-MM-DD", tz)
          .startOf("day")
          .toDate()
      : moment.tz(moment(endDate).valueOf(), tz).subtract(30, "days").startOf("day").toDate();
    const matchStage: any = {
      assigneeId: new Types.ObjectId(guardId),
      date: { $gte: startDate, $lte: endDate },
      isActive: 1,
      isDeleted: 0,
    };

    if (status) {
      matchStage.status = Number(status);
    }

    const pipeline: PipelineStage[] = [
      { $match: matchStage },
      {
        $lookup: {
          from: "leaves",
          localField: "leaveId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                leaveType: 1,
                leaveDate: 1,
                totalDays: 1,
                reason: 1,
                status: 1,
              },
            },
          ],
          as: "leave",
        },
      },
      {
        $lookup: {
          from: "holidaysettings",
          localField: "holidayId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                title: 1,
                date: 1,
              },
            },
          ],
          as: "holiday",
        },
      },
      {
        $lookup: {
          from: "schedulings",
          localField: "scheduleId",
          foreignField: "_id",
          pipeline: [
            {
              $project: {
                _id: 1,
                fromDate: 1,
                toDate: 1,
                siteManagementId: 1,
                shiftId: 1,
              },
            },
          ],
          as: "schedule",
        },
      },
      buildShiftingLookupStage(),
      {
        $lookup: {
          from: "users",
          localField: "schedule.siteManagementId",
          foreignField: "_id",
          pipeline: [
            {
              $match: {
                $expr: { $eq: ["$userType", UserType.SITE_MANAGEMENT] },
              },
            },
            {
              $project: {
                _id: 1,
                name: 1,
                address: 1,
              },
            },
          ],
          as: "site",
        },
      },
      {
        $lookup: {
          from: "attendances",
          let: { attendanceIds: "$attendanceIds" },
          pipeline: attendanceRecordsLookupPipeline as any,
          as: "attendances",
        },
      },
      {
        $lookup: {
          from: "guards",
          localField: "assigneeId",
          foreignField: "user",
          as: "guardUser",
        },
      },
      {
        $lookup: {
          from: "sitesupervisors",
          localField: "assigneeId",
          foreignField: "user",
          as: "siteSupervisorUser",
        },
      },
      { $unwind: { path: "$guardUser", preserveNullAndEmptyArrays: true } },
      { $unwind: { path: "$siteSupervisorUser", preserveNullAndEmptyArrays: true } },
      buildIsWeekOffDateFromGuardStage(tz),
      {
        $project: {
          _id: 1,
          date: 1,
          scheduleId: 1,
          status: 1,
          autoAttendanceStatus: {
            $cond: ["$isWeekoffDate", 5, "$autoAttendanceStatus"],
          },
          type: 1,
          checkIn: 1,
          checkOut: 1,
          effectiveMinutes: 1,
          grossMinutes: 1,
          leave: { $arrayElemAt: ["$leave", 0] },
          holiday: { $arrayElemAt: ["$holiday", 0] },
          schedule: { $arrayElemAt: ["$schedule", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shifting: { $arrayElemAt: ["$shifting", 0] },
          attendances: 1,
        },
      },
      { $sort: { date: -1 } },
      {
        $facet: {
          data: [...(page && limit ? [{ $skip: skip }, { $limit: limit }] : [])],
          total: [{ $count: "count" }],
        },
      },
    ];

    const result = await DailyAttendance.aggregate(pipeline);
    const attendances = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    await Promise.all(
      attendances.map((row: Parameters<typeof alignDailyAttendanceListRow>[0]) =>
        alignDailyAttendanceListRow(row, tz, { companyId: String(companyId) })
      )
    );

    return preparePaginationResponse(StatusCodes.OK, req, res, attendances, {
      total,
      page: page || 1,
      limit: limit || total,
    });

  } catch (error: any) {
    console.error("Get user daily attendance error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export default {
  getDailyAttendanceSummary,
  exportDailyAttendanceList,
  updateDailyAttendanceStatus,
  getDailyAttendanceDetails,
  getUserDailyAttendance,
};
