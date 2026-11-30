import 'dart:ui';

import 'package:security_saas/src/core/logic/pagination_list.dart';

class CancelLeave extends PaginationListEvent {
  const CancelLeave(this.id, this.callback);

  final String id;
  final VoidCallback callback;
}
