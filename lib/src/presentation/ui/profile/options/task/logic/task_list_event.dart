import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteTaskList extends PaginationListEvent {
  const DeleteTaskList(this.id,this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveTaskList extends PaginationListEvent {
  const ActiveDeActiveTaskList(this.id, this.index);

  final String id;
  final int index;
}
