import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteGuardList extends PaginationListEvent {
  const DeleteGuardList(this.id);

  final String id;
}

class ActiveDeActiveGuardList extends PaginationListEvent {
  const ActiveDeActiveGuardList(this.id, this.index);

  final String id;
  final int index;
}
