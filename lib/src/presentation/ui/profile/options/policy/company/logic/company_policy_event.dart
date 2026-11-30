import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';

class TogglePolicyStatusEvent extends PaginationListEvent {
  const TogglePolicyStatusEvent(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class DeletePolicyEvent extends PaginationListEvent {
  const DeletePolicyEvent(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class SearchPolicyEvent extends PaginationListEvent {
  const SearchPolicyEvent(this.query);

  final String query;
}

class DebouncedSearchPolicyEvent extends PaginationListEvent {
  const DebouncedSearchPolicyEvent();
}

class FilterPolicyEvent extends PaginationListEvent {
  const FilterPolicyEvent({
    this.targetType,
    this.status,
  });

  /// null means 'all'. 3=company, 6=site management, 8=site supervisor, 5=employee
  final int? targetType;

  /// null = all, 1 = active, 0 = inactive
  final int? status;
}

class ClearPolicyFilters extends PaginationListEvent {
  const ClearPolicyFilters();
}

