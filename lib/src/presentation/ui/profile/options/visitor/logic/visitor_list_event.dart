import 'package:flutter/foundation.dart';
import 'package:security_saas/src/core/core.dart';

@immutable
sealed class VisitorListEvent {
  const VisitorListEvent();
}

class FetchVisitorList extends VisitorListEvent {
  const FetchVisitorList();
}

class LoadMoreVisitorList extends VisitorListEvent {
  const LoadMoreVisitorList();
}

class RefreshVisitorList extends VisitorListEvent {
  const RefreshVisitorList();
}

class MarkVisitorAsRead extends VisitorListEvent {
  final String notificationId;

  const MarkVisitorAsRead(this.notificationId);
}

class DeleteVisitor extends PaginationListEvent {
  const DeleteVisitor(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class SearchVisitorList extends PaginationListEvent {
  final String query;

  const SearchVisitorList(this.query);
}

class DebouncedSearchVisitorList extends PaginationListEvent {
  const DebouncedSearchVisitorList();
}

class OnApplyFilterEvent extends PaginationListEvent {
  final String? selectGuard;
  final String? selectSite;
  final String? toDate;
  final String? fromDate;

  const OnApplyFilterEvent({
    required this.selectSite,
    required this.selectGuard,
    required this.toDate,
    required this.fromDate,
  });
}

class GetSiteList extends PaginationListEvent {
  const GetSiteList();
}

class GetGuardList extends PaginationListEvent {
  const GetGuardList();
}

final class ClearVisitorFilters extends PaginationListEvent {
  const ClearVisitorFilters();
}
