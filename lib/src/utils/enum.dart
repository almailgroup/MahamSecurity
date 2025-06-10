import 'dart:ui';

import 'package:json_annotation/json_annotation.dart';

enum LeaveOptions {
  firstHalf(1, 'First Half'),
  secondHalf(2, 'Second Half'),
  fullDay(3, 'Full Day');

  final int value;
  final String title;

  const LeaveOptions(this.value, this.title);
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

enum CancelStatus {
  active(1, 'Active'),
  cancel(2, 'Cancelled');

  final int value;
  final String title;

  const CancelStatus(this.value, this.title);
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

@JsonEnum(valueField: 'value')
enum LeaveRequestType {
  paid(1, 'Paid Leave'),
  unpaid(2, 'Unpaid Leave'),
  compOff(3, 'Comp Off'),
  floater(4, 'Floater Leave');

  final int value;
  final String name;

  const LeaveRequestType(this.value, this.name);
}

@JsonEnum(valueField: 'value')
enum LeaveRequestStatus {
  pending(1, 'PENDING', Color(0xFF008EFB)),
  approved(2, 'APPROVED', Color(0xFF00AA73)),
  rejected(3, 'REJECTED', Color(0xFFF1023B)),
  cancelled(4, 'CANCELED', Color(0xFFF5AF19));

  final int value;
  final String name;
  final Color color;

  const LeaveRequestStatus(this.value, this.name, this.color);
}

enum CompanyLeaveDecisionStatus {
  accept(2, 'accept'),
  reject(3, 'reject');

  final int value;
  final String name;

  const CompanyLeaveDecisionStatus(this.value, this.name);
}

enum TaskType {
  accept(1, 'DAILY'),
  reject(2, 'WEEKLY');

  final int value;
  final String name;

  const TaskType(this.value, this.name);
}