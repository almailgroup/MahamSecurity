import 'package:flutter/animation.dart';
import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteShifting extends PaginationListEvent {
  const DeleteShifting(this.id, this.onDelete);

  final String id;
  final VoidCallback onDelete;
}

class UpdateShifting extends PaginationListEvent {
  const UpdateShifting(this.id);

  final String id;
}
