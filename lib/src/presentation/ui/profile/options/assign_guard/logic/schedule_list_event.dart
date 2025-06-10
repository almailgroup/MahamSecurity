import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteScheduleList extends PaginationListEvent {
  const DeleteScheduleList(this.id);

  final String id;
}

class CancelScheduleList extends PaginationListEvent {
  const CancelScheduleList(this.id);

  final String id;
}