import 'package:flutter/foundation.dart';

@immutable
class PaginationListEvent {
  const PaginationListEvent();
}

class FetchPaginationList extends PaginationListEvent {
  const FetchPaginationList({this.isLoadMore = false});
  final bool isLoadMore;
}

class RefreshPaginationList extends PaginationListEvent {
  const RefreshPaginationList({this.showLoader = true});

  final bool showLoader;
}

class LoadMorePaginationList extends PaginationListEvent {
  const LoadMorePaginationList();
}
