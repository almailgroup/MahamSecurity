import { Request, Response } from "express";
import {
  prepareErrorResponse,
  prepareSuccessResponse,
} from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { User } from "../../models/userModel";
import { UserType } from "../../utils/enum";
import { Visitor } from "../../models/visitorModel";
import { Scheduling } from "../../models/schedulingModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import moment from "moment";
import { ScheduledTask } from "../../models/scheduledTaskModel";

export const getDashboard = async (req: Request, res: Response) => {
  try {
    const { userType, _id } = req.user;
    const companyId = await getCompanyId(req);

    const todayStart = moment().startOf("day").toDate();
    const todayEnd = moment().endOf("day").toDate();

    // ---------- Helpers ----------
    const countByUserType = (type: number, extraFilter: any = {}) =>
      User.countDocuments({ userType: type, isDeleted: 0, ...extraFilter });

    const countTodayByUserType = (type: number, extraFilter: any = {}) =>
      User.countDocuments({
        userType: type,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
        ...extraFilter,
      });

    // Guards/sites count with company validation
    const countWithCompanyCheck = async (userType: number, extraMatch: any = {}, today = false) => {
      const pipeline: any[] = [
        {
          $match: {
            userType,
            isDeleted: 0,
            ...extraMatch,
            ...(today ? { createdAt: { $gte: todayStart, $lte: todayEnd } } : {}),
          },
        },
        {
          $lookup: {
            from: "users",
            localField: "companyId",
            foreignField: "_id",
            as: "company",
          },
        },
        { $unwind: "$company" },
        {
          $match: {
            "company.isDeleted": 0,
            "company.isActive": 1,
          },
        },
        { $count: "count" },
      ];

      const result = await User.aggregate(pipeline);
      return result.length > 0 ? result[0].count : 0;
    };

    let dashboardData: any = {};

    // ---------- Admin / Sub-Admin ----------
    if ([UserType.ADMIN, UserType.SUB_ADMIN].includes(userType)) {
      const [
        totalCompanies,
        todayCompanies,
        totalSites,
        todaySites,
        totalGuards,
        todayGuards,
      ] = await Promise.all([
        countByUserType(UserType.COMPANY),
        countTodayByUserType(UserType.COMPANY),
        countWithCompanyCheck(UserType.SITES),
        countWithCompanyCheck(UserType.SITES, {}, true),
        countWithCompanyCheck(UserType.GUARD),
        countWithCompanyCheck(UserType.GUARD, {}, true),
      ]);

      dashboardData = {
        company: { totalCompanies, todayCompanies },
        sites: { totalSites, todaySites },
        guard: { totalGuards, todayGuards },
      };
    }

    // ---------- Company / Supervisor ----------
    else if ([UserType.COMPANY, UserType.SUPERVISOR].includes(userType)) {
      const [totalSites, todaySites, totalGuards, todayGuards] = await Promise.all([
        countWithCompanyCheck(UserType.SITES, { companyId }),
        countWithCompanyCheck(UserType.SITES, { companyId }, true),
        countWithCompanyCheck(UserType.GUARD, { companyId }),
        countWithCompanyCheck(UserType.GUARD, { companyId }, true),
      ]);

      dashboardData = {
        sites: { totalSites, todaySites },
        guard: { totalGuards, todayGuards },
      };
    }

    // ---------- Site ----------
    else if (userType === UserType.SITES) {
      const activeSchedules = await Scheduling.find({
        siteId: _id,
        isDeleted: 0,
        isCancel: 1,
      }).lean();

      const guardIds = [...new Set(activeSchedules.map((s) => s.guardId).filter(Boolean))];

      const [totalGuards, todayGuards, totalVisitors, todayVisitors] = await Promise.all([
        User.countDocuments({ _id: { $in: guardIds }, userType: UserType.GUARD, isDeleted: 0 }),
        User.countDocuments({
          _id: { $in: guardIds },
          userType: UserType.GUARD,
          isDeleted: 0,
          createdAt: { $gte: todayStart, $lte: todayEnd },
        }),
        Visitor.countDocuments({ site: _id, isDeleted: 0 }),
        Visitor.countDocuments({
          site: _id,
          isDeleted: 0,
          createdAt: { $gte: todayStart, $lte: todayEnd },
        }),
      ]);

      // Tasks
      const guardDateConditions = activeSchedules
        .filter((s) => s.guardId && s.fromDate && s.toDate)
        .map((s) => ({
          guardId: s.guardId,
          startDate: { $gte: moment(s.fromDate).startOf("day").utc().toDate() },
          endDate: { $lte: moment(s.toDate).endOf("day").utc().toDate() },
        }));

      let [totalTasks, todayTasks] = [0, 0];
      if (guardDateConditions.length > 0) {
        [totalTasks, todayTasks] = await Promise.all([
          ScheduledTask.countDocuments({ isDeleted: 0, $or: guardDateConditions }),
          ScheduledTask.countDocuments({
            isDeleted: 0,
            $or: guardDateConditions,
            startDate: { $lte: todayEnd },
            endDate: { $gte: todayStart },
          }),
        ]);
      }

      dashboardData = {
        guard: { totalGuards, todayGuards },
        visitor: { totalVisitors, todayVisitors },
        task: { totalTasks, todayTasks },
      };
    }

    // ---------- Fallback ----------
    else {
      dashboardData = {};
    }

    // Success message map
    const messages: Record<number, string> = {
      [UserType.ADMIN]: "dashboard.Data_fetched_successfully",
      [UserType.SUB_ADMIN]: "dashboard.Data_fetched_successfully",
      [UserType.COMPANY]: "dashboard.COMPANY_Data_fetched_successfully",
      [UserType.SUPERVISOR]: "dashboard.COMPANY_Data_fetched_successfully",
      [UserType.SITES]: "dashboard.SITE_Data_fetched_successfully",
    };

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      messages[userType] || "dashboard.Dashboard_Data_fetched_successfully",
      dashboardData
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

export default {
  getDashboard,
};
