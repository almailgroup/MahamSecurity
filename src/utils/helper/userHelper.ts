import { Types } from "mongoose";
import { UserActivities } from "../../models/userActivitiesModel";
import { User } from "../../models/userModel";
import { throwError } from "../handler/errorHandler";
import { AppString } from "../common/AppString";
import { isEmpty } from "lodash";
import { Guard } from "../../models/guardModel";

export async function findUser(_id:  string | Types.ObjectId) {
  const user = await User.findOne({
    _id: new Types.ObjectId(_id),
    isActive: 1,
    isDeleted: 0,
  })
    .select("_id mobile email name")
    .lean();
  return user;
}

export async function findCompanyGuardById(
  guardId: string | Types.ObjectId,
  companyId: string | Types.ObjectId
) {
  if (!Types.ObjectId.isValid(guardId)) return null;

  const guard = await Guard.findOne({
    _id: guardId,
    isDeleted: 0,
  }).populate({
    path: "user",
    match: {
      companyId: new Types.ObjectId(companyId),
      isDeleted: 0,
      isActive: 1,
    },
    select: "_id",
  });

  return guard && guard.user ? guard : null;
}

export async function checkAvailable(
  data: string,
  type: number
): Promise<{ status: boolean }> {
  // type: 1 = mobile, 2 = email
  try {
    const filter =
      type === 1
        ? { mobile: data, isDeleted: 0 }
        : { email: data, isDeleted: 0 };

    const user = await User.findOne(filter);

    if (user) return { status: true };
    return { status: false };
  } catch (error) {
    return { status: false };
  }
}

export async function createUserActivity(
  userId: any,
  title: string,
  description: string
) {
  try {
    await UserActivities.create({
      userId,
      title,
      description,
    });
    return true;
  } catch (error) {
    return false;
  }
}

// export const checkPermission = (permissionNames: string[] = []) => {
//   return async (req: Request, res: Response, next: NextFunction) => {
//     try {
//       const adminId = req.user?._id;
//       const admin = await Admin.findById(adminId);

//       if (admin.hasSubAdmin === 0) {
//         return next(); // Super Admin bypasses permission check
//       }

//       const role = await Role.findById(admin.roleId);

//       if (!role) {
//         return res.status(403).json({ error: "Not assign role." });
//       }

//       const hasPermission = await Permission.exists({
//         _id: { $in: role.permissionIds },
//         permissionName: { $in: permissionNames },
//       });

//       if (!hasPermission) {
//         return res.status(403).json({ error: AppString.permission_denied });
//       }

//       next(); // Proceed to the next middleware
//     } catch (error) {
//       console.error("Permission check error:", error);
//       return res.status(500).json({ error: "Internal Server Error: Permission check failed." });
//     }
//   };
// };
