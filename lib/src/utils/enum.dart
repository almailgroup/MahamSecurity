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
  admin(1, 'Admin'),
  subAdmin(2, 'Sub Admin'),
  company(3, 'Company Management'),
  supervisor(4, 'SuperVisor'),
  guard(5, 'Security Guard'),
  patrolling(6, 'Patrolling'),
  maintenance(7, 'Cleaning & Maintenance'),
  sites(8, 'Sites Management');

  final int value;
  final String name;

  const UserType(this.value, this.name);
}

enum ActiveStatus {
  active(1, 'Active'),
  inactive(2, 'In-Active');

  final int value;
  final String title;

  const ActiveStatus(this.value, this.title);
}

enum FormActionType {
  add('Add'),
  edit('Edit');

  final String? value;

  const FormActionType(this.value);
}

enum LeavePolicy {
  paid(1, 'Paid Leave'),
  unpaid(2, 'Unpaid Leave'),
  compOff(3, 'Comp Off'),
  floater(4, 'Floater Leave');


  final int value;
  final String name;

  const LeavePolicy(this.value, this.name);
}