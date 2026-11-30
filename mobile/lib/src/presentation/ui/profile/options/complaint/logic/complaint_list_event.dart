import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';
import 'package:security_saas/src/utils/enum.dart';

class DeleteComplaintList extends PaginationListEvent {
  const DeleteComplaintList(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveComplaintList extends PaginationListEvent {
  const ActiveDeActiveComplaintList(this.id, this.index);

  final String id;
  final int index;
}

class SearchComplainList extends PaginationListEvent {
  final String query;

  const SearchComplainList(this.query);
}

class DebouncedSearchComplainList extends PaginationListEvent {
  const DebouncedSearchComplainList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectStatus;
  final String? selectSite;
  final String? fromDate;
  final String? toDate;

  const OnApplyFilterEvent({
    required this.selectStatus,
    required this.selectSite,
    this.fromDate,
    this.toDate,
  });
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

final class ClearComplaintFilters extends PaginationListEvent {
  final ComplaintStatus? status;
  final String? fromDate;
  final String? toDate;

  const ClearComplaintFilters({this.status, this.fromDate, this.toDate});
}

final class ChangeComplaintType extends PaginationListEvent {
  const ChangeComplaintType(this.complainType);

  final int complainType;
}

class ExportComplaintListEvent extends PaginationListEvent {
  const ExportComplaintListEvent({
    required this.exportType,
    required this.onStart,
    required this.onStop,
    required this.onSuccess,
  });

  final int exportType;
  final VoidCallback onStart;
  final VoidCallback onStop;
  final void Function(String) onSuccess;
}
