import moment from "moment-timezone";
import { ClientSession, Types } from "mongoose";
import { User } from "../models/userModel";
import { Salary } from "../models/salaryModel";
import { SalaryStatus } from "../utils/enum";
import { resolveAttendanceZone } from "../utils/helper/attendanceDateHelper";
import { getCompanyAttendanceTimezone } from "../utils/helper/userHelper";

/** Mark pending salary rows when attendance changes so payroll can recalculate. */
export const markSalaryAttendanceUpdateForAttendance = async (
  guardId: string | Types.ObjectId,
  attendanceDate: Date,
  companyId?: string | Types.ObjectId,
  session?: ClientSession
) => {
  let companyObjectId: Types.ObjectId | undefined = companyId
    ? new Types.ObjectId(String(companyId))
    : undefined;

  if (!companyObjectId) {
    const guardUser = await User.findById(guardId)
      .select("companyId")
      .lean<{ companyId?: Types.ObjectId }>();
    if (!guardUser?.companyId) return;
    companyObjectId = guardUser.companyId;
  }

  const guardObjectId = new Types.ObjectId(String(guardId));
  const tz = await getCompanyAttendanceTimezone(String(companyObjectId));
  const zone = resolveAttendanceZone(tz);
  const attendanceMoment = moment.tz(attendanceDate, zone);
  const month = attendanceMoment.month() + 1;
  const year = attendanceMoment.year();

  const salary = await Salary.findOne({
    assigneeId: guardObjectId,
    company: companyObjectId,
    month,
    year,
    isDeleted: 0,
    isSalaryGiven: { $ne: true },
    status: { $ne: SalaryStatus.RELEASED },
  }).session(session ?? null);

  if (salary) {
    salary.isAttendanceUpdate = true;
    await salary.save(session ? { session } : undefined);
    return;
  }

  await Salary.create(
    [
      {
        assigneeId: guardObjectId,
        company: companyObjectId,
        month,
        year,
        isSalaryGiven: false,
        isAttendanceUpdate: true,
        status: SalaryStatus.PENDING,
      },
    ],
    session ? { session } : undefined
  );
};
