export const buildLeaveGuardMutationLockKey = (guardId: string) =>
  `lock:leave:guard:${guardId}`;

export const buildLeaveActionLockKey = (leaveId: string) =>
  `lock:leave:action:${leaveId}`;

export const buildLeavePolicyChangeLockKey = (guardId: string) =>
  `lock:leave:policy-change:${guardId}`;
