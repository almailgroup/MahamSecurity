import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list/pagination_list_event.dart';

class DeleteScheduleTaskDetails extends PaginationListEvent {
  const DeleteScheduleTaskDetails(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}
