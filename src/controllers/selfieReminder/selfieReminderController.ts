import { Request, Response } from "express";
import { exportFileTimestamp } from "../../utils/helper/exportLanguageHelper";
import mongoose from "mongoose";
import ExcelJS from "exceljs";
import ejs from "ejs";
import puppeteer from "puppeteer";
import path from "path";
import { StatusCodes } from "http-status-codes";
import moment from "moment-timezone";
import { SelfieReminderRequest } from "../../models/selfieReminderRequestModel";
import { User } from "../../models/userModel";
import {
  ExportFormat,
  SelfieReminderActionStatus,
  SelfieReminderStatus,
  UserType,
} from "../../utils/enum";
import {
  prepareErrorResponse,
  preparePaginationResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { getCompanyId, getCompanyAttendanceTimezone } from "../../utils/helper/userHelper";
import { createManualSelfieReminder } from "../../utils/helper/selfieReminderHelper";
import { calculateDistanceInKm } from "../../utils/helper/distanceHelper";
import {
  normalizeCompanyLocalDayEndToStoredInstant,
  normalizeJoinDateToStoredInstant,
  resolveAttendanceZone,
} from "../../utils/helper/attendanceDateHelper";
import { localizeExportDigits } from "../../utils/helper/attendanceExportHelper";
import { verifyAttendanceProfileFace } from "../../utils/helper/attendanceProfileFaceHelper";

export const sendManualSelfieReminder = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const guardId = String(req.body.guardId || req.params.guardId || "");

    if (!guardId || !mongoose.Types.ObjectId.isValid(guardId)) {
      return prepareErrorResponse(
        req,
        res,
        "validation.invalid_id",
        StatusCodes.BAD_REQUEST
      );
    }

    const guardUser = await User.findOne({
      _id: guardId,
      userType: UserType.GUARD,
      isDeleted: 0,
      companyId,
    }).select("_id");

    if (!guardUser) {
      return prepareErrorResponse(req, res, "guard.guard_not_found", StatusCodes.NOT_FOUND);
    }

    const result = await createManualSelfieReminder({
      guardId,
      companyId: String(companyId),
      senderCompanyId: String(req.user._id),
    });

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.sent_successfully",
      result
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const uploadSelfieReminderImage = async (req: Request, res: Response) => {
  try {
    const userId = req.user._id.toString();
    const { selfieReminderId, selfieImage, coordinates } = req.body;
    const longitude = Number(coordinates?.[0]);
    const latitude = Number(coordinates?.[1]);

    if (!selfieReminderId || !mongoose.Types.ObjectId.isValid(selfieReminderId)) {
      return prepareErrorResponse(
        req,
        res,
        "validation.invalid_id",
        StatusCodes.BAD_REQUEST
      );
    }

    if (
      !Array.isArray(coordinates) ||
      coordinates.length !== 2 ||
      !Number.isFinite(longitude) ||
      !Number.isFinite(latitude)
    ) {
      return prepareErrorResponse(
        req,
        res,
        "validation.coordinates_array_invalid",
        StatusCodes.BAD_REQUEST
      );
    }

    const row = await SelfieReminderRequest.findOne({
      _id: selfieReminderId,
      guardId: userId,
      isDeleted: 0,
    });

    if (!row) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.not_found",
        StatusCodes.NOT_FOUND
      );
    }

    if (row.status !== SelfieReminderStatus.SENT) {
      if (row.status === SelfieReminderStatus.MISSED) {
        return prepareErrorResponse(
          req,
          res,
          "selfie_reminder.upload_window_expired",
          StatusCodes.BAD_REQUEST
        );
      }
      if (row.status === SelfieReminderStatus.RESPONDED) {
        return prepareErrorResponse(
          req,
          res,
          "selfie_reminder.already_uploaded",
          StatusCodes.BAD_REQUEST
        );
      }
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.not_ready_for_upload",
        StatusCodes.BAD_REQUEST
      );
    }

    if (row.deadlineAt && new Date() > new Date(row.deadlineAt)) {
      row.status = SelfieReminderStatus.MISSED;
      row.actionStatus = SelfieReminderActionStatus.PENDING;
      await row.save();
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.upload_window_expired",
        StatusCodes.BAD_REQUEST
      );
    }

    const site = await User.findOne({ _id: row.siteId, isDeleted: 0 })
      .select("location allowedRadius")
      .lean();

    const siteCoordinates = site?.location?.coordinates;
    const siteAllowedRadius = site?.allowedRadius;
    if (
      !siteCoordinates ||
      !Array.isArray(siteCoordinates) ||
      siteCoordinates.length !== 2 ||
      siteAllowedRadius === null ||
      siteAllowedRadius === undefined
    ) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Site_location_or_allowed_radius_not_configured",
        StatusCodes.BAD_REQUEST
      );
    }

    const distanceInKm = calculateDistanceInKm(
      Number(latitude),
      Number(longitude),
      Number(siteCoordinates[1]),
      Number(siteCoordinates[0])
    );

    if (distanceInKm > Number(siteAllowedRadius)) {
      return prepareErrorResponse(
        req,
        res,
        "attendance.Not_in_site_location",
        StatusCodes.BAD_REQUEST
      );
    }

    const companyTz = await getCompanyAttendanceTimezone(String(row.companyId));
    const profileVerification = await verifyAttendanceProfileFace(
      userId,
      String(selfieImage).trim(),
      Number(latitude),
      Number(longitude),
      companyTz,
      "attendance.Profile_image_required_before_checkin"
    );
    if (profileVerification.ok === false) {
      return prepareErrorResponse(
        req,
        res,
        profileVerification.messageKey,
        StatusCodes.BAD_REQUEST
      );
    }

    const zone = resolveAttendanceZone(companyTz);
    const uploadedAt = moment.tz(zone).utc().toDate();

    row.selfieImageUrl = profileVerification.selfie.imageUrl;
    row.selfieLatitude = profileVerification.selfie.latitude;
    row.selfieLongitude = profileVerification.selfie.longitude;
    row.selfieUploadedAt = uploadedAt;
    row.withinGeofence = true;
    row.status = SelfieReminderStatus.RESPONDED;
    await row.save();

    return prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      "selfie_reminder.uploaded_successfully",
      {
        selfieReminderId: row._id,
        dailyAttendanceId: row.dailyAttendanceId,
        selfieImageUrl: row.selfieImageUrl,
        selfieUploadedAt: row.selfieUploadedAt,
      }
    );
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

export const listMissedSelfieReminders = async (req: Request, res: Response) => {
  try {
    const companyId = await getCompanyId(req);
    const requestedPage = parseInt(String(req.query.page || ""), 10);
    const requestedLimit = parseInt(String(req.query.limit || ""), 10);
    const hasPagination = requestedPage > 0 && requestedLimit > 0;
    const page = requestedPage || 1;
    const limit = requestedLimit || 10;
    const skip = (page - 1) * limit;
    const siteIdFilter = req.query.siteId ? String(req.query.siteId) : null;
    const guardIdFilter = req.query.guardId ? String(req.query.guardId) : null;
    const search = String(req.query.search || "").trim();
    const fromDate = req.query.fromDate ? String(req.query.fromDate) : null;
    const toDate = req.query.toDate ? String(req.query.toDate) : null;

    const match: Record<string, any> = {
      companyId: new mongoose.Types.ObjectId(String(companyId)),
      isDeleted: 0,
      status: SelfieReminderStatus.MISSED,
      actionStatus: SelfieReminderActionStatus.PENDING,
    };

    if (req.user.userType === UserType.SITES) {
      match.siteId = new mongoose.Types.ObjectId(String(req.user._id));
    } else if (siteIdFilter && mongoose.Types.ObjectId.isValid(siteIdFilter)) {
      match.siteId = new mongoose.Types.ObjectId(siteIdFilter);
    }

    if (guardIdFilter && mongoose.Types.ObjectId.isValid(guardIdFilter)) {
      match.guardId = new mongoose.Types.ObjectId(guardIdFilter);
    }

    if (fromDate || toDate) {
      const companyTimezone = await getCompanyAttendanceTimezone(String(companyId));
      const dateQuery: Record<string, Date> = {};
      if (fromDate) {
        dateQuery.$gte = normalizeJoinDateToStoredInstant(fromDate, companyTimezone);
      }
      if (toDate) {
        dateQuery.$lte = normalizeCompanyLocalDayEndToStoredInstant(toDate, companyTimezone);
      }
      match.deadlineAt = dateQuery;
    }

    const pipeline: any[] = [
      { $match: match },
      { $sort: { deadlineAt: -1, createdAt: -1 } },
      {
        $lookup: {
          from: "users",
          localField: "guardId",
          foreignField: "_id",
          as: "guard",
          pipeline: [{ $project: { name: 1, email: 1, mobile: 1 } }],
        },
      },
      {
        $lookup: {
          from: "users",
          localField: "siteId",
          foreignField: "_id",
          as: "site",
          pipeline: [{ $project: { name: 1 } }],
        },
      },
      {
        $lookup: {
          from: "shiftings",
          localField: "shiftId",
          foreignField: "_id",
          as: "shift",
          pipeline: [{ $project: { shiftName: 1, startTime: 1, endTime: 1 } }],
        },
      },
      {
        $project: {
          dailyAttendanceId: 1,
          attendanceId: 1,
          scheduledAt: 1,
          sentAt: 1,
          deadlineAt: 1,
          status: 1,
          actionStatus: 1,
          source: 1,
          selfieImageUrl: 1,
          guard: { $arrayElemAt: ["$guard", 0] },
          site: { $arrayElemAt: ["$site", 0] },
          shift: { $arrayElemAt: ["$shift", 0] },
          createdAt: 1,
        },
      },
    ];

    if (search) {
      pipeline.push({
        $match: {
          "guard.name": { $regex: search, $options: "i" },
        },
      });
    }

    pipeline.push({
      $facet: {
        data: hasPagination ? [{ $skip: skip }, { $limit: limit }] : [],
        total: [{ $count: "count" }],
      },
    });

    const result = await SelfieReminderRequest.aggregate(pipeline);
    const data = result[0]?.data || [];
    const total = result[0]?.total[0]?.count || 0;

    return preparePaginationResponse(StatusCodes.OK, req, res, data, {
      total,
      page,
      limit,
    });
  } catch (error: any) {
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};

const fetchMissedSelfieRemindersForExport = async (req: Request): Promise<any[]> => {
  let responseBody: any;
  let responseStatus = StatusCodes.OK;
  const captureRes: any = {
    status(code: number) {
      responseStatus = code;
      return this;
    },
    json(payload: any) {
      responseBody = payload;
      return this;
    },
    send(payload: any) {
      responseBody = payload;
      return this;
    },
  };
  const exportReq = Object.assign(
    Object.create(Object.getPrototypeOf(req)),
    req,
    {
      query: { ...req.query, page: undefined, limit: undefined },
      headers: { ...req.headers, env: "test" },
    }
  ) as Request;

  await listMissedSelfieReminders(exportReq, captureRes);
  if (responseStatus >= StatusCodes.BAD_REQUEST) {
    throw Object.assign(
      new Error(responseBody?.error || "Unable to export missed selfie reminders"),
      { statusCode: responseStatus }
    );
  }
  return Array.isArray(responseBody?.data) ? responseBody.data : [];
};

export const exportMissedSelfieReminders = async (req: Request, res: Response) => {
  try {
    const exportType = Number(req.query.exportType || ExportFormat.EXCEL);
    if (![ExportFormat.EXCEL, ExportFormat.PDF].includes(exportType)) {
      return prepareErrorResponse(
        req,
        res,
        "selfie_reminder.export.invalid_export_type",
        StatusCodes.BAD_REQUEST
      );
    }

    const reminders = await fetchMissedSelfieRemindersForExport(req);
    const companyId = await getCompanyId(req);
    const timezone = resolveAttendanceZone(
      await getCompanyAttendanceTimezone(String(companyId))
    );
    const lng = (req.language || req.headers.lang || "en").toString().split("-")[0];
    // Reload locale files so newly added export keys are picked up without a full process restart.
    if (typeof req.i18n?.reloadResources === "function") {
      await req.i18n.reloadResources(lng, "translation");
    }
    const fixedT =
      typeof req.i18n?.getFixedT === "function"
        ? req.i18n.getFixedT(lng, "translation")
        : req.t.bind(req);
    const exportFallbacks: Record<string, string> = {
      "selfie_reminder.export.report_title": "Missed Selfie Actions Report",
      "selfie_reminder.export.date_range_from_till": "from {{from}} to {{to}}",
      "selfie_reminder.export.all_time": "(All Time)",
      "selfie_reminder.export.generated_on": "Report generated on: {{datetime}}",
      "selfie_reminder.export.total_records": "Total records: {{count}}",
      "selfie_reminder.export.id": "ID",
      "selfie_reminder.export.employee": "Employee",
      "selfie_reminder.export.site": "Site",
      "selfie_reminder.export.shift": "Shift",
      "selfie_reminder.export.sent_at": "Reminder Sent",
      "selfie_reminder.export.deadline": "Deadline",
      "selfie_reminder.export.status": "Status",
      "selfie_reminder.export.status_pending": "Pending",
      "selfie_reminder.export.no_records": "No missed selfie actions found",
    };
    const t = (key: string, options?: Record<string, unknown>): string => {
      const translated = String(fixedT(key, options as any));
      if (translated && translated !== key) return translated;
      const fallback = exportFallbacks[key];
      if (!fallback) return translated || key;
      return fallback.replace(/\{\{(\w+)\}\}/g, (_, name: string) =>
        String(options?.[name] ?? "")
      );
    };
    const formatDateTime = (value: Date | string | undefined) => {
      if (!value) return "-";
      const date = moment(value).tz(timezone);
      return date.isValid()
        ? localizeExportDigits(date.locale(lng).format("DD-MM-YYYY HH:mm"), lng)
        : "-";
    };
    const formatShift = (shift?: { shiftName?: string; startTime?: string; endTime?: string }) => {
      if (!shift?.shiftName) return "-";
      const name = String(shift.shiftName).trim();
      if (shift.startTime && shift.endTime) {
        const timeRange = localizeExportDigits(
          `${shift.startTime} - ${shift.endTime}`,
          lng
        );
        return `${name} (${timeRange})`;
      }
      return name;
    };
    const statusLabel = t("selfie_reminder.export.status_pending");
    const rows = reminders.map((row, index) => ({
      id: localizeExportDigits(index + 1, lng),
      employee: row.guard?.name || "-",
      site: row.site?.name || "-",
      shift: formatShift(row.shift),
      sentAt: formatDateTime(row.sentAt),
      deadline: formatDateTime(row.deadlineAt),
      status: statusLabel,
    }));
    const owner = await User.findById(
      req.user.userType === UserType.SITES ? req.user._id : companyId
    )
      .select("name")
      .lean();
    const companyName = owner?.name || "Company System";
    const fromDate = req.query.fromDate as string;
    const toDate = req.query.toDate as string;
    const dateFilter =
      fromDate && toDate
        ? t("selfie_reminder.export.date_range_from_till", {
            from: localizeExportDigits(
              moment(fromDate).locale(lng).format("DD-MM-YYYY"),
              lng
            ),
            to: localizeExportDigits(
              moment(toDate).locale(lng).format("DD-MM-YYYY"),
              lng
            ),
          })
        : t("selfie_reminder.export.all_time");
    const generatedAt = formatDateTime(new Date());
    const labels = {
      reportTitle: t("selfie_reminder.export.report_title"),
      generatedOn: t("selfie_reminder.export.generated_on", { datetime: generatedAt }),
      totalRecords: t("selfie_reminder.export.total_records", {
        count: localizeExportDigits(rows.length, lng),
      }),
      id: t("selfie_reminder.export.id"),
      employee: t("selfie_reminder.export.employee"),
      site: t("selfie_reminder.export.site"),
      shift: t("selfie_reminder.export.shift"),
      sentAt: t("selfie_reminder.export.sent_at"),
      deadline: t("selfie_reminder.export.deadline"),
      status: t("selfie_reminder.export.status"),
      noRecords: t("selfie_reminder.export.no_records"),
    };
    const headers = [
      labels.id,
      labels.employee,
      labels.site,
      labels.shift,
      labels.sentAt,
      labels.deadline,
      labels.status,
    ];

    if (exportType === ExportFormat.EXCEL) {
      const workbook = new ExcelJS.Workbook();
      const sheet = workbook.addWorksheet(labels.reportTitle);
      [8, 22, 22, 28, 18, 18, 14].forEach((width, index) => {
        sheet.getColumn(index + 1).width = width;
      });
      sheet.addRow([]);
      const companyRow = sheet.addRow([companyName]);
      sheet.mergeCells(companyRow.number, 1, companyRow.number, 7);
      companyRow.getCell(1).font = { bold: true, size: 12 };
      companyRow.getCell(1).alignment = { vertical: "middle", wrapText: false };

      const titleRow = sheet.addRow([`${labels.reportTitle} ${dateFilter}`]);
      sheet.mergeCells(titleRow.number, 1, titleRow.number, 6);
      titleRow.getCell(1).font = { bold: true, size: 10 };
      titleRow.getCell(7).value = labels.totalRecords;
      titleRow.getCell(7).font = { bold: true, size: 10 };
      titleRow.getCell(7).alignment = { horizontal: "right" };

      const generatedRow = sheet.addRow([labels.generatedOn]);
      sheet.mergeCells(generatedRow.number, 1, generatedRow.number, 7);
      generatedRow.getCell(1).font = { size: 9, color: { argb: "FF9CA3AF" } };
      sheet.addRow([]);

      const headerRow = sheet.addRow(headers);
      headerRow.font = { bold: true, size: 10 };
      headerRow.alignment = {
        wrapText: true,
        vertical: "middle",
        horizontal: "center",
      };
      headerRow.eachCell((cell) => {
        cell.fill = {
          type: "pattern",
          pattern: "solid",
          fgColor: { argb: "FFF3F4F6" },
        };
      });

      if (!rows.length) {
        const emptyRow = sheet.addRow([labels.noRecords]);
        sheet.mergeCells(emptyRow.number, 1, emptyRow.number, 7);
      } else {
        rows.forEach((row) => {
          sheet.addRow([
            row.id,
            row.employee,
            row.site,
            row.shift,
            row.sentAt,
            row.deadline,
            row.status,
          ]);
        });
      }
      sheet.eachRow((row) => {
        if (row.number > headerRow.number) {
          row.alignment = { vertical: "middle", wrapText: true };
        }
      });

      const buffer = await workbook.xlsx.writeBuffer();
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="missed-selfie-actions-report-${exportFileTimestamp()}.xlsx"`
      );
      res.setHeader(
        "Content-Type",
        "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"
      );
      return res.status(StatusCodes.OK).send(buffer);
    }

    const html = await ejs.renderFile(
      path.join(__dirname, "../../views/missedSelfieListReport.ejs"),
      {
        rows,
        companyName,
        dateFilter,
        labels,
        isRtl: ["ar", "ur"].includes(lng.split("-")[0].toLowerCase()),
      }
    );
    const browser = await puppeteer.launch({
      headless: true,
      args: ["--no-sandbox", "--disable-setuid-sandbox"],
    });
    try {
      const page = await browser.newPage();
      await page.setContent(html, { waitUntil: "domcontentloaded" });
      const pdfBuffer = await page.pdf({
        format: "A4",
        landscape: true,
        printBackground: true,
      });
      res.setHeader(
        "Content-Disposition",
        `attachment; filename="missed-selfie-actions-report-${exportFileTimestamp()}.pdf"`
      );
      res.setHeader("Content-Type", "application/pdf");
      return res.status(StatusCodes.OK).send(Buffer.from(pdfBuffer));
    } finally {
      await browser.close();
    }
  } catch (error: any) {
    console.error("Export missed selfie reminders error:", error);
    return prepareErrorResponse(
      req,
      res,
      error?.message || "error.internal_server_error",
      error?.statusCode || StatusCodes.INTERNAL_SERVER_ERROR
    );
  }
};
