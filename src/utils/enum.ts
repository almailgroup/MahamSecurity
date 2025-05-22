export enum UserType {
  ADMIN = 1,
  SUB_ADMIN = 2,
  COMPANY = 3,
  SUPERVISOR = 4,
  GUARD = 5,
  PATROLLING = 6,
  MAINTENANCE = 7,
  SITES = 8,
}

export enum Days {
  SUNDAY = 0,
  MONDAY = 1,
  TUESDAY = 2,
  WEDNESDAY = 3,
  THURSDAY = 4,
  FRIDAY = 5,
  SATURDAY = 6
}

export enum LeaveType {
  PAID = 1,
  UNPAID = 2,
  COMP_OFFS = 3,
  FLOATER = 4
}

export enum LeaveStatus {
  PENDING = 1,
  APPROVED = 2,
  REJECTED = 3
}

export enum LeaveDurationType {
  FIRST_HALF = 1,
  SECOND_HALF = 2,
  FULL_DAY = 3,
  CUSTOM_HOURS = 4
}

export enum tokenVerificationType {
  FORGOT_PASSWORD = 1,
  VERIFY_OLD_CREDS = 2,
  VERIFY_NEW_CREDS = 3
}