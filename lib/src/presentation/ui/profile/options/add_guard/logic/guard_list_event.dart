import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteGuardList extends PaginationListEvent {
  const DeleteGuardList(this.id, this.callback);
  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveGuardList extends PaginationListEvent {
  const ActiveDeActiveGuardList(this.id, this.index);
  final String id;
  final int index;
}

class SearchGuardList extends PaginationListEvent {
  final String query;

  const SearchGuardList(this.query);
}

class DebouncedSearchGuardList extends PaginationListEvent {
  const DebouncedSearchGuardList();
}

class ChangeStatusEvent extends PaginationListEvent {
  final String? selectStatus;
  const ChangeStatusEvent({required this.selectStatus});
}
