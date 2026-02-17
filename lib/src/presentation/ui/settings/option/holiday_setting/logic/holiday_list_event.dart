import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class DeleteHoliday extends PaginationListEvent {
  const DeleteHoliday(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}
