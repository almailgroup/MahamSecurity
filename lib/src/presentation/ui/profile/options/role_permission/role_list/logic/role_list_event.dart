import 'dart:ui';
import 'package:security_saas/src/core/core.dart';

class DeleteRoleData extends PaginationListEvent {
  const DeleteRoleData(this.id, this.callback);
  final String id;
  final VoidCallback callback;
}

class UpdateRoleStatus extends PaginationListEvent {
  const UpdateRoleStatus(this.id);
  final String id;
}

class SearchRollList extends PaginationListEvent {
  final String query;
  const SearchRollList(this.query);
}

class DebouncedSearchRollList extends PaginationListEvent {
  const DebouncedSearchRollList();
}

class ChangeStatusEvent extends PaginationListEvent {
  final String? selectStatus;

  const ChangeStatusEvent({required this.selectStatus});
}

class ClearRoleFilters extends PaginationListEvent {
  const ClearRoleFilters();
}

