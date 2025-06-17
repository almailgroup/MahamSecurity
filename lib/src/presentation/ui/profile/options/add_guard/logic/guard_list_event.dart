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
