import { Request, Response } from "express";
import { prepareErrorResponse, prepareSuccessResponse } from "../../utils/handler/responseHandler";
import { StatusCodes } from "http-status-codes";
import { User } from "../../models/userModel";
import { UserType } from "../../utils/enum";
import { Company } from "../../models/companyModel";
import { Package } from "../../models/packageModel";
import { Visitor } from "../../models/visitorModel";
import { Scheduling } from "../../models/schedulingModel";
import { getCompanyId } from "../../utils/helper/userHelper";
import moment from "moment";
import { ScheduledTask } from "../../models/scheduledTaskModel";
  
export const getDashboard = async (req: Request, res: Response) => {
  try {
    const userType = req.user.userType;
    const companyId = await getCompanyId(req);   

    // Get today's start and end timestamps
    const todayStart = moment().startOf("day").toDate();
    const todayEnd = moment().endOf("day").toDate();

    let dashboardData: any = {};

    if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
      // Total Companies and registered today
      const totalCompanies = await User.countDocuments({
        userType: UserType.COMPANY,
        isDeleted: 0,
      });
      const todayCompanies = await User.countDocuments({
        userType: UserType.COMPANY,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      // Total Sites and today Sites
      const totalSites = await User.countDocuments({
        userType: UserType.SITES,
        isDeleted: 0,
      });
      const todaySites = await User.countDocuments({
        userType: UserType.SITES,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      // Total Guards and today Guards
      const totalGuards = await User.countDocuments({
        userType: UserType.GUARD,
        isDeleted: 0,
      });
      const todayGuards = await User.countDocuments({
        userType: UserType.GUARD,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      // Total Visitors and today Visitors (across all sites?)
      const totalVisitors = await Visitor.countDocuments({
        isDeleted: 0,
      });
      const todayVisitors = await Visitor.countDocuments({
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      // Total Tasks and today Tasks (all sites?)
      const totalTasks = await Scheduling.countDocuments({
        isDeleted: 0,
      });
      const todayTasks = await Scheduling.countDocuments({
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      dashboardData = {
        company: {
          totalCompanies,
          todayCompanies,
        },
        sites: {
          totalSites,
          todaySites,
        },
        guard: {
          totalGuards: totalGuards,
          todayGuards: todayGuards,
        },
        // visitors: {
        //   totalVisitors,
        //   todayVisitors,
        // },
        // task: {
        //   totalTasks,
        //   todayTasks,
        // },
      };
    }
    else if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
      // Total Sites and today Sites for company
      const totalSites = await User.countDocuments({
        userType: UserType.SITES,
        companyId,
        isDeleted: 0,
      });
      const todaySites = await User.countDocuments({
        userType: UserType.SITES,
        companyId,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });
      
      // Total Guards and today Guards for company
      const totalGuards = await User.countDocuments({
        userType: UserType.GUARD,
        companyId,
        isDeleted: 0,
      });
      const todayGuards = await User.countDocuments({
        userType: UserType.GUARD,
        companyId,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      dashboardData = {
        sites: {
          totalSites,
          todaySites,
        },
        guard: {
          totalGuards,
          todayGuards,
        },
      };
    }
    else if (userType === UserType.SITES) {
      // Total Guards and today Guards for site (by company)
      const activeSchedules = await Scheduling.find({
        siteId: req.user._id,
        isDeleted: 0,
        isCancel: 1,
      }).lean();

      const guardIds = [...new Set(activeSchedules
        .filter(s => s.guardId)
        .map(s => s.guardId))];

      const totalGuards = await User.countDocuments({
        _id: { $in: guardIds },
        userType: UserType.GUARD,
        isDeleted: 0,
      });

      const todayGuards = await User.countDocuments({
        _id: { $in: guardIds },
        userType: UserType.GUARD,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      // Total Visitors and today Visitors for this site
      const totalVisitors = await Visitor.countDocuments({
        site: req.user._id,
        isDeleted: 0,
      });
      const todayVisitors = await Visitor.countDocuments({
        site: req.user._id,
        isDeleted: 0,
        createdAt: { $gte: todayStart, $lte: todayEnd },
      });

      // Total Tasks and today Tasks for this site
      const guardDateConditions = activeSchedules
        .filter((s) => s.guardId && s.fromDate && s.toDate)
        .map((s) => ({
          guardId: s.guardId,
          $and: [
            {
              startDate: {
                $gte: moment(s.fromDate).startOf("day").utc().toDate(),
              }
            },
            {
              endDate: {
                $lte: moment(s.toDate).endOf("day").utc().toDate(),
              }
            }
          ]
        }));

      const totalTasks = await ScheduledTask.countDocuments({
        isDeleted: 0,
        $or: guardDateConditions
      });

      const todayTasks = await ScheduledTask.countDocuments({
        isDeleted: 0,
        $or: guardDateConditions,
        startDate: { $lte: todayEnd },
        endDate: { $gte: todayStart }
      });

      // Last 10 Tasks
      const lastTasks = await Scheduling.find({
        siteId: req.user._id,
        isDeleted: 0,
      })
        .populate("guardId", "name")
        .populate("shiftId", "shiftName startTime endTime")
        .sort({ createdAt: -1 })
        .limit(10);

      dashboardData = {
        guard: {
          totalGuards,
          todayGuards,
        },
        visitor: {
          totalVisitors,
          todayVisitors,
        },
        task: {
          totalTasks,
          todayTasks,
        },
        // lastTasks,
      };
    } else {
      // fallback for unexpected userType
      dashboardData = {};
    }

    // Success messages per user type
    let successMessage = "dashboard.Dashboard_Data_fetched_successfully";
    if (userType === UserType.ADMIN || userType === UserType.SUB_ADMIN) {
      successMessage = "dashboard.Data_fetched_successfully";
    } else if (userType === UserType.COMPANY || userType === UserType.SUPERVISOR) {
      successMessage = "dashboard.COMPANY_Data_fetched_successfully";
    } else if (userType === UserType.SITES) {
      successMessage = "dashboard.SITE_Data_fetched_successfully";
    }

    return await prepareSuccessResponse(
      StatusCodes.OK,
      req,
      res,
      successMessage,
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
    getDashboard
}