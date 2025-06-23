import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteComplaintList extends PaginationListEvent {
  const DeleteComplaintList(this.id,this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveComplaintList extends PaginationListEvent {
  const ActiveDeActiveComplaintList(this.id, this.index);

  final String id;
  final int index;
}
