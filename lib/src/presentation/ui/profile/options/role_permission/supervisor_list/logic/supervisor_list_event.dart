import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteSupervisor extends PaginationListEvent {
  const DeleteSupervisor(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}

class ActiveDeActiveSupervisor extends PaginationListEvent {
  const ActiveDeActiveSupervisor(this.id, this.index);

  final String id;
  final int index;
}
