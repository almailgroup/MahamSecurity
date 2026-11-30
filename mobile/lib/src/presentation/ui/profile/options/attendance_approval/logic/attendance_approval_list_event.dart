import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';

@immutable
sealed class AttendanceApprovalListEvent {
  const AttendanceApprovalListEvent();
}

class SearchAttendanceApprovalList extends PaginationListEvent {
  final String query;

  const SearchAttendanceApprovalList(this.query);
}

class DebouncedSearchAttendanceApprovalList extends PaginationListEvent {
  const DebouncedSearchAttendanceApprovalList();
}

class ApplyAttendanceApprovalFilter extends PaginationListEvent {
  const ApplyAttendanceApprovalFilter({
    this.type,
    this.status,
    this.siteStatus,
    this.companyStatus,
    this.fromDate,
    this.toDate,
  });

  final int? type;
  final int? status;
  final int? siteStatus;
  final int? companyStatus;
  final String? fromDate;
  final String? toDate;
}

class ClearAttendanceApprovalFilters extends PaginationListEvent {
  const ClearAttendanceApprovalFilters();
}

class RemoveAttendanceApprovalItem extends PaginationListEvent {
  const RemoveAttendanceApprovalItem(this.approvalRequestId);

  final String approvalRequestId;
}

class UpdateAttendanceApprovalItem extends PaginationListEvent {
  const UpdateAttendanceApprovalItem(this.item);

  final AttendanceApprovalModel item;
}
