import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteShifting extends PaginationListEvent {
  const DeleteShifting(this.id);

  final String id;
}

class UpdateShifting extends PaginationListEvent {
  const UpdateShifting(this.id);

  final String id;
}
