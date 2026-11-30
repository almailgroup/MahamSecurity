import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';
import 'package:security_saas/src/data/model/attendance_approval_model.dart';

@immutable
sealed class ManualEntryListEvent {
  const ManualEntryListEvent();
}

class SearchManualEntryList extends PaginationListEvent {
  final String query;

  const SearchManualEntryList(this.query);
}

class DebouncedSearchManualEntryList extends PaginationListEvent {
  const DebouncedSearchManualEntryList();
}

class ApplyManualEntryFilter extends PaginationListEvent {
  const ApplyManualEntryFilter({
    this.status,
    this.fromDate,
    this.toDate,
  });

  final int? status;
  final String? fromDate;
  final String? toDate;
}

class ClearManualEntryFilters extends PaginationListEvent {
  const ClearManualEntryFilters();
}

class RemoveManualEntryItem extends PaginationListEvent {
  const RemoveManualEntryItem(this.approvalRequestId);

  final String approvalRequestId;
}

class UpdateManualEntryItem extends PaginationListEvent {
  const UpdateManualEntryItem(this.item);

  final AttendanceApprovalModel item;
}
