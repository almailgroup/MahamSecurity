enum HalfLeaveOption {
  firstHalf('First Half'),
  secondHalf('Second Half');

  final String title;

  const HalfLeaveOption(this.title);
}

enum LeaveType {
  fullDay(0),
  custom(1);

  final int value;

  const LeaveType(this.value);
}

enum UserType {
  admin(1),
  subAdmin(2),
  company(3),
  supervisor(4),
  guard(5),
  patrolling(6),
  maintenance(7),
  sites(8);

  final int value;

  const UserType(this.value);
}
